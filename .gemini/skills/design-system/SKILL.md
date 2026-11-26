---
name: design-system
description: Enforces the Apple-grade Human Interface Guidelines (HIG), border radiuses, padding, button typography, surface materials, and table consistency for the Trading 212 Pro Portfolio Terminal.
---

# Apple-Grade Design System & HIG Skill

When modifying or creating any user interface component in this repository, you must adhere strictly to Apple's Human Interface Guidelines codified in [DESIGN.md](../../DESIGN.md).

## Core Rules:

1. **Border Radius Consistency (Continuous Squircle)**:
   - Outer Cards & Tables: `rounded-xl` (12px)
   - Inner Metric Strips & Input Controls: `rounded-lg` (8px)
   - Segmented Pills & Micro-badges: `rounded-md` (6px) or `rounded-full`

2. **Padding & Spacing Standard**:
   - Main Cards: `p-4 sm:p-5`
   - Secondary Strips & Table Controls: `p-3.5` or `p-4`
   - Table cells: `py-2.5 px-3.5`

3. **Surface & Material Elevation**:
   - Canvas: `bg-[#f8fafc]` (light) / `bg-[#08090c]` (dark)
   - Surface 1 (Cards): `bg-white` (light) / `bg-[#101217]` (dark) with `border border-slate-200 dark:border-[#1e222d] shadow-xs`
   - Surface 2 (Control Bars/KPIs): `bg-slate-50` (light) / `bg-[#0d0f14]` (dark)
   - Translucent Headers: `backdrop-blur-md bg-white/80 dark:bg-[#0b0c10]/80`

4. **Button Typography & States**:
   - Primary solid action buttons: ALWAYS `text-white font-semibold` (never black `text-slate-950`).
   - Tactile feedback: `active:scale-[0.98] transition cursor-pointer`.

5. **Table Architecture**:
   - Unified control bar (`p-3.5 border-b` with search input and segmented pills).
   - `ArrowUpDown` sorting carets on all sortable headers.
   - Clean hover rows: `hover:bg-slate-50 dark:hover:bg-[#141720] transition-colors`.
   - Dividing lines: `divide-y divide-slate-100 dark:divide-[#1a1d26]`.
