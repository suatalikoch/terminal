# Apple Human Interface Guidelines (HIG) & Design System Spec

This document specifies the complete Apple-grade design philosophy and design system implementation for the **Trading 212 Pro Portfolio Terminal**.
Any AI assistant or developer working on this project MUST follow these specifications for every existing and future UI component to ensure a cohesive, unified, high-polish user interface.

---

## The 6 Core Apple HIG Design Philosophies

Apple's Human Interface Guidelines rest on six core pillars:

1. **Aesthetic Integrity (Form Follows Function with Restraint)**:
   - Visuals never compete with data. Decoration exists solely to reinforce hierarchy, focus, and clarity.
   - Clean negative space, quiet unobtrusive lines, and zero garish colors.
2. **Consistency (Familiarity & Predictability)**:
   - Identical UI paradigms across all views: If one table filters or sorts, all tables filter and sort using identical controls.
   - Standardized interaction states: Every clickable surface provides identical tactile feedback (`active:scale-[0.98]`, subtle hover brighten/darken).
3. **Direct Manipulation & Immediacy**:
   - Immediate feedback on interaction: Instant client-side filtering without layout shift, reactive toggle switches, smooth slider scrubbers.
4. **Visual Depth & Materials (Vibrancy & Translucency)**:
   - Layered elevation using materials: Frosted blur headers (`backdrop-blur-md bg-white/80 dark:bg-[#0b0c10]/80`), translucent overlays, and subtle hairline borders instead of heavy shadows.
5. **Metaphor & Information Chunking**:
   - Related metrics are grouped into clean semantic cards. Critical metrics are surfaced in high-density KPI strips with clear units and visual signals.
6. **User Control & Non-Destructive Actions**:
   - Reversible states, clear confirmations for irreversible actions (e.g. cache clearing or API disconnecting), and persistent privacy modes.

---

## 1. Geometry & Border Radius Hierarchy (Continuous Squircle)

Never mix arbitrary radiuses across components. Always adhere to the following scale:

| Element Type | Tailwind Class | Radius (px) | Visual Purpose |
|---|---|---|---|
| **Outer Card / Modal / View Shell** | `rounded-xl` | 12px | Top-level containers, dashboard panels, modals, view tables |
| **Inner Sub-Cards / KPI Metric Strips** | `rounded-lg` | 8px | KPI stats cards, parameter blocks, scenario callout boxes |
| **Interactive Controls & Inputs** | `rounded-lg` | 8px | Text inputs, number boxes, search bars, primary buttons |
| **Filter Pills & Segmented Controls** | `rounded-md` | 6px | Toggle tabs, segmented controls, filter pills inside pillbars |
| **Micro Badges & Ticker Tags** | `rounded-md` or `rounded-full` | 6px / 9999px | Sector tags, status indicators (`ACTIVE`, `SHIELD`), ticker badges |

---

## 2. Spacing & Padding Standardization

Avoid arbitrary padding like `p-3.5`, `p-2.5`, `p-6` on identical card tiers:

| Component Level | Standard Padding | Standard Border / Shadow |
|---|---|---|
| **Major Container / Card** | `p-4 sm:p-5` | `border border-slate-200 dark:border-[#1e222d] shadow-xs` |
| **Metric / KPI Sub-box** | `p-3.5` or `p-4` | `border border-slate-200 dark:border-[#1e222d]` |
| **Table Container** | `overflow-hidden border border-slate-200 dark:border-[#1e222d] shadow-xs` |
| **Table Headings (`<th>`)** | `py-2.5 px-3.5` | `text-[10px] font-semibold uppercase tracking-wider font-mono` |
| **Table Rows (`<td>`)** | `py-2.5 px-3.5` | `divide-y divide-slate-100 dark:divide-[#1a1d26] text-xs` |
| **Input Fields** | `px-3 py-2 text-xs` | `border border-slate-200 dark:border-[#242838] rounded-lg` |

---

## 3. Materials, Elevation & Surface Hierarchy

Apple interfaces construct visual hierarchy through materials and translucent layers rather than artificial heavy drop shadows:

- **Surface 0 (App Canvas Background)**:
  - Light: `bg-[#f8fafc]` (subtle off-white zinc/slate).
  - Dark: `bg-[#08090c]` (obsidian institutional slate).
- **Surface 1 (Cards, Tables, Panels)**:
  - Light: `bg-white border border-slate-200 shadow-xs`.
  - Dark: `bg-[#101217] border border-[#1e222d] shadow-xs`.
- **Surface 2 (KPI Metric Tiles, Sub-cards, Control Bars)**:
  - Light: `bg-slate-50 border border-slate-200/80`.
  - Dark: `bg-[#0d0f14] border border-[#1a1e28]`.
- **Surface 3 (Translucent Top Bars & Floating Modals)**:
  - Light: `bg-white/80 backdrop-blur-md border-b border-slate-200/80`.
  - Dark: `bg-[#0b0c10]/80 backdrop-blur-md border-b border-[#1e222d]`.
- **Surface 4 (Tooltips & Popovers)**:
  - Light: `bg-slate-900 text-white shadow-xl border border-slate-800 rounded-lg`.
  - Dark: `bg-[#12141a] text-zinc-100 shadow-xl border border-[#242838] rounded-lg`.

---

## 4. Typography & Button Rules

### Typography Hierarchy
- **Font Stack**: System fonts with monospace numerals:
  - UI Labels, Headers, Sentences: `font-sans` (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`).
  - Numbers, Balances, Tickers, Metrics: `font-mono tabular-nums tracking-tight`.
- **Title 1 (View Header)**: `text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white`.
- **Title 2 (Card Header)**: `text-xs sm:text-sm font-semibold tracking-tight uppercase text-slate-900 dark:text-white`.
- **Caption / Metadata**: `text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-zinc-400`.

### Action Buttons
- **Solid Primary Buttons** (`bg-sky-500`, `bg-sky-600`, `bg-emerald-500`, `bg-indigo-600`):
  - **Text MUST ALWAYS be `text-white font-semibold`** (Never dark `text-slate-950`).
  - Hover & Active: `hover:opacity-95 active:scale-[0.98] transition cursor-pointer`.
- **Secondary / Outline Buttons**:
  - `bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] active:scale-[0.98] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white rounded-lg`.
- **Destructive Action Buttons** (e.g. Clear Cache, Delete):
  - Subtle tinted danger: `bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-900/40 dark:border-rose-900/60 rounded-lg`.

### Segmented Filter Pills & Tabs (macOS / iOS Segmented Controls)
- Container wrapper: `bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-[#242838] rounded-lg p-0.5`.
- Active pill: `bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs rounded-md px-2.5 py-1`.
- Inactive pill: `text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 rounded-md px-2.5 py-1`.

---

## 5. Micro-Interactions, Feedback & Haptics

Apple interfaces feel alive through subtle, tactile physics:
- **Button Pressing**: `active:scale-[0.98] transition duration-150` on all primary interactive buttons.
- **Card Hover Elevation**: `transition duration-150 ease-out hover:border-slate-300 dark:hover:border-[#2b3242]`.
- **Table Row Hover**: `hover:bg-slate-50 dark:hover:bg-[#141720] transition-colors duration-100`.
- **Pill Tab Switches**: Instant switch with no layout jank; active item highlighted with soft inset or micro-shadow.

---

## 6. Semantic Color & Status Signals

Colors must strictly adhere to semantic intent and remain legible across both Light and Dark modes:

| Semantic State | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| **Positive / Gain / Active** | `text-emerald-600 bg-emerald-50 border-emerald-200` | `text-emerald-400 bg-emerald-950/80 border-emerald-800/80` | Profits, +returns, active pies, SHIELD rating |
| **Negative / Loss / Alert** | `text-rose-600 bg-rose-50 border-rose-200` | `text-rose-400 bg-rose-950/80 border-rose-800/80` | Losses, drawdowns, deep dip, error alerts |
| **Neutral / Brand Accent** | `text-sky-600 bg-sky-50 border-sky-200` | `text-sky-400 bg-sky-950/60 border-sky-800/60` | Links, primary focus, interactive toggles |
| **Warning / Pending** | `text-amber-600 bg-amber-50 border-amber-200` | `text-amber-400 bg-amber-950/60 border-amber-800/60` | Pending orders, rebalance drift, medium risks |

---

## 7. Tables Standardization

Every table across the dashboard (Positions, Watchlist, Orders, Dividends, Risk, Overlap, Events, Fees) must share the identical layout:
1. **Header Control Bar**:
   - `p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3`.
   - Left: Title (`text-xs font-semibold uppercase tracking-wider font-mono text-slate-900 dark:text-white`) + count badge (`text-[10px] font-mono rounded-md px-2 py-0.5`).
   - Right: Instant Search Input (`Search` icon, `pl-8 pr-3 py-1.5 text-xs rounded-lg`) + Segmented Filter Pills.
2. **Column Headers (`<thead>`)**:
   - `bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[10px] font-mono uppercase tracking-wider border-b border-slate-200 dark:border-[#1e222d]`.
   - All sortable columns have cursor pointer, hover highlight, and matching `<ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-600" />`.
3. **Table Body (`<tbody>`)**:
   - `divide-y divide-slate-100 dark:divide-[#1a1d26] text-xs font-mono`.
   - Hover state: `hover:bg-slate-50 dark:hover:bg-[#141720] transition-colors`.
   - Primary asset/instrument cell: prominent holding logo (`HoldingLogo`), bold name (`text-slate-900 dark:text-white`), ticker badge below.

---

## 8. Sliders, Form Controls & Focus States

- **Range Sliders**:
  - Must specify: `className="w-full accent-sky-500 h-2 bg-slate-200 dark:bg-[#1a1e28] rounded-lg cursor-pointer appearance-none"`
- **Form Inputs**:
  - Must feature: `rounded-lg px-3 py-2 text-xs border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition`
- **Toggles & Switches**:
  - Pill switch track: `h-6 w-11 rounded-full transition-colors` with smooth sliding white circular thumb (`h-5 w-5 rounded-full bg-white shadow-xs`).

---

## 9. CSS Units & Strict 4px/8px Spacing Grid

To maintain strict Apple HIG consistency across Desktop, iOS, and Android WebViews:

- **Spacing Grid (No Half-Steps for Layout Gaps)**:
  - Page section vertical spacing: `space-y-4 sm:space-y-5` (`16px` / `20px`).
  - Card & KPI grids: `gap-3` (`12px`) or `gap-4` (`16px`). Never use `gap-2.5` or `gap-3.5`.
  - Inline controls & buttons: `gap-2` / `space-x-2` (`8px`), or `gap-1` (`4px`) for micro badges.
- **Typography (`rem` only, never `px`)**:
  - Always use Tailwind `rem` font sizes (`text-xs`, `text-sm`, or `text-[0.625rem]` / `text-[0.6875rem]` for 10px/11px micro-labels) so OS/browser accessibility text scaling works everywhere. Never go below `0.625rem` (`10px`).
  - Use `em` strictly for `letter-spacing` (`tracking-[0.06em]`) so tracking scales proportionally with font size.
- **Viewport Units (`dvh` over `vh`, avoid `100vw`)**:
  - Always use `min-h-dvh` / `h-dvh` instead of `min-h-screen` / `h-screen` (`100vh`) so mobile browser address bars and Capacitor safe areas never jump or clip.
  - Never use `100vw` on fixed or full-width elements (it includes scrollbar width); use `inset-x-*` or `100%`.
  - Never mix `rem` and `px` inside safe-area `calc()` expressions.
- **When `px` Is Allowed**:
  - Hairline borders (`1px`), box shadows, scrollbar widths, and fixed-aspect chart/map container heights (`h-[280px] sm:h-[430px]`). Text columns and badges must use `rem` (`w-16`, `max-w-40`, etc.).

---

## 10. Perceptual UX & Cognitive Design Laws

Apply these 5 laws deliberately **only where they solve a real usability problem** (never randomly):

1. **Law of Closure (Half-a-Card Peek on Horizontal Scrollables)**:
   - Never size horizontal scrollable items so they fit the screen edges exactly (which looks like a complete, static set). Let the next item peek through a cut right edge (`apple-scroll-peek` + trailing padding) on mobile horizontal scroll strips so users immediately perceive that more content scrolls off-screen.
2. **Figure & Ground (Dim What's Behind Focus)**:
   - Every modal or focused dialog must dim the background decisively (`bg-black/55 dark:bg-black/68` as a sibling backdrop behind Liquid Glass modals) so background contrast drops and the foreground dialog stands alone cleanly.
3. **Banner Blindness (Don't Make Important Things Look Like Ads)**:
   - Avoid loud, bright full-width colored boxes at the top of views—users subconsciously skip them as ads. Render important notices as calm, native inline hairline callouts (`bg-slate-50 dark:bg-[#101217] border-l-2 border-l-sky-500`) integrated into the content flow.
4. **Shrink the Task (Parkinson's Law — Auto-Fill Known Data)**:
   - Pre-fill anything the system can infer (e.g., typing a postcode/address in Real Estate auto-fills coordinates, normalized `City, Country`, and default property label; dates default to today; optional fields stay collapsed or pre-populated).
5. **Avoid Choice Overload (Hick's Law)**:
   - Show only the primary decisions up front; tuck secondary configuration options (benchmarks, gridlines, sizing modes, layout toggles) inside `<GlassPopover>` settings menus so users aren't forced to compare too many controls at once.
