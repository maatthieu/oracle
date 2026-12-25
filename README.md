# ORACLE — France Precipitation Radar Console

[![CI](https://github.com/maatthieu/oracle/actions/workflows/ci.yml/badge.svg)](https://github.com/maatthieu/oracle/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-ff7a18.svg)](LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/Node.js-%3E%3D20-339933.svg?logo=node.js&logoColor=white)](.nvmrc)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6.svg?logo=typescript&logoColor=white)](backend/tsconfig.json)
[![React 19](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react&logoColor=black)](frontend/package.json)
[![UI: EN / FR](https://img.shields.io/badge/UI-EN%20%2F%20FR-0f172a.svg)](frontend/src/i18n/translations.ts)

Interactive web application for monitoring current and historical precipitation over France using live radar data from [Meteociel (`radarzoom.php`)](https://www.meteociel.fr/observations-meteo/radarzoom.php) and real UI components from [Evangelion UI (`ff.bio/ui/evangelion`)](https://www.ff.bio/ui/evangelion).

## Table of Contents

- [Key Features](#key-features)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Common Makefile Targets](#common-makefile-targets)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Contributing](#contributing)
- [Security](#security)
- [Changelog](#changelog)
- [Credits & Data Sources](#credits--data-sources)
- [License](#license)

## Key Features

- **Full-Bleed Translucent HUD**: Edge-to-edge interactive radar map (`100vw × 100dvh`) with glassmorphism floating command and telemetry drawers, collapsible panels, and crisp high-contrast typography.
- **High-Definition Basemaps & Deep Zoom (Default)**: Camera zoom spans `0..11` over **IGN Géoplateforme Plan IGN v2** (default, up to `z=18`), **OpenTopoMap** (contour lines & hillshading, up to `z=17`), **IGN Orthophotos HD** (aerial/satellite imagery, up to `z=18`), and classic **RADAR** mode. Web Mercator tiles are selected with HiDPI/Retina awareness, smoothed with high-quality canvas resampling, warped onto Meteociel's conic radar grid (seamless single-quad affine path at `z >= 11`, subdivided mesh below), backed by full ancestor-pyramid fallbacks during zoom transitions, and styled for **NERV Dark** (feature-preserving cartographic shader + natural dark satellite grading) or **RAW** natural modes. Radar, relief, and lightning overlays (`z=4`) are viewport-clipped cleanly at deep zoom.
- **High-Contrast NERV Dark Rendering**: Converts Meteociel light radar tiles into a dark tactical view (or semi-transparent precipitation overlay over topographic basemaps) while preserving exact scientific precipitation colors and clearly distinguishing French department contours (`RGB(127)` / `RGB(191)`) from the outside-radar dome (`RGB(128)`).
- **Live & Historical Radar**: Clock-aligned 5-minute live precipitation updates (`:00:00`, `:05:00`, `:10:00`, ... with beveled 7-segment countdown) and archive playback back to 2020 with quick presets (`-3H`, `-6H`, `-12H`, `YEST.`, `-7D`).
- **High-Precision Rainfall Measurements**: Ground rain-gauge stations overlay (`getdata.php`: `06Z`/`3H`/`12H`/`24H`, `OFFICIAL`/`ALL`), neighborhood border sampling (prevents false dry readings on contour pixels), viewport-scoped multi-tile analysis with isolated 1px clutter filtering, and click-to-pin HD (`z=4`) local point probing with a live temporal curve.
- **Viewport-Only Telemetry Drawer**: The right panel displays exclusively metrics computed from the currently visible map extent and active layers (coverage, peak, mean wet, alert plate, 6-band distribution, temporal evolution chart, visible rain-gauge summary, pinned HD point, and cursor probe).
- **Precipitation Modes**: High-definition Rain (`mm/h` & `dBZ`), Rain/Snow dual scale, and Accumulations (`5m`, `3h`, `12h`, `24h`, `48h`, `72h`, since `06Z`).
- **Real Evangelion UI Components**: Uses `EvaShell`, `EvaStatusPlate`, `EvaStatTile`, `EvaCountdownDigits`, `EvaLevelBars`, `EvaAreaChart`, and WebAudio `sfx.ts` (muted by default) across four themes (`ORIGINAL`, `RED`, `MODERN`, `MONO`) with toggleable CRT scanlines.
- **Strict Icon/Text Separation**: Simple obvious actions use icon-only controls with localized tooltips; all labels, modes, toggles, and headers use text only. Zero superfluous Japanese characters.
- **Bilingual UI (EN / FR)**: Instant language switcher persisted in `localStorage` while keeping the entire codebase and documentation in English.

## Architecture

```mermaid
flowchart LR
  Browser["Frontend (React 19 + Vite)\nport 5173"] -->|"/api/meteociel/*"| Backend["Backend (Node.js HTTP Proxy)\nport 3001"]
  Browser -->|"/api/basemap/tile"| Backend
  Backend -->|"Live frames"| GetItems["modeles14.meteociel.fr\ngetitems.php"]
  Backend -->|"Archive frames"| RadarZoom["www.meteociel.fr\nradarzoom.php?archive=1"]
  Backend -->|"PNG tiles (z+1) & relief (z)"| Tiles["modeles14.meteociel.fr\nradar & arometiles"]
  Backend -->|"Ground rain gauges"| Stations["modeles14.meteociel.fr\ngetdata.php"]
  Backend -->|"French cities"| Cities["modeles7.meteociel.fr\ngetcities.php"]
  Backend -->|"Basemap tiles (24h LRU)"| Topo["IGN Plan IGN v2 / Orthophotos HD\n& OpenTopoMap (WMTS PM / XYZ)"]
```

## Project Structure

```text
oracle/
├── .github/
│   ├── ISSUE_TEMPLATE/      # Structured bug report & feature request forms
│   ├── workflows/ci.yml     # GitHub Actions CI matrix (Node.js 20 & 22)
│   ├── dependabot.yml       # Weekly npm & GitHub Actions dependency updates
│   └── PULL_REQUEST_TEMPLATE.md
├── backend/                 # Standalone Node.js HTTP proxy for Meteociel
│   ├── src/                 # Server, proxy, validation, LRU cache, unit tests
│   ├── Makefile
│   ├── install.sh
│   └── README.md
├── frontend/                # React 19 + Vite + TypeScript HUD
│   ├── public/favicon.svg   # Custom SVG radar favicon
│   ├── src/                 # Components, Evangelion UI, hooks, i18n, tile processor
│   ├── Makefile
│   ├── install.sh
│   └── README.md
├── .editorconfig
├── .gitattributes
├── .nvmrc
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── Makefile
├── SECURITY.md
├── install.sh
└── README.md
```

| Directory | Description | Docs |
| :--- | :--- | :--- |
| `backend/` | Standalone Node.js Meteociel proxy with LRU cache, validation, archive parser, and unit tests | [backend/README.md](backend/README.md) |
| `frontend/` | React 19 + Vite + TypeScript HUD powered by Evangelion UI components | [frontend/README.md](frontend/README.md) |

Every component (and the root directory) includes its own `install.sh`, `Makefile`, and `README.md`.

## Prerequisites

- **Node.js** >= 20 (with `npm`; see [`.nvmrc`](.nvmrc))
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

## Configuration

| Variable | Component | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | `backend/` | `3001` | TCP port the backend HTTP server binds to |
| `HOST` | `backend/` | `127.0.0.1` | Host interface the backend server binds to |
| `BACKEND_URL` | `frontend/` | `http://127.0.0.1:3001` | Backend proxy URL used by Vite dev/preview servers |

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
| `make check` | Run typecheck, unit tests, and production build |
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

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request. Run `make check` locally to verify type checking, unit tests, and production builds.

## Security

Please report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for a history of notable changes.

## Credits & Data Sources

- **Radar Observations**: [Meteociel](https://www.meteociel.fr/observations-meteo/radarzoom.php) (Météo-France radar data, 5-minute step).
- **Basemaps & Imagery**: [IGN Géoplateforme](https://geoservices.ign.fr) (`Plan IGN v2` & `Orthophotos HD`, WMTS `PM`) and [OpenTopoMap](https://opentopomap.org) (CC-BY-SA, © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, SRTM).
- **UI Design System**: [Evangelion UI](https://www.ff.bio/ui/evangelion) (MIT-licensed component registry).

## License

This project is licensed under the [MIT License](LICENSE).
