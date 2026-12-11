# Apple HIG & Apple Style Guide Audit (`APPLE_STYLE_AUDIT.md`)

**Audited against:**
1. [Apple Human Interface Guidelines (2025–2026)](https://developer.apple.com/design/human-interface-guidelines) — Layout, Typography, Color & Dark Mode, Materials & Liquid Glass, Accessibility, Tab Bars, Toolbars, Sheets & Popovers, Buttons & Menus, Segmented Controls & Toggles, Search Fields, Lists & Tables, and Charts.
2. [Apple Style Guide (June 2026)](https://support.apple.com/en-euro/guide/applestyleguide/welcome/web) — Capitalization, UI Microcopy, Numbers/Currency/Dates, Punctuation, and Apple UI Terminology.

**Scope:** Read-only audit of `client/index.html` and all 74 files in `client/src/`. **No application code has been modified**—this document lists concrete changes awaiting your approval.

---

## Executive Summary

### What the App Already Does Well
- **Liquid Glass separation:** Floating chrome (`MobileBottomNav`, `TopBar`, `GlassOverlay`, `SegmentedControl`, `GlassSwitch`) applies Liquid Glass strictly on mobile (`< 768px`), keeping desktop solid and avoiding glass in the content layer (matches HIG *Materials*).
- **Scroll Edge Effect:** `.ios-topbar-progressive-blur` in `client/src/index.css` provides a soft variable-blur scrim behind the mobile status bar and floating top bar without opaque bar backgrounds (matches HIG *Toolbars / Scroll edge effects*).
- **Chart design:** Trailing Y-axes (`orientation="right"`), horizontal scrubbing readouts, and `tabular-nums` on `.font-mono, table` align closely with HIG *Charts*.
- **Edge-to-edge viewport:** `viewport-fit=cover` in `client/index.html:5` with top/bottom `env(safe-area-inset-*)` in `index.css`, `TopBar.tsx`, and `MobileBottomNav.tsx`.

### Priority Summary
| Priority | Category | Scope / Count | Impact |
|---|---|---|---|
| **P0 (Critical)** | WCAG AA contrast failures, tiny mobile touch targets (`10×10px`–`32×32px`), missing `focus-visible` & ARIA semantics, desktop regressions | ~180+ elements | Accessibility, usability & desktop integrity |
| **P1 (High)** | Sub-11pt (`10px`) font sizes (413 occurrences), `font-mono` + `uppercase` overuse (163 lines), hardcoded hex colors (1,530 occurrences → semantic CSS tokens), `prefers-reduced-transparency` & reduced-motion gaps | System-wide | Authentic Apple visual hierarchy & legibility |
| **P2 (Polish)** | UI copy, Apple capitalization rules, jargon removal, typographic ellipsis (`…`), en-dash minus signs (`–`), consistent radii/padding, horizontal safe areas | ~25 components | Trustworthy tone, consistency & polish |

---

## 1. Typography

### Apple HIG Rules
- **Platform minimums & defaults:** **11 pt** minimum (`Caption 2`) and **17 pt** default `Body` on iOS/iPadOS; **10 pt** minimum and **13 pt** default `Body` on macOS.
- **SF Pro tracking & Dynamic Type:** San Francisco uses optical letter-spacing (`11 pt`: `+0.06 pt`, `13 pt`: `-0.08 pt`, `15 pt`: `-0.23 pt`, `17 pt`: `-0.43 pt`, `28 pt`: `+0.38 pt`, `34 pt`: `+0.40 pt`) and scales ≥ 200% for Dynamic Type without truncating scrollable text or clipping fixed containers.
- **Weights:** Prefer Regular, Medium, Semibold, Bold; avoid Ultralight, Thin, Light.
- **Monospace vs. proportional:** Reserve `SF Mono` (`font-mono`) for numbers, tickers, and code—never prose headings, descriptions, or empty states. Use `tabular-nums` on proportional SF Pro for aligned numeric figures.
- **All-caps:** Avoid ALL CAPS on section headers and prose labels (HIG *Writing* & ASG *capitalization*).

### Concrete Codebase Changes

1. **Eliminate `10px` (`text-[0.625rem]`) text on mobile (610 sub-12px occurrences total: `413` × `10px`, `195` × `11px`, `2` × `text-[11px]`):**
   - Bump `10px` mobile labels/captions to at least `0.6875rem` (`11px`, HIG `Caption 2`) and primary table headers / secondary metadata to `0.75rem` (`12px`, HIG `Caption 1`).
   - High-impact locations:
     - `client/src/components/MobileBottomNav.tsx:296, 318` — Tab bar labels (`10px` → `11px` with `font-medium`).
     - `client/src/components/SegmentedControl.tsx:33` — `size="xs"` label size (`10px` desktop → `11px`).
     - `client/src/components/DataTable.tsx:223, 295` — Count badges & `<th>` column headers (`10px` → `11px`–`12px`).
     - `client/src/components/NotificationsView.tsx:498, 630, 690` — Unread count, asset badge, timestamps.
     - `client/src/components/PositionsTable.tsx:225`, `StockDetailView.tsx:525, 902`, `TaxView.tsx:442`, `CalendarView.tsx:155, 163, 189, 294`, `AllocationCharts.tsx:78, 127`, `MoreView.tsx:129`, `SettingsView.tsx:918, 920`.

2. **Remove `font-mono` + `uppercase` from non-numeric prose headings, labels, and empty states (163 lines):**
   - Keep `font-mono` (or proportional `tabular-nums`) strictly for numeric amounts, percentages, dates, tickers, and chart axes.
   - Switch prose UI copy to proportional `font-sans` in Title Case or Sentence Case (no `uppercase`, no `font-mono`):
     - Section/table headers & card labels: `DataTable.tsx:219`, `SettingsView.tsx:782, 909`, `NotificationsView.tsx:494, 547`, `StockDetailView.tsx:902`, `TaxView.tsx:442`, `CalendarView.tsx:155-191`, `FinancesDebtTab.tsx:194-351`, `FinancesSavingsTab.tsx:96-180`.
     - Mobile workspace pill: `TopBar.tsx:112` (`INVESTING` → `Investing` in `font-semibold`, no `font-mono uppercase`).
     - Empty states: `DataTable.tsx:284, 361`, `CashFlowView.tsx:351`, `FinancesHouseholdTab.tsx:135`, `StockDetailView.tsx:1345, 1412`.

3. **Define explicit `SF Mono` stack & Apple Dynamic Type utility scale in `client/src/index.css:11-15`:**
   - Add an explicit `.font-mono` stack (`ui-monospace, "SF Mono", SFMono-Regular, Menlo, Monaco, Consolas, monospace`).
   - Add semantic Apple text-style utility classes (`Large Title` 34/41px, `Title 2` 22/28px, `Headline` 17/22px, `Subhead` 15/20px, `Footnote` 13/18px, `Caption 1` 12/16px, `Caption 2` 11/13px) with HIG optical letter-spacing and `rem` scaling.

---

## 2. Spacing, Layout & Touch Targets

### Apple HIG Rules
- **Touch targets (iOS / iPadOS):** Minimum **44×44 pt** hit region (28×28 pt absolute floor; macOS 28×28 pt default, 20×20 pt floor).
- **Inter-control spacing:** **~12 pt** around bezeled controls; **~24 pt** around non-bezeled controls.
- **Safe areas:** Respect all 4 edges (`top`, `bottom`, `left`, `right`) for landscape notch / Dynamic Island support.
- **Consistent corner radii & card rhythm:** Predictable surface hierarchy across inset-grouped mobile lists, desktop cards, and bottom sheets.
- **Desktop continuity & no duplicate mobile controls:** Keep desktop controls intact when simplifying mobile; avoid repeating primary action buttons inline and in floating bars.

### Concrete Codebase Changes

1. **Fix undersized mobile touch targets (`< 44×44px`) using expanded hit areas or larger mobile sizing:**
   - **Critical (`10×10px`!):** `client/src/components/NotificationsView.tsx:618-628` — Active/paused alert toggle button (`w-2.5 h-2.5`) → expand to a `44×44px` hit region or replace with `GlassSwitch` / status pill (`min-h-[44px]`).
   - **Critical (`26×26px`):** `client/src/components/NotificationsView.tsx:637-647` — Delete alert button (`p-1.5` around `w-3.5 h-3.5`) → `h-11 w-11` (`44×44px`) on mobile.
   - **High (`21–24px` tall):** `client/src/components/GlassSwitch.tsx:26-27, 164` — Visual track can stay sleek (`50×21` / `58×24`), wrapped in a `min-h-[44px]` touch hit-slop container on mobile.
   - **High (`28–32px`):**
     - `client/src/components/GlassOverlay.tsx:219` — Mobile sheet close button (`h-8 w-8` → `44×44px` hit region with `h-8 w-8` visual circle).
     - `client/src/components/AnalyticsView.tsx:387`, `CalendarView.tsx:236, 254`, `RealEstateView.tsx:498` (`h-7 w-7` → `h-10 w-10 md:h-7 md:w-7`).
     - `client/src/components/DividendsView.tsx:214`, `PerformanceChart.tsx:451`, `PiesView.tsx:305, 546`, `PortfolioHeatmap.tsx:276`, `SimulatorView.tsx:753`, `StockDetailView.tsx:970`, `WatchlistView.tsx:256` (`h-8 w-8` → `h-10 w-10 md:h-8 md:w-8`).
     - `client/src/components/NotificationsView.tsx:471, 481` (`h-10 w-10` → `h-11 w-11`).
     - `client/src/components/PositionsTable.tsx:234-238` (`py-0.5` tap-to-cycle metric pill → add vertical touch target padding).
     - `client/src/components/SegmentedControl.tsx:32-34` (`size="xs"` `py-1` → `min-h-[36px] md:min-h-0` on mobile) and `MobileBottomNav.tsx:289-319` (`min-h-[44px]`).

2. **Add horizontal safe-area insets (`safe-area-inset-left` / `safe-area-inset-right` — currently `0` occurrences):**
   - Update `client/src/App.tsx:888` (`<main>`), `client/src/components/TopBar.tsx:100`, `client/src/components/MobileBottomNav.tsx:201`, `client/src/components/StockDetailView.tsx:503`, and `client/src/components/PiesView.tsx:173` to apply `max(0.75rem, env(safe-area-inset-left))` and `max(0.75rem, env(safe-area-inset-right))`.

3. **Standardize card corner radii and padding (13 distinct padding patterns & 2 conflicting `rounded-2xl rounded-xl` elements):**
   - Fix conflicting radius classes on the same element (`dark:bg-[#101217]` cards).
   - Standardize to: mobile inset-grouped cards = `rounded-2xl p-3.5`; desktop cards = `md:rounded-xl md:p-5`; bottom sheets = `rounded-t-[28px]`.

4. **Fix pending desktop regressions, layout duplication & gauge polish:**
   - **Restore desktop-only section titles (`hidden md:flex`)** on tables/charts where titles were removed globally instead of mobile-only (`DividendsView`, `AnalyticsView`, `CashFlowView`, `OrdersView`, `TaxView`, `MacroNewsView`, `RebalancerView`, `StockDetailView` AutoInvest Pies).
   - **Restore desktop Calendar `Timeline | Month Grid` control** in `client/src/components/CalendarView.tsx` (currently only exists in the `md:hidden` header).
   - **Remove duplicate mobile `Compute` button** in `client/src/components/RebalancerView.tsx` (keep inline on `hidden md:flex`, keep floating pill on mobile).
   - **Finish extracting shared `LoadMoreButton` / `useLoadMore`** across the 6 manual copies (`DividendsView`, `AnalyticsView`, `OrdersView`, `CashFlowView`, `TaxView`, `StockEtfDistributionSection`) — `DataTable.tsx` & `PositionsTable.tsx` already use it and `TablePagination.tsx` was deleted.
   - **Add initial mount swing animation** to `FearGreedGauge` in `client/src/components/MacroNewsView.tsx` so the needle animates smoothly from `0` to the live score on load.
   - **Verify `StockDetailView` 2-row KPI cards** (`auto-cols-[46vw]`): allow 2-line wrapping instead of mid-word `truncate` on narrow (`320–360px`) viewports so values/labels never clip with `…`.

---

## 3. Colors & Dark Mode

### Apple HIG Rules
- **Semantic tokens:** Use semantic surface (`systemBackground`, `secondarySystemBackground`, `tertiarySystemBackground`, `systemGroupedBackground`), foreground (`label`, `secondaryLabel`, `tertiaryLabel`), and separator tokens instead of scattered hex values.
- **Unified System Colors (2025/2026):** Blue `#0088FF` / `#0091FF`, Green `#34C759` / `#30D158`, Red `#FF383C` / `#FF4245`, Orange `#FF8D28` / `#FF9230`, Gray 6 `#F2F2F7` / `#1C1C1E`.
- **Dark Mode elevation:** `base` (`#06070A`) for primary canvas vs. `elevated` (`#141720` / `#1C1C1E`) for foreground sheets/popovers.
- **WCAG AA Contrast:** **≥ 4.5:1** for text ≤ 17 pt; **≥ 3:1** for 18 pt+ or Bold, in both Light and Dark Mode.
- **Never rely on color alone:** Pair status colors with icons, `+`/`–` signs, badges, or screen-reader/visible text.

### Concrete Codebase Changes

1. **Fix WCAG AA contrast failures across Light and Dark Mode:**
   - **Light Mode `text-slate-400` (`#94a3b8` on `#ffffff` = `2.56:1` — FAIL, `157` occurrences):**
     - Upgrade readable text (empty states, subtitles, timestamps, secondary labels) to `text-slate-500` (`#64748b`, `4.76:1`) or `text-slate-600` (`#475569`, `7.58:1`).
     - Key files: `DataTable.tsx:284, 361`, `SettingsView.tsx:317, 350, 375, 401`, `NotificationsView.tsx:553, 690`, `AnalyticsView.tsx:601, 683`, `CashFlowView.tsx:351`, `StockDetailView.tsx:1345, 1412`, `FinancesSavingsTab.tsx:234, 249`.
   - **Dark Mode `dark:text-zinc-600` (`#52525b` on `#101217` = `2.55:1` — SEVERE FAIL, `15` occurrences):**
     - Upgrade to `dark:text-zinc-400` (`#a1a1aa`, `7.42:1`) in `DataTable.tsx:321`, `PositionsTable.tsx:134, 149`, `MoreView.tsx:171, 202, 220`, `NotificationsView.tsx:693`.
   - **Dark Mode `dark:text-zinc-500` (`#71717a` on `#101217` = `4.08:1` — FAIL for small text, `47` occurrences) & bare `text-zinc-500` (`51` occurrences):**
     - Upgrade to `dark:text-zinc-400` (`7.42:1`) on all body/metadata text (`SettingsView.tsx:317, 350, 375, 401, 626, 963`, `DataTable.tsx:284, 361`, `NotificationsView.tsx:690`).

2. **Introduce semantic CSS custom properties in `client/src/index.css` (replacing 1,530 hardcoded hex occurrences / 63 unique hex values incrementally):**
   - Define `--bg-canvas`, `--bg-surface`, `--bg-surface-secondary`, `--bg-elevated`, `--border-subtle`, `--border-strong`, `--text-primary`, `--text-secondary`, `--text-tertiary`, `--accent-blue`, `--accent-green`, `--accent-red`, `--accent-orange` in `:root` and `html.dark` (plus `@media (prefers-contrast: more)` overrides).
   - Replace the fragile attribute-substring selector in `client/src/index.css:58-75` (`[class*="dark:bg-[#101217]"]`) with semantic CSS classes/tokens.

3. **Pair color-only status indicators with non-color cues:**
   - `client/src/components/TopBar.tsx:156-171` — Display the numeric unread count (`1–9+`) inside the red glass notification badge instead of a bare dot (matches HIG *Tab Bars / Badges*).
   - `client/src/components/NotificationsView.tsx:624-627` — Pair alert status dot with explicit `Active` / `Paused` state text or a `GlassSwitch`.
   - `client/src/components/NotificationsView.tsx:677` — Add `<span className="sr-only">Unread</span>` alongside the unread indicator dot.
   - `client/src/components/SettingsView.tsx:400` — Pair the live/paused log status dot with `Live` / `Paused` text.

---

## 4. Accessibility

### Apple HIG Rules
- **Keyboard Focus:** Every interactive element needs a visible `focus-visible` indicator; never strip `outline` without a high-contrast replacement ring.
- **Reduce Motion (`prefers-reduced-motion: reduce`):** Disable spatial animations, marquees, progress animations, and smooth scrolling; replace spatial movement with simple fades.
- **Reduce Transparency (`prefers-reduced-transparency: reduce`):** Fall back from translucent Liquid Glass / `backdrop-filter` chrome to high-contrast solid surfaces.
- **VoiceOver & ARIA Semantics:** Use proper roles (`radiogroup`/`radio` or `tablist`/`tab`, `switch`, `dialog` with focus trap & focus restoration, `aria-current="page"`, `aria-sort`), and never rely on bare clickable `<div>` elements.

### Concrete Codebase Changes

1. **Add global `focus-visible` indicator and fix `focus:outline-none` removals (only `1` `focus-visible` vs `38` `focus:outline-none`):**
   - Add a global accessible focus rule in `client/src/index.css`:
     ```css
     :where(button, a, input, select, textarea, [tabindex]):focus-visible {
       outline: 2px solid var(--accent-blue, #0ea5e9);
       outline-offset: 2px;
     }
     ```
   - Fix `client/src/components/CommandPalette.tsx:277` (currently strips outline with zero focus indicator) and convert `focus:outline-none` inputs (`FinancesView.tsx`, `GoalsView.tsx`, `RebalancerView.tsx`, `SettingsView.tsx`, `Sidebar.tsx`, `SimulatorView.tsx`, `StockDetailView.tsx`) to use crisp `focus-visible:ring-2 focus-visible:ring-sky-500/70`.
   - Scope `.recharts-wrapper, .recharts-wrapper * { outline: none !important; }` (`client/src/index.css:31-36`) to `:focus:not(:focus-visible)` so keyboard navigation into charts remains visible.

2. **Close `prefers-reduced-motion` gaps & add `prefers-reduced-transparency` support (currently `0` occurrences):**
   - Inside `@media (prefers-reduced-motion: reduce)` (`client/src/index.css:463-484`), also disable `.animate-marquee` (`:149`), `.animate-progress` (`:495`), `.animate-undo-countdown` (`:421`), `html { scroll-behavior: auto; }` (`:9`), and `.animate-pulse` (`SettingsView.tsx:400`).
   - Add `@media (prefers-reduced-transparency: reduce)` rules in `client/src/index.css` and `client/src/components/LiquidGlass.tsx` so `LiquidGlassLayer` renders opaque high-contrast backgrounds when users enable Reduce Transparency.

3. **Upgrade ARIA roles, keyboard navigation & focus trapping on core components:**
   - `client/src/components/SegmentedControl.tsx:221-286` — Add `role="radiogroup"`, `role="radio"`, `aria-checked={active}`, and Left/Right Arrow key navigation.
   - `client/src/components/MobileBottomNav.tsx:202-320` — Add `aria-label="Primary navigation"` to `<nav>` and `aria-current={isActive ? 'page' : undefined}` on tab buttons.
   - `client/src/components/GlassOverlay.tsx:152-241` — Trap keyboard focus inside open mobile dialogs and restore focus to the trigger element on close; add `role="dialog"` + `aria-label` on desktop popovers.
   - `client/src/components/DataTable.tsx:300-347` — Wrap sortable `<th>` headers in `<button type="button">` with `aria-sort="ascending" | "descending" | "none"`; support `tabIndex={0}` and Enter/Space activation on clickable `<tr>` rows.
   - `client/src/components/GlassSwitch.tsx:148-153` — Require `ariaLabel` (or `aria-labelledby`) so no switch lacks an accessible name.

4. **Convert `13` bare clickable `<div>` elements into `<button>` or keyboard-accessible `role="button"` controls:**
   - `AnalyticsView.tsx:577`, `CalendarView.tsx:283, 381, 433`, `DividendsView.tsx:365`, `LandingPage.tsx:470`, `OrdersView.tsx:207`, `PiesView.tsx:642`, `PositionsTable.tsx:214`, `Sidebar.tsx:708`, `TaxView.tsx:522`, `WatchlistView.tsx:286`.

---

## 5. UI Copy, Capitalization & Terminology (Apple Style Guide)

### Apple Style Guide Rules
- **Title-style capitalization:** Buttons, menu items, navigation/tab titles, short setting names, sentence-fragment alert titles (capitalize first/last words, nouns, verbs, adjectives, adverbs, and phrasal verb prepositions like `Turn On`; keep `a, an, the, and, but, or, for, in, of, on, to, with, as` lowercase).
- **Sentence-style capitalization:** Table column headers and cells, placeholder text, full-sentence alerts, and helper descriptions.
- **Punctuation:** Use Unicode **ellipsis (`…`, U+2026)** (never `...`), append `…` to commands that open a view or require additional input (`Export…`, `Edit…`) and active progress states (`Loading…`); use **en dash (`–`)** for negative numbers (`–4.25%`) and ranges (`2024–2026`); use **curly apostrophes (`’`)**; end complete-sentence helper text with a period and omit periods on fragments.
- **Voice & terminology:** `Turn On` / `Turn Off` (never `Enable/Disable` or `Toggle`); `Tap` on mobile / `Click` on desktop; spell out `and` instead of `&` where space allows; omit technical developer jargon (`API`, `endpoints`, `Cache`, `Same Origin`, `Cloudflared`, `FX Sync`, `FIFO`, `Compute`); avoid `e.g.` in placeholders; avoid exclamation marks and `please`.

### Concrete Codebase Changes

| Category | Current Copy & Location | Apple Style Guide Fix |
|---|---|---|
| **ASCII `...` → Unicode `…`** | 40+ strings across `TopBar.tsx:199`, `DataTable.tsx:106`, `OrdersView.tsx:121, 156`, `DividendsView.tsx:132`, `RebalancerView.tsx:132, 295`, `SettingsView.tsx:118, 548, 626, 679, 963`, `TaxView.tsx:279, 503`, `CashFlowView.tsx:159, 283`, `CryptoView.tsx:230`, `MacroNewsView.tsx:213, 338`, `NotificationsView.tsx:445`, `StockDetailView.tsx:803`, `PositionsTable.tsx:167`, `WatchlistView.tsx:202`, etc. | Replace all ASCII `...` with Unicode `…` (`Loading…`, `Calculating…`, `Search…`) |
| **Enable/Disable → Turn On/Off** | `Enable Privacy Mask` / `Disable Privacy Mask` (`TopBar.tsx:93, 228-229`, `App.tsx:830`, `AllocationCharts.tsx:35`, `PiesView.tsx:505, 722`); `Enabled`/`Disabled` vs `Allowed`/`Blocked` (`SettingsView.tsx:833, 841` vs `:318`) | Use `Turn On Privacy Mask` / `Turn Off Privacy Mask`; unify consent state labels (`Allowed` / `Not Allowed` or `On` / `Off`) |
| **Mobile `Click` → `Tap`** | `Active (click to pause)` / `Paused (click to resume)` (`NotificationsView.tsx:627`), `Click to edit Dividend Yield %` (`SimulatorView.tsx:522`) | Use `Tap to pause` / `Tap to resume` and `Tap to edit dividend yield` (or device-neutral `Pause alert` / `Edit dividend yield`) |
| **Technical Jargon Removal** | `Clear Backend Cache` (`SettingsView.tsx:425`), `Force fresh pull from Trading 212 endpoints` (`SettingsView.tsx:890`), `Trading 212 API Rate Limiter Status` (`SettingsView.tsx:910`), `Same Origin` (`SettingsView.tsx:351`), `Update Cloudflared tunnel or remote API without rebuilding the app.` (`SettingsView.tsx:371`), `Workspace Base Currency (FX Sync)` (`SettingsView.tsx:284`), `Compute` (`RebalancerView.tsx:132, 295`), `Realized Gains (FIFO)` (`TaxView.tsx:279, 294, 442`) | Replace with plain user terms: `Clear Cached Data`, `Fetch the latest data from Trading 212.`, `Server Rate Limits`, `Default Server`, `Change the server address used to sync your portfolio.`, `Base Currency`, `Calculate`, `Realized Gains` |
| **Inconsistent Spelling** | `Cashflow` (`navConfig.ts:128`) vs `Cash Flow` (`navConfig.ts:138, 157`, `TopBar.tsx:34, 53`) | Standardize on `Cash Flow` everywhere |
| **Mixed Capitalization** | `New Alert` beside `Mark all read` (`NotificationsView.tsx:525, 534`, `:470, 480`); sentence/title mixing in `PiesView.tsx:133` vs `NotificationsView.tsx:657` vs `DataTable.tsx:117` | Use consistent Title-style on peer buttons (`New Alert`, `Mark All as Read`) and empty-state titles (`No Pies Yet`, `No Notifications`, `No Matching Records`) with sentence-case helper text |
| **Inconsistent Trailing Periods** | `SettingsView.tsx:790, 804, 822, 874, 890` (no periods) vs `SettingsView.tsx:857` (period); `Server cache cleared.` vs `Server cache cleared` (`:157-158`) | End all full-sentence helper descriptions with a period; omit periods on fragments and short toast notifications |
| **Placeholders with `e.g.`** | `Loan name (e.g. Mortgage)` (`FinancesDebtTab.tsx:231`), `Goal title (e.g. €250k FIRE)` (`GoalsView.tsx:200`), `e.g. AAPL, MSFT, VWCE` (`WatchlistView.tsx:187`), abbreviations `Min/mo (€)`, `Lat`, `Lng`, `Monthly +` (`RealEstateView.tsx`, `FinancesDebtTab.tsx`) | Put field names in `<label>`, keep placeholders as clean concrete examples (`Mortgage`, `Retirement fund`, `AAPL, MSFT, VWCE`); spell out cramped label abbreviations where room allows |
| **Inconsistent Button Labels** | `Export` (`TopBar.tsx:267`) vs `CSV` (`CryptoView.tsx:568`, `FinancesView.tsx:776`, `RealEstateView.tsx:798`) vs `Export Portfolio CSV` (`TopBar.tsx:97`); `Clear Backend Cache` vs `Clear Cache` (`SettingsView.tsx:425, 897`); `Erase All Local Browser Data` vs `Erase Local Data` (`SettingsView.tsx:436, 865`) | Standardize across mobile and desktop: `Export CSV`, `Clear Cache`, `Erase Local Data` |
| **Overuse of `&` (119 lines)** | `TopBar.tsx:28-56`, `navConfig.ts:88-157`, `MoreView.tsx:77-101`, `SettingsView.tsx:284-839` | Spell out `and` in descriptions, alerts, and spacious desktop headers; keep `&` only in compact mobile tab/nav labels with tight width constraints |
| **Minus Sign & Currency Display** | ASCII `-` in negative amounts/returns (`client/src/utils/format.ts` and view formatters) | Use Unicode minus/en dash (`–`) for negative numbers and numeric ranges (`2024–2026`); use uppercase ISO 4217 codes (`EUR`, `USD`) when disambiguating currencies |

---

## 6. Recommended Phased Execution Plan (Awaiting Approval)

Once approved, we can execute these changes safely in **4 phases**, running `npm --prefix client run build` (`tsc -b && vite build`) after every phase:

1. **Phase 1 — Desktop Regressions, Load More Consolidation & Visual Polish:**
   - Complete `LoadMoreButton` / `useLoadMore` deduplication in `DividendsView`, `AnalyticsView`, `OrdersView`, `CashFlowView`, `TaxView`, and `StockEtfDistributionSection`.
   - Restore `hidden md:flex` desktop titles and the desktop Calendar `Timeline | Month Grid` toggle in `CalendarView.tsx`.
   - Remove the duplicate mobile `Compute` button in `RebalancerView.tsx`, add mount swing animation to `FearGreedGauge` in `MacroNewsView.tsx`, and allow clean wrapping in `StockDetailView` 2-row KPI cards.
2. **Phase 2 — Accessibility, Contrast & Touch Targets (P0):**
   - Fix all WCAG AA contrast failures (`text-slate-400` → `text-slate-500`, `dark:text-zinc-500/600` → `dark:text-zinc-400`).
   - Expand mobile touch targets to ≥ `44×44px` (`NotificationsView` toggle/delete buttons, `GlassSwitch` hit-slop, `GlassOverlay` close button, `h-7/h-8` icon buttons, `SegmentedControl`, `MobileBottomNav`).
   - Add global `:focus-visible` rings, `prefers-reduced-transparency`, remaining `prefers-reduced-motion` rules, ARIA roles + focus trapping on `SegmentedControl`/`MobileBottomNav`/`GlassOverlay`/`DataTable`, non-color status cues, and keyboard support for the 13 clickable `<div>`s.
3. **Phase 3 — Typography, Semantic Tokens & Safe Areas (P1):**
   - Upgrade `text-[0.625rem]` (`10px`) text to `11px`–`12px` across mobile views and replace `font-mono uppercase` on prose headings/empty states with `font-sans`.
   - Add semantic CSS color custom properties (`--bg-canvas`, `--bg-surface`, `--text-primary`, etc.) + Dynamic Type classes in `client/src/index.css`, add `safe-area-inset-left/right`, and standardize card radii/padding.
4. **Phase 4 — Apple Style Guide UI Copy & Terminology (P2):**
   - Apply Unicode ellipsis (`…`), `Turn On`/`Turn Off`, mobile `Tap`, plain-language Settings/Rebalancer/Tax copy, unified `Cash Flow` spelling, Title Case / Sentence Case consistency, clean placeholders, and unified button labels.

---

*No app files were modified during this audit. Reply to approve all phases or specify which phases/items you want me to implement.*
