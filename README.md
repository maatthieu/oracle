# ORACLE — France Precipitation Radar Console

Interactive web application for monitoring current and historical precipitation over France using live radar data from [Meteociel (`radarzoom.php`)](https://www.meteociel.fr/observations-meteo/radarzoom.php) and real UI components from [Evangelion UI (`ff.bio/ui/evangelion`)](https://www.ff.bio/ui/evangelion).

## Key Features

- **Full-Bleed Translucent HUD**: Edge-to-edge interactive radar map (`100vw × 100dvh`) with glassmorphism floating command and telemetry drawers, collapsible panels, and crisp high-contrast typography.
- **High-Contrast NERV Dark Rendering**: Converts Meteociel light radar tiles into a dark tactical view while preserving exact scientific precipitation colors and clearly distinguishing French department contours (`RGB(127)` / `RGB(191)`) from the outside-radar dome (`RGB(128)`).
- **Live & Historical Radar**: Clock-aligned 5-minute live precipitation updates (`:00:00`, `:05:00`, `:10:00`, ... with beveled 7-segment countdown) and archive playback back to 2020 with quick presets (`-3H`, `-6H`, `-12H`, `YEST.`, `-7D`).
- **Precipitation Modes**: High-definition Rain (`mm/h` & `dBZ`), Rain/Snow dual scale, and Accumulations (`5m`, `3h`, `12h`, `24h`, `48h`, `72h`, since `06Z`).
- **Real Evangelion UI Components**: Uses `EvaShell`, `EvaStatusPlate`, `EvaStatTile`, `EvaCountdownDigits`, `EvaLevelBars`, `EvaAreaChart`, and WebAudio `sfx.ts` (muted by default) across four themes (`ORIGINAL`, `RED`, `MODERN`, `MONO`) with toggleable CRT scanlines.
- **Strict Icon/Text Separation**: Simple obvious actions use icon-only controls with localized tooltips; all labels, modes, toggles, and headers use text only. Zero superfluous Japanese characters.
- **Bilingual UI (EN / FR)**: Instant language switcher persisted in `localStorage` while keeping the entire codebase and documentation in English.

## Architecture

```mermaid
flowchart LR
  Browser["Frontend (React 19 + Vite)\nport 5173"] -->|"/api/meteociel/*"| Backend["Backend (Node.js HTTP Proxy)\nport 3001"]
  Backend -->|"Live frames"| GetItems["modeles14.meteociel.fr\ngetitems.php"]
  Backend -->|"Archive frames"| RadarZoom["www.meteociel.fr\nradarzoom.php?archive=1"]
  Backend -->|"PNG tiles (z+1) & roads (z)"| Tiles["modeles14.meteociel.fr\nradar & arometiles"]
  Backend -->|"French cities"| Cities["modeles7.meteociel.fr\ngetcities.php"]
```

## Components

| Directory | Description | Docs |
| :--- | :--- | :--- |
| `backend/` | Standalone Node.js Meteociel proxy with LRU cache, validation, archive parser, and unit tests | [backend/README.md](backend/README.md) |
| `frontend/` | React 19 + Vite + TypeScript HUD powered by Evangelion UI components | [frontend/README.md](frontend/README.md) |

Every component (and the root directory) includes its own `install.sh`, `Makefile`, and `README.md`.

## Prerequisites

- **Node.js** >= 20 (with `npm`)
- **GNU Make** (`make`)

## Quick Start

```bash
# 1. Verify prerequisites and install all dependencies
./install.sh
# or: make install

# 2. Start backend (3001) and frontend (5173) together
make dev
```

Open `http://127.0.0.1:5173/`.

## Common Makefile Targets

Available consistently across root, `backend/`, and `frontend/`:

| Target | Description |
| :--- | :--- |
| `make help` | Show available targets |
| `make install` | Verify tools and install component dependencies |
| `make dev` | Start development server(s) |
| `make build` | Build production output |
| `make typecheck` | Run TypeScript type checks |
| `make test` | Run unit tests |
| `make start` | Run production build / preview server(s) |
| `make clean` | Remove build artifacts (`dist/`) |

## Keyboard Shortcuts

- `Space` — Play / pause timeline animation
- `Left Arrow` / `Right Arrow` — Step backward / forward one frame
- `End` — Jump to latest available frame
- `R` — Refresh radar feed immediately
- Mouse hover across bottom timeline bar — Scrub radar time & map frame instantly
- Mouse wheel / double-click — Zoom around cursor
- Click and drag — Pan across France

## Credits & Data Sources

- **Radar Observations**: [Meteociel](https://www.meteociel.fr/observations-meteo/radarzoom.php) (Météo-France radar data, 5-minute step).
- **UI Design System**: [Evangelion UI](https://www.ff.bio/ui/evangelion) (MIT-licensed component registry).
