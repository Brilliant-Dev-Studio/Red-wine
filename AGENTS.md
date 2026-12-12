<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Orange POS project rules

### Brand

Orange POS. Primary Tangerine Zest `#F97316` (`brand-500`), hover Blood Orange `#EA580C` (`brand-600`). Both fail AA as small text on white, so orange text below 18px uses `brand-700` `#C2410C` (`text-brand-700` / `text-brand-text`). The mark is `<OrangeMark />` from `app/_components/logo.tsx`.

### Every screen works on mobile, tablet and desktop

All three are first-class. Shops run Orange POS on a phone at the counter, a tablet on a stand, and a laptop in the back office, so no device is an afterthought.

- **Build mobile-first.** Unprefixed Tailwind classes are the phone layout; add `sm:` / `md:` / `lg:` / `xl:` for larger screens.
- **Check these widths before calling UI work done:** phone 390px (and nothing breaks at 360px), tablet 768px and 1024px (portrait and landscape), desktop 1280px and 1440px.
- **Tablet is its own layout, not a stretched phone or a squeezed desktop.** Use the space at 768–1024px (two columns, side panels) instead of jumping straight from one column to the desktop layout.
- **Touch first.** Tap targets are at least 44×44px with room between them. Nothing important is reachable only by hover; hover effects are extras.
- **No sideways scrolling** at any width, and no text cut off. Myanmar text needs room: never shrink line-height below 1.5 for it, never use negative letter-spacing on it, and keep a phrase from breaking mid-word (`whitespace-nowrap` on short phrases).
- **Forms on phones:** inputs at least 16px font (stops iOS zoom), the right `type` / `inputMode` / `autoComplete`, and the main button full width.
- **Side panels and sidebars** collapse on phones (hidden panel, top bar or menu sheet) and come back from `md:` or `lg:` up.

### Sidebars open and close

Every sidebar (admin, shop dashboard, settings) can be opened and closed by the user:

- **Desktop (`lg:` and up):** a toggle collapses the sidebar to an icon rail (about 76px) and expands it back. Collapsed items keep their icon, show the label as a tooltip (`title`) and keep an `aria-label`. The choice is remembered on that device (localStorage).
- **Phone and tablet (below `lg:`):** the sidebar is hidden behind a menu button (44×44px) in a top bar and opens as a drawer over the page with a dimmed backdrop. It closes on the close button, the backdrop, `Escape`, and after choosing a link.
- The toggle has `aria-expanded` and `aria-controls`; the current page's link is highlighted and has `aria-current="page"`.
- The main content reflows to the space left (no overlap on desktop); opening/closing animates for ≤ 200ms and not at all under `prefers-reduced-motion`.

### Loading buttons show a spinner

Any button that starts async work (sign in, save, create, delete, pay) shows it is working:

- While pending: show the `<Spinner />` from `app/_components/ui/spinner.tsx` inside the button, set `disabled` and `aria-busy="true"`, and keep the label (or swap it for a short "…လုပ်နေပါတယ်" style label).
- The button keeps its width while loading — no layout jump.
- Never let a pending button be clicked twice.

### Fetching states use skeletons, not text or spinners

While data loads (a `<Suspense>` fallback, `loading.tsx`, or client fetching), show skeleton placeholders from `app/_components/ui/skeleton.tsx` shaped like the content that is coming: skeleton cards for card grids, skeleton rows for tables and lists, skeleton blocks for stats.

- No bare "Loading…" / "ဖွင့်နေပါတယ်…" text and no full-page spinner for data.
- Match the real layout's size and grid at every breakpoint so nothing jumps when data arrives.
- Skeletons pulse gently and stop under `prefers-reduced-motion`; mark the region `aria-busy="true"`.

### Charts (Recharts)

Charts use **Recharts** in client components; the page fetches and shapes the data on the server and passes plain arrays down. Colours live in `lib/chart-colors.ts` — never hard-code a chart colour elsewhere.

**Pick the form before the colour.**
- One number that matters → a stat tile, not a chart.
- Change over time → area or line for a continuous measure (money, totals); columns per day/week for small, sparse counts (a smoothed area over 0-0-1-0 data invents peaks). One measure per chart.
- Part of a whole (≤ 3 parts) → donut with the total in the middle.
- Comparing categories → bars (horizontal when labels are words, e.g. Myanmar text).
- Never a dual-axis chart, never 3D, never a pie with more than 3 slices.

**Colour by job.**
- *Identity* (categories): `CATEGORICAL` = orange `#ea580c`, blue `#257de0`, aqua `#00b894`, in that fixed order, never cycled. Validated for colour-blind safety on white (all-pairs CVD ΔE 13.3, normal ΔE 23.0). Brand `#f97316` is only 2.8:1 on white, so charts use the darker `#ea580c`. Max 3 series per chart; more → fold into "Other" or split the chart. Adding a colour means re-running the dataviz validator first.
- *Magnitude over time* (one series): `SERIES_SINGLE` (brand orange) with a soft ~10–18% area wash.
- *State* (active / demo / suspended, good / bad): the reserved `STATUS` colours, always with an icon **and** a label — never a series colour, never colour alone.
- A colour follows its entity: filtering must not repaint the survivors.

**Marks and chrome.**
- Lines 2px; bars ≤ 24px thick with 4px rounded ends and square at the baseline; dots ≥ 8px with a 2px white ring; 2px white gap between slices/segments.
- Grid: horizontal hairlines only (`CHART_INK.grid`), no dashed lines; axes recessive.
- All text (ticks, labels, legend, tooltip) uses `CHART_INK` text colours — text never wears the series colour.
- Label selectively: value at a bar's tip or a line's end, never a number on every point.

**Readable and accessible.**
- Every chart has a hover/tap tooltip (crosshair on area/line, per-mark on bars/slices).
- ≥ 2 series → a legend with the values; one series → no legend box (the title says what it is). Aqua is under 3:1 on white, so any chart using it must show its values as text.
- Every chart has a table view ("ဇယားနဲ့ ကြည့်မယ်") and an `aria-label` summarising the numbers.
- Empty data shows a calm empty state (grey ring / zero line), not a broken chart.
- Charts sit in white cards; the card grid is 1 column on phones, 2 on tablets, 3 on desktop, and chart heights are fixed per breakpoint so nothing jumps.
- While loading, the chart card shows a skeleton of the same size (see "Fetching states").

### 3D icons for warmth, line icons for controls

Dashboards and empty states use 3D icons so screens feel friendly, not like a spreadsheet.

- **Source:** Microsoft Fluent Emoji 3D (MIT) in `public/icons3d/`, rendered with `<Icon3D name="…" />` from `app/_components/ui/icon-3d.tsx`. Add a new icon by downloading its `3D/*_3d.png` from github.com/microsoft/fluentui-emoji into that folder and adding the name to `Icon3DName`. Keep `public/icons3d/LICENSE.txt`. No other icon packs, no AI-generated or copied brand icons.
- **Where:** card titles (≈30px), KPI tiles (≈32px in a tinted 48px square), list/alert rows (≈28px in a tinted 44px square), empty states (≈56px), hero cards (≈72px, may overlap the corner). Rankings: medals for places 1–3, a number badge from 4 on; the leader's row gets a soft highlight.
- **Not where:** buttons, inputs, the sidebar, tables' data cells and anything users click repeatedly — those keep the thin line icons (1.7–2px stroke, `currentColor`).
- **Meaning:** 3D icons are decorative (`alt=""`, `aria-hidden`); the text next to them always carries the meaning. Pick an icon that matches the content literally (money → money bag, demo → hourglass, suspended → lock). One 3D icon per card heading or row; a segmented tab bar may carry one small (≈22px) icon per tab, dimmed on inactive tabs.
- Keep them modest: no more than about one 3D icon per 200px of screen height in a list, and never larger than the number or title they sit beside.
