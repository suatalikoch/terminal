# Terminal

A local portfolio tracking and financial analytics web app built with React, TypeScript, and an Express backend proxy.

## Features

- **Portfolio & Positions**: Live and demo account views with holdings, P&L, heatmap, performance chart, and individual stock detail pages.
- **Analytics**: Diversification score, sector and asset class breakdowns, and top concentration weights.
- **Dividends & Cash Flow**: Historical dividend payouts, projected annual/monthly income, effective yield, and cash flow tracking.
- **Pies & Rebalancing**: Target vs. actual allocation tracking, custom target templates, and deposit-only or full buy/sell rebalance calculations.
- **Growth Simulator**: Long-term compounding projections with configurable deposits, return rate, dividend yield, horizon, and DRIP toggle.
- **Orders, Watchlist & Tax**: Order history, watchlist tracking, macro/stock news feeds, tax summary, and CSV export.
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
