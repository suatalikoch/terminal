import { normalizeSymbol } from './metadata.js';

export type NewsSentiment = 'BULLISH' | 'NEUTRAL' | 'BEARISH';
export type MacroCategory = 'CENTRAL_BANKS' | 'ECONOMICS' | 'POLITICS' | 'MARKETS';

export interface NewsArticle {
  id: string;
  title: string;
  publisher: string;
  link: string;
  publishedAt: string;
  thumbnail?: string;
  ticker?: string;
  sentiment: NewsSentiment;
  category?: MacroCategory;
}

const BULLISH_TERMS = [
  'surge',
  'soar',
  'jump',
  'rally',
  'beat',
  'record',
  'upgrade',
  'outperform',
  'bull',
  'boost',
  'raise',
  'strong',
  'breakout',
  'gain',
  'profit',
  'growth',
  'buy',
  'boom',
  'rebound',
  'climb',
  'highs',
  'optimis',
  'rate cut'
];

const BEARISH_TERMS = [
  'drop',
  'fall',
  'plunge',
  'crash',
  'miss',
  'downgrade',
  'sell',
  'loss',
  'cut',
  'warn',
  'slump',
  'bear',
  'risk',
  'lawsuit',
  'probe',
  'decline',
  'worst',
  'weak',
  'tariff',
  'recession',
  'tumble',
  'sink',
  'fear',
  'inflation spike',
  'rate hike'
];

export function classifySentiment(title: string): NewsSentiment {
  const lower = title.toLowerCase();
  let score = 0;
  BULLISH_TERMS.forEach((t) => {
    if (lower.includes(t)) score += 1;
  });
  BEARISH_TERMS.forEach((t) => {
    if (lower.includes(t)) score -= 1;
  });
  if (score > 0) return 'BULLISH';
  if (score < 0) return 'BEARISH';
  return 'NEUTRAL';
}

function classifyMacroCategory(title: string, fallback: MacroCategory): MacroCategory {
  const lower = title.toLowerCase();
  if (/(fed|fomc|ecb|boe|boj|central bank|powell|lagarde|interest rate|rate cut|rate hike|monetary)/.test(lower)) {
    return 'CENTRAL_BANKS';
  }
  if (/(tariff|election|trump|congress|senate|white house|eu |european union|geopolit|sanction|war|policy|government)/.test(lower)) {
    return 'POLITICS';
  }
  if (/(gdp|inflation|cpi|pce|jobs|payroll|unemployment|recession|economy|economic|treasury|yield|bond)/.test(lower)) {
    return 'ECONOMICS';
  }
  return fallback;
}

async function fetchYahooNewsQuery(query: string, newsCount = 6): Promise<any[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&newsCount=${newsCount}&quotesCount=0`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/json'
      }
    });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const json: any = await res.json();
    return Array.isArray(json?.news) ? json.news : [];
  } catch {
    clearTimeout(timeout);
    return [];
  }
}

const NEWS_CACHE_TTL_MS = 1000 * 60 * 10; // 10 minutes
let stockNewsCache: { key: string; articles: NewsArticle[]; fetchedAt: number } | null = null;
let macroNewsCache: { articles: NewsArticle[]; fetchedAt: number } | null = null;

export async function fetchStockNews(rawTickers: string[]): Promise<NewsArticle[]> {
  const uniqueTickers = Array.from(new Set(rawTickers.filter(Boolean))).slice(0, 10);
  const cacheKey = uniqueTickers.join(',');
  if (stockNewsCache && stockNewsCache.key === cacheKey && Date.now() - stockNewsCache.fetchedAt < NEWS_CACHE_TTL_MS) {
    return stockNewsCache.articles;
  }

  const queries = uniqueTickers.length > 0 ? uniqueTickers : ['AAPL', 'MSFT', 'NVDA', 'SPY'];
  const results = await Promise.all(
    queries.map(async (rawTicker) => {
      const sym = normalizeSymbol(rawTicker);
      const items = await fetchYahooNewsQuery(sym === 'FB' ? 'META' : sym, 4);
      return { rawTicker, items };
    })
  );

  const seen = new Set<string>();
  const articles: NewsArticle[] = [];

  results.forEach(({ rawTicker, items }) => {
    items.forEach((item: any) => {
      const link = String(item.link || '');
      const title = String(item.title || '').trim();
      if (!link || !title || seen.has(link)) return;
      seen.add(link);

      const tsSec = Number(item.providerPublishTime) || Math.floor(Date.now() / 1000);
      const thumb = item.thumbnail?.resolutions?.[0]?.url;

      articles.push({
        id: String(item.uuid || link),
        title,
        publisher: String(item.publisher || 'Market Wire'),
        link,
        publishedAt: new Date(tsSec * 1000).toISOString(),
        thumbnail: thumb,
        ticker: rawTicker,
        sentiment: classifySentiment(title)
      });
    });
  });

  articles.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  stockNewsCache = { key: cacheKey, articles, fetchedAt: Date.now() };
  return articles;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function extractTag(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeXmlEntities(m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '').trim()) : '';
}

async function fetchGoogleNewsRss(query: string, fallback: MacroCategory, limit = 8): Promise<NewsArticle[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
      }
    });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    const out: NewsArticle[] = [];

    for (let i = 0; i < Math.min(items.length, limit); i++) {
      const itemXml = items[i];
      const rawTitle = extractTag(itemXml, 'title');
      const link = extractTag(itemXml, 'link');
      const pubDate = extractTag(itemXml, 'pubDate');
      const source = extractTag(itemXml, 'source');
      if (!rawTitle || !link) continue;

      const dashIdx = rawTitle.lastIndexOf(' - ');
      const title = dashIdx > 0 ? rawTitle.slice(0, dashIdx).trim() : rawTitle;
      const publisher = source || (dashIdx > 0 ? rawTitle.slice(dashIdx + 3).trim() : 'News Wire');
      const dt = pubDate ? new Date(pubDate) : new Date();

      out.push({
        id: link,
        title,
        publisher,
        link,
        publishedAt: isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString(),
        sentiment: classifySentiment(title),
        category: classifyMacroCategory(title, fallback)
      });
    }
    return out;
  } catch {
    clearTimeout(timeout);
    return [];
  }
}

export async function fetchMacroNews(): Promise<NewsArticle[]> {
  if (macroNewsCache && Date.now() - macroNewsCache.fetchedAt < NEWS_CACHE_TTL_MS) {
    return macroNewsCache.articles;
  }

  const [bankNews, econNews, polNews, tnxItems, fxItems] = await Promise.all([
    fetchGoogleNewsRss('Federal Reserve OR ECB OR Bank of England interest rate', 'CENTRAL_BANKS', 8),
    fetchGoogleNewsRss('inflation CPI GDP jobs economic outlook', 'ECONOMICS', 8),
    fetchGoogleNewsRss('tariffs geopolitics fiscal policy government economy', 'POLITICS', 8),
    fetchYahooNewsQuery('^TNX', 6),
    fetchYahooNewsQuery('EURUSD=X', 6)
  ]);

  const seen = new Set<string>();
  const articles: NewsArticle[] = [];

  [...bankNews, ...econNews, ...polNews].forEach((a) => {
    if (!seen.has(a.link)) {
      seen.add(a.link);
      articles.push(a);
    }
  });

  [...tnxItems, ...fxItems].forEach((item: any) => {
    const link = String(item.link || '');
    const title = String(item.title || '').trim();
    if (!link || !title || seen.has(link)) return;
    seen.add(link);

    const tsSec = Number(item.providerPublishTime) || Math.floor(Date.now() / 1000);
    const thumb = item.thumbnail?.resolutions?.[0]?.url;

    articles.push({
      id: String(item.uuid || link),
      title,
      publisher: String(item.publisher || 'Market Wire'),
      link,
      publishedAt: new Date(tsSec * 1000).toISOString(),
      thumbnail: thumb,
      sentiment: classifySentiment(title),
      category: classifyMacroCategory(title, 'MARKETS')
    });
  });

  articles.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  if (articles.length > 0) {
    macroNewsCache = { articles, fetchedAt: Date.now() };
  }
  return articles;
}
