# Portfolio212 Pro 📈

A professional portfolio management and financial analytics platform designed specifically for **Trading 212**. Connects seamlessly to the official Trading 212 Public API (Beta) to ingest live positions, cash balances, AutoInvest pies, and dividend history, while adding powerful analytics, rebalancing algorithms, and compound growth modeling on top.

---

## 🌟 Key Features

### 1. 🔗 Direct Trading 212 Connection (Live & Practice)
- Connects directly to `https://live.trading212.com/api/v0` or `https://demo.trading212.com/api/v0`.
- Secure proxy architecture: API keys are handled securely by the backend service without leaking to public clients.
- Built-in rate-limit protection and caching layer to prevent `429 Too Many Requests`.
- Built-in realistic **Simulated Demo Mode**: Test all analytics, rebalancing tools, and simulators instantly without entering an API key.

### 2. 📊 Advanced Portfolio Analytics & Health
- **Diversification Score (0-100)**: Evaluates portfolio breadth, single-stock concentration risk, and sector spread.
- **Sector & Asset Class Breakdown**: Interactive Donut and distribution charts (Equities, ETFs, Cash reserves).
- **Concentration Analysis**: Track the exact weight held in your Top 3, Top 5, and Top 10 holdings.
- **Top Movers**: Instant identification of best and worst performing assets by return % and absolute P&L.

### 3. 💵 Dividend Income & Projections
- **Historical Dividend Timeline**: Monthly bar chart tracking dividend payments received over time.
- **Future Dividend Forecast**: Calculates estimated annual and monthly passive cash flow based on current holdings and dividend yields.
- **Effective Portfolio Yield**: Weighted annual yield on market value.
- **Detailed Payout Ledger**: Full transaction log of past payouts, per-share gross amounts, and payment dates.

### 4. 🥧 Trading 212 AutoInvest Pies Tracker
- Real-time visualization of your Trading 212 Pies.
- Target share vs. actual share tracking for each slice.
- Pie cash, net result, and cumulative yields.

### 5. ⚖️ Smart Target Rebalancer
- Define your custom target percentage allocations or choose from built-in templates (*Core Growth*, *Dividend Aristocrats*, *Equal Weight*).
- Optional **"New Cash Deposit"** rebalancing: compute how to deploy incoming deposits to restore target weights without triggering taxable sell events.
- Produces clear, actionable **BUY**, **SELL**, or **HOLD** order recommendations with exact share estimates.

### 6. 🚀 Compound Growth & Financial Freedom Simulator
- Interactive long-term wealth projection model.
- Customizable parameters: Initial capital, monthly deposit, expected capital growth rate, dividend yield, and time horizon (1-35 years).
- Dividend Reinvestment Plan (DRIP) toggle.
- Interactive Area Chart comparing total principal contributions vs. exponential compound interest growth.

### 7. 📄 Export & Reporting
- One-click CSV export of your entire portfolio holding list with purchase costs, current prices, gains, sectors, and weights for tax reporting and archiving.

---

## 🛠️ Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts.
- **Backend**: Node.js, Express, TypeScript (`tsx`), CORS.
- **Integration**: Trading 212 Public API (v0).

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
# In the root repository directory
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Start the Development Server
Run both the backend proxy (`http://localhost:3001`) and frontend app (`http://localhost:5173`) with a single command:
```bash
npm run dev
```

### 3. Open in Browser
Visit **`http://localhost:5173`** in your browser.

---

## 🔑 How to Connect Your Trading 212 Account

1. Open the **Trading 212** mobile app or web platform.
2. Go to **Settings** &rarr; **API (Beta)**.
3. Click **Generate API Key** (ensure read permissions for Account and Orders are granted).
4. In Portfolio212 Pro, click the **Connect Trading 212** button in the top navigation bar.
5. Select **Live Account** (for real investments) or **Practice (Demo)** (for virtual paper trading).
6. Paste your API key and click **Verify & Connect**.
