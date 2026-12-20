# ORACLE Frontend

Full-bleed translucent France precipitation radar interface built with **React 19**, **TypeScript**, **Vite**, and components from [Evangelion UI (`ff.bio/ui/evangelion`)](https://www.ff.bio/ui/evangelion).

## Prerequisites

- **Node.js** >= 20 (with `npm`)
- **GNU Make** (`make`)
- Running `backend/` proxy (default `http://127.0.0.1:3001`)

## Installation

```bash
./install.sh
# or
make install
```

## Common Makefile Targets

| Target | Description |
| :--- | :--- |
| `make help` | Show available frontend targets |
| `make install` | Verify tools and install dependencies |
| `make dev` | Start Vite dev server on `http://127.0.0.1:5173` |
| `make build` | Type-check and bundle production assets into `dist/` |
| `make typecheck` | Run strict TypeScript type checking |
| `make test` | Run unit tests (`node --test`) |
| `make start` | Preview production build on `http://127.0.0.1:4173` |
| `make clean` | Remove `dist/` |

Override the backend target via `BACKEND_URL`:

```bash
make dev BACKEND_URL=http://127.0.0.1:3001
```

## Key Modules

- `src/components/evangelion/` — Adapted real components from `ff.bio/ui/evangelion`:
  - `EvaShell` (Vite-compatible wrapper with `original`, `red`, `modern`, `mono` themes + CRT halation toggle)
  - `EvaStatusPlate` (live/archive status & France alert plate)
  - `EvaStatTile` (cursor probe & overview KPI tiles)
  - `EvaCountdownDigits` (beveled 7-segment countdown synchronized to fixed 5-minute clock slots: `:00`, `:05`, `:10`, ...)
  - `EvaLevelBars` (6-band precipitation intensity distribution)
  - `EvaAreaChart` (interactive SVG temporal coverage/heavy area chart)
  - `sfx.ts` (WebAudio micro sound effects, muted by default)
- `src/lib/meteociel.ts` — Exact Meteociel color scales, 12 French sector presets, quadratic `worldToLatLon` projection, pixel classification, and API client helpers.
- `src/lib/tileProcessor.ts` — NERV Dark tile transformer preserving exact precipitation colors and boosting **French department contours** (`RGB(127,127,127)` core & `RGB(191,191,191)` anti-aliased edge pixels) separately from the **outside-radar coverage mask** (`RGB(128,128,128)`), plus transparent roads/rivers/relief extraction and 6-band frame analytics.
- `src/i18n/` — Complete bilingual dictionary (`en` / `fr`) with browser detection and `localStorage` persistence.

## UI Design Rules

- Full-bleed radar map (`100vw × 100dvh`) with translucent floating glass panels (`backdrop-filter: blur(12px)`).
- Strict separation between icon-only controls (obvious actions with localized tooltips) and text-only labels/buttons.
- Zero superfluous Japanese characters in the rendered UI.
- Responsive collapsible left command drawer and right telemetry drawer.
- Instant hover-scrubbing across the bottom timeline bar (scrubber track and frame ticks) updates the displayed radar timestamp and map frame in real time.
