# Terminal

A local portfolio tracking and financial analytics web app built with React, TypeScript, and an Express backend proxy.

## Features

- **Website Front Door**: Pre-terminal **Home**, **Docs**, and **Changelog** pages with an interactive workspace preview.
- **Portfolio & Positions**: Live and demo account views with holdings, P&L, heatmap, performance chart, and individual stock detail pages.
- **Global Ticker Search**: Search any global ticker or company name from the Command Palette (`⌘K`) and add instruments straight to your watchlist.
- **Analytics**: Diversification score, sector and asset class breakdowns, and top concentration weights.
- **Dividends, Cash Flow & Calendar**: Historical dividend payouts, projected annual/monthly income, cash flow tracking, and a 90-day calendar of ex-dividends, earnings windows, and macro releases.
- **Pies, Goals & Rebalancing**: Target vs. actual pie allocation tracking, custom financial milestones with ETA projections, and deposit-only or full buy/sell rebalance calculations.
- **Growth Simulator**: Long-term compounding projections with configurable deposits, return rate, dividend yield, horizon, and DRIP toggle.
- **Orders, Watchlist & Tax**: Order history, watchlist alerts, macro/stock news feeds, FIFO tax summary, and CSV/PDF export.
- **Demo Mode**: Built-in simulated data so you can use the app without connecting an API key.

## Tech Stack

- **Client**: React 19, TypeScript, Vite, Tailwind CSS, Recharts, Lucide React
- **Server**: Node.js, Express, TypeScript (`tsx`)

## Getting Started

Install dependencies:

```bash
npm install
npm --prefix server install
npm --prefix client install
```

Start both the backend (`http://localhost:3001`) and frontend (`http://localhost:5173`):

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

## Connecting an Account

1. Generate an API key from your brokerage account settings with read permissions for account and orders.
2. Open Terminal and click the connect button in the top bar (or go to **Settings**).
3. Choose **Live** or **Practice (Demo)**, paste your API key, and verify the connection.
