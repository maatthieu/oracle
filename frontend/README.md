# ORACLE Frontend

[← Back to main README](../README.md)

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
| `make check` | Run typecheck, unit tests, and production build |
| `make start` | Preview production build on `http://127.0.0.1:4173` |
| `make clean` | Remove `dist/` |

Override the backend target via `BACKEND_URL`:

```bash
make dev BACKEND_URL=http://127.0.0.1:3001
```

## Key Modules

- `public/favicon.svg` — Minimal NERV-inspired SVG radar favicon referenced by `index.html`.
- `src/components/evangelion/` — Adapted real components from `ff.bio/ui/evangelion`:
  - `EvaShell` (Vite-compatible wrapper with `original`, `red`, `modern`, `mono` themes + CRT halation toggle)
  - `EvaStatusPlate` (live/archive status & France alert plate)
  - `EvaStatTile` (cursor probe & overview KPI tiles)
  - `EvaCountdownDigits` (beveled 7-segment countdown synchronized to fixed 5-minute clock slots: `:00`, `:05`, `:10`, ...)
  - `EvaLevelBars` (6-band precipitation intensity distribution)
  - `EvaAreaChart` (interactive SVG temporal coverage/heavy area chart)
  - `sfx.ts` (WebAudio micro sound effects, muted by default)
- `src/lib/basemap.ts` — Basemap provider types (`ign` default, `opentopo`, `ortho`, `radar`), per-provider zoom limits (`z=18` for IGN Plan IGN v2 & Orthophotos HD, `z=17` for OpenTopoMap), HiDPI-aware zoom selection (`getBasemapZoomForView`), exact Newton-Raphson `latLonToWorld` inversion of Meteociel's quadratic projection, Web Mercator tile math, and seamless warping (`drawWarpedBasemapTile` using a single-quad affine fast path at `z >= 11` and subdivided triangle mesh below).
- `src/lib/meteociel.ts` — Exact Meteociel color scales, 12 French sector presets, deep camera zoom limit (`MAX_CAMERA_ZOOM = 11`), quadratic `worldToLatLon` projection, pixel classification, and API client helpers.
- `src/hooks/usePinnedPointHd.ts` — Fetches HD `z=4` tiles around a user-pinned point (with `z=0` fallback and concurrency throttling) to compute local intensity time series, window peak, and estimated accumulation (`mm`).
- `src/lib/tileProcessor.ts` — NERV Dark tile transformer preserving exact precipitation colors and boosting **French department contours** (`RGB(127,127,127)` core & `RGB(191,191,191)` anti-aliased edge pixels) separately from the **outside-radar coverage mask** (`RGB(128,128,128)`), feature-preserving cartographic basemap NERV dark filter (`buildNervBasemapTile` keeping water, vegetation, highways, and contour/label ink distinct), natural-contrast dark aerial/satellite grading (`buildNervOrthoTile`), semi-transparent radar overlay transformer (`buildRadarOverlayTile`), neighborhood border sampling (eliminates false dry readings on border pixels), viewport-clipped multi-tile analytics (`analyzeViewportTiles` & `analyzeOverviewTile`) with isolated 1px clutter filtering, and transparent topographic relief extraction (`buildNervReliefOverlay`).
- `src/i18n/` — Complete bilingual dictionary (`en` / `fr`) with browser detection and `localStorage` persistence.

## UI Design Rules

- Full-bleed radar map (`100vw × 100dvh`) with translucent floating glass panels (`backdrop-filter: blur(12px)`).
- Strict separation between icon-only controls (obvious actions with localized tooltips) and text-only labels/buttons.
- Zero superfluous Japanese characters in the rendered UI.
- Responsive collapsible left command drawer and right telemetry drawer.
- Instant hover-scrubbing across the bottom timeline bar (scrubber track and frame ticks) updates the displayed radar timestamp and map frame in real time.
