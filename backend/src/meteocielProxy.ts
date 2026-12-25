import type { IncomingMessage, ServerResponse } from "node:http";

const UPSTREAM_HEADERS = {
  "User-Agent": "Mozilla/5.0",
  Referer: "https://www.meteociel.fr/observations-meteo/radarzoom.php",
};

const BASEMAP_HEADERS = {
  "User-Agent": "ORACLE-France-Radar/2.0 (+https://github.com/maatthieu/oracle)",
};

const BASEMAP_PROVIDER_CONFIG: Record<string, { minZoom: number; maxZoom: number }> = {
  ign: { minZoom: 4, maxZoom: 18 },
  ortho: { minZoom: 4, maxZoom: 18 },
  opentopo: { minZoom: 4, maxZoom: 17 },
};

export const LAME_PREFIX_MAP: Record<string, string> = {
  "1": "",
  "2": "24h_",
  "3": "12h_",
  "4": "clim6z_",
  "5": "5m_",
  "6": "48h_",
  "7": "72h_",
};

const VALID_DUREES = new Set(["0.5", "1", "2", "3", "4"]);
const VALID_KINDS = new Set(["radar", "snow", "lame", "foudre", "relief"]);

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class LruCache<T> {
  private map = new Map<string, CacheEntry<T>>();

  constructor(private maxEntries: number) {}

  get size(): number {
    return this.map.size;
  }

  get(key: string): T | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expiresAt: Date.now() + ttlMs });
    if (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
    }
  }
}

export interface RadarFrameDTO {
  index: number;
  datePath: string; // unpadded UTC YYYY/M/D
  ts: string; // padded 12-digit UTC YYYYMMDDHHmm
  dateLongFr: string;
  timeLocalLong: string;
  timeLocalShort: string;
  timeUtcShort: string;
  label: string;
  unixTime: number;
}

const jsonCache = new LruCache<{ status: number; body: string }>(200);
const tileCache = new LruCache<{ contentType: string; buf: Buffer }>(1200);
const basemapTileCache = new LruCache<{ contentType: string; buf: Buffer }>(4000);

export function getCacheStats(): {
  jsonEntries: number;
  tileEntries: number;
  basemapTileEntries: number;
} {
  return {
    jsonEntries: jsonCache.size,
    tileEntries: tileCache.size,
    basemapTileEntries: basemapTileCache.size,
  };
}

function sendJson(res: ServerResponse, status: number, payload: unknown, maxAge = 60): void {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", `public, max-age=${maxAge}`);
  res.end(body);
}

export function unpadDatePath(d: Date): string {
  return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

export function formatTsUtc(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}`;
}

export function formatTimeUtc(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export function formatTimeUtcFromTs(ts: string): string {
  if (/^\d{12}$/.test(ts)) {
    return `${ts.slice(8, 10)}:${ts.slice(10, 12)}`;
  }
  return "--:--";
}

function getParisOffsetMinutes(utcDate: Date): number {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(utcDate);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = Number(part.value);
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  const parisAsUtc = Date.UTC(map.year, map.month - 1, map.day, hour, map.minute, map.second);
  return Math.round((parisAsUtc - utcDate.getTime()) / 60000);
}

export function buildArchiveFallbackFrames(
  dateStr: string,
  hourLocal: number,
  dureeHours: number,
): RadarFrameDTO[] {
  const [y, m, d] = dateStr.split("-").map(Number);
  const guessUtc = new Date(Date.UTC(y, m - 1, d, hourLocal, 0, 0));
  const offsetMin = getParisOffsetMinutes(guessUtc);
  const endUtcMs = Date.UTC(y, m - 1, d, hourLocal, 0, 0) - offsetMin * 60000;
  const stepMs = 5 * 60 * 1000;
  const count = Math.round(dureeHours * 12);
  const startUtcMs = endUtcMs - (count - 1) * stepMs;

  const dateFmt = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeFmt = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const frames: RadarFrameDTO[] = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(startUtcMs + i * stepMs);
    const localTime = timeFmt.format(dt);
    const rawLong = dateFmt.format(dt);
    const dateLongFr = rawLong.charAt(0).toUpperCase() + rawLong.slice(1);
    frames.push({
      index: i,
      datePath: unpadDatePath(dt),
      ts: formatTsUtc(dt),
      dateLongFr,
      timeLocalLong: `${localTime} local`,
      timeLocalShort: localTime,
      timeUtcShort: formatTimeUtc(dt),
      label: localTime,
      unixTime: Math.floor(dt.getTime() / 1000),
    });
  }
  return frames;
}

export function parseArchiveHtmlFrames(html: string): RadarFrameDTO[] {
  const extract = (varName: string): Map<number, string> => {
    const map = new Map<number, string>();
    const re = new RegExp(`${varName}\\[(\\d+)\\]\\s*=\\s*"([^"]*)"`, "g");
    let match: RegExpExecArray | null;
    while ((match = re.exec(html)) !== null) {
      map.set(Number(match[1]), match[2].trim());
    }
    return map;
  };

  const d1 = extract("radardate");
  const d2 = extract("radardate2");
  const d3 = extract("radardate3");
  const d4 = extract("radardate4");
  const d5 = extract("radardate5");

  const indices = Array.from(d2.keys()).sort((a, b) => a - b);
  const frames: RadarFrameDTO[] = [];

  for (const idx of indices) {
    const datePath = d1.get(idx);
    const ts = d2.get(idx);
    if (!datePath || !ts || !/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(datePath) || !/^\d{12}$/.test(ts)) {
      continue;
    }
    const yyyy = Number(ts.slice(0, 4));
    const mm = Number(ts.slice(4, 6));
    const dd = Number(ts.slice(6, 8));
    const hh = Number(ts.slice(8, 10));
    const mi = Number(ts.slice(10, 12));
    const unixTime = Math.floor(Date.UTC(yyyy, mm - 1, dd, hh, mi, 0) / 1000);
    const timeLocalShort = d5.get(idx) || formatTimeUtcFromTs(ts);

    frames.push({
      index: frames.length,
      datePath,
      ts,
      dateLongFr: d3.get(idx) || `${dd}/${mm}/${yyyy}`,
      timeLocalLong: d4.get(idx) || `${timeLocalShort} local`,
      timeLocalShort,
      timeUtcShort: formatTimeUtcFromTs(ts),
      label: timeLocalShort,
      unixTime,
    });
  }
  return frames;
}

export function buildUpstreamTileUrl(params: {
  kind: string;
  z: number;
  x: number;
  y: number;
  datePath?: string;
  ts?: string;
  lame?: string;
}): { url: string; ttlMs: number } | { error: string } {
  if (!VALID_KINDS.has(params.kind)) {
    return { error: "Invalid tile kind" };
  }
  const { z, x, y } = params;
  if (!Number.isInteger(z) || z < 0 || z > 4 || !Number.isInteger(x) || !Number.isInteger(y)) {
    return { error: "Invalid tile coordinates" };
  }
  const maxTile = (1 << z) - 1;
  if (x < 0 || x > maxTile || y < 0 || y > maxTile) {
    return { error: "Tile out of grid bounds" };
  }

  if (params.kind === "relief") {
    return {
      url: `https://modeles14.meteociel.fr/test/arometiles/roads/100_${z}_${x}_${y}.png`,
      ttlMs: 24 * 60 * 60 * 1000,
    };
  }

  const datePath = params.datePath || "";
  const ts = params.ts || "";
  if (!/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(datePath) || !/^\d{12}$/.test(ts)) {
    return { error: "Invalid tile timestamp" };
  }

  const zTile = z + 1;
  if (params.kind === "radar") {
    return {
      url: `https://modeles14.meteociel.fr/radar/tiles/${datePath}/${zTile}/${ts}-${x}-${y}.png`,
      ttlMs: 15 * 60 * 1000,
    };
  }
  if (params.kind === "snow") {
    return {
      url: `https://modeles14.meteociel.fr/radar/tiles/${datePath}/${zTile}/${ts}-${x}-${y}-s.png`,
      ttlMs: 15 * 60 * 1000,
    };
  }
  if (params.kind === "lame") {
    const lame = params.lame || "2";
    const prefix = LAME_PREFIX_MAP[lame];
    if (prefix === undefined) {
      return { error: "Invalid accumulation period" };
    }
    return {
      url: `https://modeles14.meteociel.fr/radar/tileslame/${datePath}/${zTile}/${prefix}${ts}-${x}-${y}.png`,
      ttlMs: 15 * 60 * 1000,
    };
  }
  return {
    url: `https://modeles14.meteociel.fr/radar/tilesfoudre/${datePath}/${zTile}/${ts}-${x}-${y}.png`,
    ttlMs: 15 * 60 * 1000,
  };
}

async function handleItems(url: URL, res: ServerResponse): Promise<void> {
  const mode = url.searchParams.get("mode") === "archive" ? "archive" : "live";
  const snow = url.searchParams.get("snow") === "1" ? "1" : "0";
  const lame = url.searchParams.get("lame") || "0";
  const rawDuree = url.searchParams.get("duree") || "1";
  const duree = VALID_DUREES.has(rawDuree) ? rawDuree : "1";

  if (mode === "live") {
    const cacheKey = `live:${snow}:${duree}`;
    const cached = jsonCache.get(cacheKey);
    if (cached) {
      res.statusCode = cached.status;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=30");
      res.end(cached.body);
      return;
    }

    const upstream = `https://modeles14.meteociel.fr/radar/tiles/getitems.php?snow=${snow}&duree=${duree}&curtime=0`;
    try {
      const response = await fetch(upstream, {
        headers: UPSTREAM_HEADERS,
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) {
        sendJson(res, 502, { error: `Meteociel getitems HTTP ${response.status}` }, 10);
        return;
      }
      const raw = (await response.json()) as unknown;
      if (!Array.isArray(raw) || raw.length === 0) {
        sendJson(res, 502, { error: "Empty response from Meteociel" }, 10);
        return;
      }

      const frames: RadarFrameDTO[] = [];
      for (let i = 0; i < raw.length; i++) {
        const entry = raw[i];
        if (!Array.isArray(entry) || entry.length < 5) continue;
        const datePath = String(entry[0] ?? "");
        const ts = String(entry[1] ?? "");
        if (!/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(datePath) || !/^\d{12}$/.test(ts)) continue;
        frames.push({
          index: frames.length,
          datePath,
          ts,
          dateLongFr: String(entry[2] ?? ""),
          timeLocalLong: String(entry[3] ?? ""),
          timeLocalShort: String(entry[4] ?? ""),
          timeUtcShort: formatTimeUtcFromTs(ts),
          label: String(entry[5] ?? entry[4] ?? ""),
          unixTime: Number(entry[6] ?? 0),
        });
      }

      const body = JSON.stringify({
        mode: "live",
        source: "getitems.php",
        fetchedAt: new Date().toISOString(),
        frames,
      });
      jsonCache.set(cacheKey, { status: 200, body }, 45 * 1000);
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=30");
      res.end(body);
    } catch (err) {
      sendJson(res, 502, { error: `Live feed error: ${(err as Error).message}` }, 5);
    }
    return;
  }

  // Archive mode
  const dateStr = url.searchParams.get("date") || "";
  const hourStr = url.searchParams.get("hour") || "12";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    sendJson(res, 400, { error: "Invalid date format (expected YYYY-MM-DD)" }, 5);
    return;
  }
  const [year, month, day] = dateStr.split("-").map(Number);
  const hour = Number(hourStr);
  if (
    year < 2020 ||
    year > 2030 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23
  ) {
    sendJson(res, 400, { error: "Archive parameters out of range" }, 5);
    return;
  }
  const safeLame = lame in LAME_PREFIX_MAP ? lame : "0";
  const cacheKey = `archive:${dateStr}:${hour}:${duree}:${snow}:${safeLame}`;
  const cached = jsonCache.get(cacheKey);
  if (cached) {
    res.statusCode = cached.status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=600");
    res.end(cached.body);
    return;
  }

  const upstream = `https://www.meteociel.fr/observations-meteo/radarzoom.php?archive=1&jour=${day}&mois=${month}&annee=${year}&heurea=${hour}&duree=${duree}&snow=${snow}&lame=${safeLame}`;
  let frames: RadarFrameDTO[] = [];
  let source = "radarzoom.php";
  try {
    const response = await fetch(upstream, {
      headers: UPSTREAM_HEADERS,
      signal: AbortSignal.timeout(15000),
    });
    if (response.ok) {
      const buf = await response.arrayBuffer();
      const html = new TextDecoder("iso-8859-1").decode(buf);
      frames = parseArchiveHtmlFrames(html);
    }
  } catch {
    // Fallback below
  }

  if (frames.length === 0) {
    frames = buildArchiveFallbackFrames(dateStr, hour, Number(duree));
    source = "utc-fallback";
  }

  const body = JSON.stringify({
    mode: "archive",
    source,
    fetchedAt: new Date().toISOString(),
    frames,
  });
  jsonCache.set(cacheKey, { status: 200, body }, 30 * 60 * 1000);
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=600");
  res.end(body);
}

async function handleCities(url: URL, res: ServerResponse): Promise<void> {
  const zRaw = Number(url.searchParams.get("zoom") ?? "0");
  const z = Number.isFinite(zRaw) ? Math.max(0, Math.min(3, Math.floor(zRaw))) : 0;
  const ox = Number(url.searchParams.get("offsetx") ?? "6144");
  const oy = Number(url.searchParams.get("offsety") ?? "6144");
  const w = Number(url.searchParams.get("width") ?? "1200");
  const h = Number(url.searchParams.get("height") ?? "800");
  const limit = Number(url.searchParams.get("limit") ?? "0");

  if (![ox, oy, w, h, limit].every(Number.isFinite)) {
    sendJson(res, 400, { error: "Invalid city query parameters" }, 5);
    return;
  }

  const rx = Math.round(ox / 128) * 128;
  const ry = Math.round(oy / 128) * 128;
  const rw = Math.max(512, Math.min(4096, Math.round(w / 128) * 128));
  const rh = Math.max(512, Math.min(4096, Math.round(h / 128) * 128));
  const safeLimit = Math.max(0, Math.min(3, Math.floor(limit)));
  const cacheKey = `cities:${z}:${rx}:${ry}:${rw}:${rh}:${safeLimit}`;

  const cached = jsonCache.get(cacheKey);
  if (cached) {
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.end(cached.body);
    return;
  }

  const upstream = `https://modeles7.meteociel.fr/modeles/arome/tiles/getcities.php?zoom=${z}&offsetx=${rx}&offsety=${ry}&width=${rw}&height=${rh}&limit=${safeLimit}&size=10`;
  try {
    const response = await fetch(upstream, {
      headers: UPSTREAM_HEADERS,
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      sendJson(res, 502, { error: `Meteociel getcities HTTP ${response.status}` }, 10);
      return;
    }
    const text = await response.text();
    jsonCache.set(cacheKey, { status: 200, body: text }, 24 * 60 * 60 * 1000);
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.end(text);
  } catch (err) {
    sendJson(res, 502, { error: `Cities fetch error: ${(err as Error).message}` }, 5);
  }
}

const VALID_STATION_MODES = new Set([0, 1, 2, 3]);

export function buildUpstreamStationsUrl(params: {
  zoom: number;
  offsetx: number;
  offsety: number;
  width: number;
  height: number;
  numEch: number;
  date: number;
  mode: number;
}): { url: string; cacheKey: string } | { error: string } {
  const { zoom, offsetx, offsety, width, height, numEch, date, mode } = params;
  if (!Number.isInteger(zoom) || zoom < 0 || zoom > 3) {
    return { error: "Invalid station zoom level" };
  }
  if (![offsetx, offsety, width, height].every(Number.isFinite)) {
    return { error: "Invalid station viewport parameters" };
  }
  if (!Number.isInteger(numEch) || numEch < 1 || numEch > 60) {
    return { error: "Invalid station frame count" };
  }
  if (!Number.isFinite(date) || date < 1577836800) {
    return { error: "Invalid station timestamp" };
  }
  if (!VALID_STATION_MODES.has(mode)) {
    return { error: "Invalid station accumulation mode" };
  }

  const rx = Math.round(offsetx / 128) * 128;
  const ry = Math.round(offsety / 128) * 128;
  const rw = Math.max(512, Math.min(4096, Math.round(width / 128) * 128));
  const rh = Math.max(512, Math.min(4096, Math.round(height / 128) * 128));
  const unixDate = Math.floor(date);

  const url = `https://modeles14.meteociel.fr/radar/tiles/getdata.php?zoom=${zoom}&offsetx=${rx}&offsety=${ry}&width=${rw}&height=${rh}&numEch=${numEch}&date=${unixDate}&mode=${mode}&archiveheure=0`;
  const cacheKey = `stations:${zoom}:${rx}:${ry}:${rw}:${rh}:${numEch}:${unixDate}:${mode}`;
  return { url, cacheKey };
}

async function handleStations(url: URL, res: ServerResponse): Promise<void> {
  const result = buildUpstreamStationsUrl({
    zoom: Number(url.searchParams.get("zoom") ?? "0"),
    offsetx: Number(url.searchParams.get("offsetx") ?? "6144"),
    offsety: Number(url.searchParams.get("offsety") ?? "6144"),
    width: Number(url.searchParams.get("width") ?? "1200"),
    height: Number(url.searchParams.get("height") ?? "800"),
    numEch: Number(url.searchParams.get("numEch") ?? "12"),
    date: Number(url.searchParams.get("date") ?? "0"),
    mode: Number(url.searchParams.get("mode") ?? "0"),
  });

  if ("error" in result) {
    sendJson(res, 400, { error: result.error }, 5);
    return;
  }

  const cached = jsonCache.get(result.cacheKey);
  if (cached) {
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=180");
    res.end(cached.body);
    return;
  }

  try {
    const response = await fetch(result.url, {
      headers: UPSTREAM_HEADERS,
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      sendJson(res, 502, { error: `Meteociel getdata HTTP ${response.status}` }, 10);
      return;
    }
    const text = await response.text();
    jsonCache.set(result.cacheKey, { status: 200, body: text }, 3 * 60 * 1000);
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=180");
    res.end(text);
  } catch (err) {
    sendJson(res, 502, { error: `Stations fetch error: ${(err as Error).message}` }, 5);
  }
}

async function handleTile(url: URL, res: ServerResponse): Promise<void> {
  const result = buildUpstreamTileUrl({
    kind: url.searchParams.get("kind") || "",
    z: Number(url.searchParams.get("z")),
    x: Number(url.searchParams.get("x")),
    y: Number(url.searchParams.get("y")),
    datePath: url.searchParams.get("datePath") || undefined,
    ts: url.searchParams.get("ts") || undefined,
    lame: url.searchParams.get("lame") || undefined,
  });

  if ("error" in result) {
    sendJson(res, 400, { error: result.error }, 5);
    return;
  }

  const cached = tileCache.get(result.url);
  if (cached) {
    res.statusCode = 200;
    res.setHeader("Content-Type", cached.contentType);
    res.setHeader("Cache-Control", `public, max-age=${Math.floor(result.ttlMs / 1000)}`);
    res.end(cached.buf);
    return;
  }

  try {
    const response = await fetch(result.url, {
      headers: UPSTREAM_HEADERS,
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      res.statusCode = response.status === 404 ? 404 : 502;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end(`Upstream HTTP ${response.status}`);
      return;
    }
    const arrBuf = await response.arrayBuffer();
    const buf = Buffer.from(arrBuf);
    const contentType = response.headers.get("content-type") || "image/png";
    tileCache.set(result.url, { contentType, buf }, result.ttlMs);
    res.statusCode = 200;
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", `public, max-age=${Math.floor(result.ttlMs / 1000)}`);
    res.end(buf);
  } catch (err) {
    res.statusCode = 502;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end(`Proxy error: ${(err as Error).message}`);
  }
}

export function buildBasemapTileUrl(params: {
  provider: string;
  z: number;
  x: number;
  y: number;
}): { url: string; ttlMs: number } | { error: string } {
  const cfg = BASEMAP_PROVIDER_CONFIG[params.provider];
  if (!cfg) {
    return { error: "Invalid basemap provider" };
  }
  const { z, x, y } = params;
  if (
    !Number.isInteger(z) ||
    z < cfg.minZoom ||
    z > cfg.maxZoom ||
    !Number.isInteger(x) ||
    !Number.isInteger(y)
  ) {
    return { error: "Invalid basemap tile coordinates" };
  }
  const maxTile = (1 << z) - 1;
  if (x < 0 || x > maxTile || y < 0 || y > maxTile) {
    return { error: "Basemap tile out of grid bounds" };
  }

  const ttlMs = 24 * 60 * 60 * 1000;
  if (params.provider === "opentopo") {
    const sub = ["a", "b", "c"][(x + y) % 3];
    return {
      url: `https://${sub}.tile.opentopomap.org/${z}/${x}/${y}.png`,
      ttlMs,
    };
  }
  if (params.provider === "ortho") {
    return {
      url: `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`,
      ttlMs,
    };
  }
  return {
    url: `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`,
    ttlMs,
  };
}

async function handleBasemapTile(url: URL, res: ServerResponse): Promise<void> {
  const result = buildBasemapTileUrl({
    provider: url.searchParams.get("provider") || "",
    z: Number(url.searchParams.get("z")),
    x: Number(url.searchParams.get("x")),
    y: Number(url.searchParams.get("y")),
  });

  if ("error" in result) {
    sendJson(res, 400, { error: result.error }, 5);
    return;
  }

  const cached = basemapTileCache.get(result.url);
  if (cached) {
    res.statusCode = 200;
    res.setHeader("Content-Type", cached.contentType);
    res.setHeader("Cache-Control", `public, max-age=${Math.floor(result.ttlMs / 1000)}`);
    res.end(cached.buf);
    return;
  }

  try {
    const response = await fetch(result.url, {
      headers: BASEMAP_HEADERS,
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      res.statusCode = response.status === 404 || response.status === 204 ? 404 : 502;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end(`Upstream HTTP ${response.status}`);
      return;
    }
    const arrBuf = await response.arrayBuffer();
    const buf = Buffer.from(arrBuf);
    const contentType = response.headers.get("content-type") || "image/png";
    basemapTileCache.set(result.url, { contentType, buf }, result.ttlMs);
    res.statusCode = 200;
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", `public, max-age=${Math.floor(result.ttlMs / 1000)}`);
    res.end(buf);
  } catch (err) {
    res.statusCode = 502;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end(`Basemap proxy error: ${(err as Error).message}`);
  }
}

export function handleApiRequest(req: IncomingMessage, res: ServerResponse): void {
  const rawUrl = req.url || "/";
  const url = new URL(rawUrl, "http://localhost");
  const pathname = url.pathname;

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (pathname === "/api/health") {
    sendJson(
      res,
      200,
      {
        status: "ok",
        service: "oracle-backend",
        uptimeSec: Math.floor(process.uptime()),
        cache: getCacheStats(),
      },
      0,
    );
    return;
  }

  if (pathname === "/api/meteociel/items") {
    void handleItems(url, res);
    return;
  }
  if (pathname === "/api/meteociel/cities") {
    void handleCities(url, res);
    return;
  }
  if (pathname === "/api/meteociel/stations") {
    void handleStations(url, res);
    return;
  }
  if (pathname === "/api/meteociel/tile") {
    void handleTile(url, res);
    return;
  }
  if (pathname === "/api/basemap/tile") {
    void handleBasemapTile(url, res);
    return;
  }

  sendJson(res, 404, { error: "Unknown API endpoint" }, 10);
}
