# BenchQuote DESIGN.md

## Mode
Operate mode. The visitor is an estimator or shop owner pricing incoming RFQs and chasing quiet quotes. Scanability, speed, and earned familiarity lead.

## Visual World
Warm drafting-paper workbench built for CNC machine shops, metal fabricators, and industrial parts wholesalers. Distinct from generic dark-sidebar SaaS dashboards.

## Typography
- Primary UI and body: `IBM Plex Sans` (400, 500, 600, 700)
- Part numbers, RFQ IDs, quantities, and currency: `IBM Plex Mono` (500, 600) with `font-variant-numeric: tabular-nums`
- No `Inter`, no display fonts in controls, fixed rem scale.

## Color System
- Rail surface: `#F3F2EE` (warm drafting stone)
- Rail hairline border: `#E4E2DA`
- Workspace canvas: `#FFFFFF`
- Subtle hover / inset surface: `#FAFAF8`
- Primary ink: `#14181F`
- Secondary ink: `#525A66`
- Muted ink: `#6B7280`
- Primary action (blueprint cobalt): `#1D4ED8` (hover `#1E40AF`, soft `#EFF6FF`)
- Ready / Won (emerald): `#047857` (surface `#ECFDF5`, border `#A7F3D0`)
- Clarification / 48h Due (amber): `#B45309` (surface `#FFFBEB`, border `#FDE68A`)

## Anti-Slop Rules
- No dark sidebar + white canvas default template.
- No hero-metric KPI card grids with colored top or side border strips.
- No numbered 1-2-3 tutorial card rows pushing the workbench below the fold.
- No nested cards inside cards. Separate regions with `1px` hairlines and subtle tint shifts.
- No unicode glyphs (`✓`, `✗`, `!`) or emoji as icons. Use uniform `1.75px`-stroke inline SVG icons.
- No raw internal enums (`MISSING_FINISH`, `FOLLOW_UP_DUE`). Use plain English labels (`Needs finish spec`, `Follow-up ready`).
- Zero em-dashes or en-dashes in UI copy.
- Zero horizontal scroll on laptop viewports (`1167px` and wider).
