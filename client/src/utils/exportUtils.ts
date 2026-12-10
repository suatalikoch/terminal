import { EnrichedPosition, PortfolioSummary } from '../types';
import { formatCurrency } from './format';

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportPositionsCsv(positions: EnrichedPosition[], currency: string) {
  const headers = [
    'Ticker',
    'Name',
    'Asset Class',
    'Sector',
    'Currency',
    'Quantity',
    'Avg Price',
    'Current Price',
    'Invested',
    'Value',
    'P&L',
    'Return %',
    'Weight %'
  ];

  const rows = positions.map((p) => [
    p.ticker,
    `"${p.name.replace(/"/g, '""')}"`,
    p.assetClass,
    p.sector,
    currency,
    p.quantity,
    p.averagePrice,
    p.currentPrice,
    p.invested,
    p.value,
    p.ppl,
    p.returnPercent,
    p.weight
  ]);

  downloadCsv(
    `portfolio212-export-${new Date().toISOString().slice(0, 10)}.csv`,
    headers,
    rows
  );
}

export function printExecutiveReport(summary: PortfolioSummary) {
  const fmt = (n: number) => formatCurrency(n, summary.currency);
  const isGain = summary.totalPpl >= 0;

  const rowsHtml = summary.positions
    .map(
      (p) => `
      <tr>
        <td><strong>${p.name}</strong><br/><span style="color:#64748b;font-size:11px;">${p.ticker} &bull; ${p.sector}</span></td>
        <td style="text-align:right;">${p.quantity.toLocaleString(undefined, { maximumFractionDigits: 4 })}</td>
        <td style="text-align:right;">${fmt(p.invested)}</td>
        <td style="text-align:right;"><strong>${fmt(p.value)}</strong></td>
        <td style="text-align:right;color:${p.ppl >= 0 ? '#059669' : '#e11d48'};">${p.ppl >= 0 ? '+' : ''}${fmt(p.ppl)}</td>
        <td style="text-align:right;color:${p.returnPercent >= 0 ? '#059669' : '#e11d48'};">${p.returnPercent >= 0 ? '+' : ''}${p.returnPercent}%</td>
        <td style="text-align:right;">${p.weight}%</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Terminal — Executive Report (${new Date().toISOString().slice(0, 10)})</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 32px; }
    h1 { font-size: 20px; margin: 0 0 4px 0; }
    .sub { font-size: 12px; color: #64748b; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
    .label { font-size: 10px; text-transform: uppercase; color: #64748b; letter-spacing: 0.05em; }
    .val { font-size: 18px; font-weight: 700; margin-top: 4px; font-family: monospace; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; font-size: 10px; text-transform: uppercase; color: #64748b; border-bottom: 2px solid #e2e8f0; padding: 8px 6px; }
    td { border-bottom: 1px solid #f1f5f9; padding: 8px 6px; font-family: monospace; }
    td:first-child { font-family: inherit; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Terminal — Executive Report</h1>
  <div class="sub">Generated on ${new Date().toLocaleString()} &bull; Currency: ${summary.currency}</div>
  <div class="grid">
    <div class="card"><div class="label">Total Value</div><div class="val">${fmt(summary.totalValue)}</div></div>
    <div class="card"><div class="label">Invested Capital</div><div class="val">${fmt(summary.investedValue)}</div></div>
    <div class="card"><div class="label">Unrealized P&amp;L</div><div class="val" style="color:${isGain ? '#059669' : '#e11d48'};">${isGain ? '+' : ''}${fmt(summary.totalPpl)} (${isGain ? '+' : ''}${summary.totalReturnPercent}%)</div></div>
    <div class="card"><div class="label">Projected Annual Yield</div><div class="val">${fmt(summary.projectedAnnualDividends)} (${summary.portfolioDividendYield}%)</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Instrument</th>
        <th style="text-align:right;">Shares</th>
        <th style="text-align:right;">Invested</th>
        <th style="text-align:right;">Value</th>
        <th style="text-align:right;">P&amp;L</th>
        <th style="text-align:right;">Return</th>
        <th style="text-align:right;">Weight</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
}
