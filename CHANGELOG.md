# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Deep map zoom (`0..11`) and high-definition basemap support: **IGN Plan IGN v2** as the default basemap (up to `z=18`), **IGN Orthophotos HD** (`ortho` / `SATELLITE`, WMTS `PM` JPEG up to `z=18`), **OpenTopoMap** (up to `z=17`), and classic **RADAR** mode. Backend `GET /api/basemap/tile` enforces per-provider zoom bounds with a 4,000-entry 24h LRU cache. Frontend adds HiDPI-aware basemap zoom selection (fixing the previous `dLon >= 0.05` `z=13` cap), high-quality canvas smoothing, seamless single-quad affine warping at `z >= 11`, full ancestor-pyramid tile fallbacks, viewport-clipped `z=4` radar/relief/lightning overlays, adaptive deep-zoom coordinate grids, feature-preserving NERV Dark cartographic styling, and non-inverted dark satellite grading.
- GitHub Actions CI workflow running Node.js 20 and 22 matrix checks (`bash -n`, `npm ci`, and `make check`).
- Dependabot configuration for weekly updates to `backend/` npm, `frontend/` npm, and GitHub Actions.
- Structured GitHub Issue forms (`bug_report.yml`, `feature_request.yml`, `config.yml`) and Pull Request template.
- Community and legal documentation: `LICENSE` (MIT), `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CONTRIBUTING.md`, and `CHANGELOG.md`.
- Repository hygiene files: `.editorconfig`, `.gitattributes`, and `.nvmrc`.
- Consistent `make check` target (`typecheck`, `test`, `build`) across root, `backend/`, and `frontend/` Makefiles.
- Ground rain-gauge stations endpoint (`GET /api/meteociel/stations` proxying `getdata.php`) with 3-minute LRU caching and unit tests.
- Viewport-only telemetry drawer with multi-tile viewport analytics, isolated 1px clutter filtering, and visible rain-gauge summary.
- Neighborhood border sampling to prevent false dry readings on department contour pixels.
- Click-to-pin HD (`z=4`) local point probing hook (`usePinnedPointHd`) with live temporal evolution curve.
- Custom SVG radar favicon (`frontend/public/favicon.svg`) and page meta description.
- Package metadata (`description`, `license`, `engines`, `repository`, `bugs`, `homepage`) in `backend/package.json` and `frontend/package.json`.

### Changed

- Expanded root `README.md` with badges, table of contents, updated architecture diagram, project structure tree, configuration reference, and community links.
- Added root navigation links and `make check` target documentation to `backend/README.md` and `frontend/README.md`.

### Removed

- Major roads and rivers overlay layers (UI toggles, EN/FR translations, tile extraction branches, and backend `kind=roads` 3-bit layer mask, replaced by dedicated `kind=relief` for topographic relief).

### Fixed

- Removed duplicate `v` prefix when reporting Node.js version errors in `backend/install.sh` and `frontend/install.sh`.

## [2.0.0] - 2026-12-20

### Added

- Standalone Node.js HTTP backend proxy (`backend/`) for Meteociel live frames, historical archive scraping (with UTC fallback), city coordinates, and PNG tiles with LRU caching and strict validation.
- React 19 + Vite + TypeScript frontend (`frontend/`) with full-bleed translucent HUD powered by Evangelion UI components (`EvaShell`, `EvaStatusPlate`, `EvaStatTile`, `EvaCountdownDigits`, `EvaLevelBars`, `EvaAreaChart`, and muted-by-default WebAudio SFX).
- NERV Dark tile rendering preserving exact scientific precipitation colors and separating French department contours (`RGB(127)` / `RGB(191)`) from outside-radar domes (`RGB(128)`).
- Live 5-minute clock-aligned countdown, historical archive playback back to 2020, and instant timeline hover scrubbing.
- Four selectable UI themes (`ORIGINAL`, `RED`, `MODERN`, `MONO`) with toggleable CRT scanlines.
- Full bilingual EN / FR user interface with browser language detection and `localStorage` persistence.
- Consistent `install.sh` and `Makefile` setup across root, `backend/`, and `frontend/`.
