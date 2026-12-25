# ORACLE Backend

[← Back to main README](../README.md)

Standalone Node.js HTTP proxy service for [Meteociel](https://www.meteociel.fr/observations-meteo/radarzoom.php) France precipitation radar data. It handles CORS isolation, strict parameter validation, in-memory LRU caching, live frame discovery, historical archive scraping (with deterministic UTC fallback), city coordinate retrieval, and PNG tile streaming.

## Prerequisites

- **Node.js** >= 20 (with `npm`)
- **GNU Make** (`make`)

## Installation

```bash
./install.sh
# or
make install
```

`install.sh` verifies `make`, `node`, and `npm`, then installs backend dependencies.

## Common Makefile Targets

| Target | Description |
| :--- | :--- |
| `make help` | Show available backend targets |
| `make install` | Verify tools and install dependencies |
| `make dev` | Start backend proxy in watch mode (`PORT=3001`) |
| `make build` | Compile TypeScript sources to `dist/` |
| `make typecheck` | Run TypeScript strict type checking |
| `make test` | Run unit tests (`node --test`) |
| `make check` | Run typecheck, unit tests, and production build |
| `make start` | Start compiled production server (`dist/server.js`) |
| `make clean` | Remove compiled `dist/` directory |

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3001` | TCP port the HTTP server binds to |
| `HOST` | `127.0.0.1` | Host interface to bind to |

## API Endpoints

- `GET /api/health`
  - Returns `{ status: "ok", service: "oracle-backend", uptimeSec, cache }` where `cache` includes `jsonEntries`, `tileEntries`, and `basemapTileEntries`.
- `GET /api/meteociel/items`
  - Live mode: `?mode=live&duree=2&snow=0&lame=0`
  - Archive mode: `?mode=archive&date=YYYY-MM-DD&hour=0..23&duree=1&snow=0&lame=0`
  - Returns `{ mode, source, fetchedAt, frames: RadarFrameDTO[] }`.
  - Note: Meteociel tile folders use unpadded UTC month/day (`YYYY/M/D`), while tile filenames use padded 12-digit UTC timestamps (`YYYYMMDDHHmm`).
- `GET /api/meteociel/cities`
  - Query params: `zoom`, `offsetx`, `offsety`, `width`, `height`, `limit`.
  - Proxies `getcities.php` with 24h LRU caching.
- `GET /api/meteociel/stations`
  - Query params: `zoom` (`0..3`), `offsetx`, `offsety`, `width`, `height`, `numEch` (`1..60`), `date` (Unix seconds), `mode` (`0`=since 06Z, `1`=3h, `2`=12h, `3`=24h).
  - Proxies Meteociel `getdata.php` ground rain-gauge measurements with 3-minute LRU caching.
- `GET /api/meteociel/tile`
  - Kinds: `radar`, `snow`, `lame`, `foudre`, `relief`.
  - Radar/snow/lame/foudre require `z` (0..4), `x`, `y`, `datePath`, `ts` (and `lame` id for `kind=lame`).
  - Relief overlay requires `z` (0..4), `x`, `y` (proxies Meteociel's topographic relief `100` mask).
  - Note: Meteociel radar tiles are addressed at level `z + 1` upstream, while relief tiles use level `z`.
- `GET /api/basemap/tile`
  - Query params: `provider` (`ign`, `ortho`, or `opentopo`), `z` (per-provider: `4..18` for `ign` and `ortho`, `4..17` for `opentopo`), `x`, `y`.
  - Proxies [IGN Géoplateforme Plan IGN v2](https://geoservices.ign.fr) (WMTS `PM`, PNG), [IGN Orthophotos HD](https://geoservices.ign.fr) (`ORTHOIMAGERY.ORTHOPHOTOS`, WMTS `PM`, JPEG), and [OpenTopoMap](https://opentopomap.org) (`a`/`b`/`c` subdomains) with a dedicated 24-hour LRU cache (4,000 entries).
