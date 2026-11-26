---
name: verify-release
description: Runs strict code quality, type checks, and production build verifications for this Trading 212 portfolio workspace. Trigger when preparing changes, validating pull requests, or testing releases.
---

# Release & Quality Verification Checklist

Use this workflow whenever verifying changes, before committing, or when asked to run pre-flight checks.

## Core Rules & Guardrails
- **Dark Theme Priority**: Maintain dark theme tokens (`#101217`, `#1e222d`) across all UI additions.
- **Privacy Masking**: Every displayed monetary amount or balance must retain the `.privacy-mask` CSS class.
- **Data Integrity**: Never alter the DCA benchmark or net deposit curves without explicit instructions.
- **No Residual AI Clutter**: Ensure UI titles, metrics ribbons, and tooltips are clean, senior-grade, and concise.

## Verification Steps

### 1. Static Type Analysis
Run typechecking across both `server` and `client` workspaces:
```powershell
npm run typecheck
```
*Expected: Exit code 0, 0 diagnostic errors.*

### 2. Client Production Build
Test the Vite production bundle:
```powershell
npm run build
```
*Expected: Exit code 0. Review any oversized chunks or asset regressions.*

### 3. Server Startup & Health (Optional)
If server changes were made, verify it starts cleanly without throwing unhandled exceptions:
```powershell
npm --prefix server run build
```

## Checklist Before Finishing
- [ ] `npm run typecheck` passes with zero errors
- [ ] `npm run build` succeeds
- [ ] No invalid Tailwind classes (e.g. use `h-5` instead of `h-4.5`)
- [ ] User preferences (filters, chart toggles, active tab) persist in `localStorage`
