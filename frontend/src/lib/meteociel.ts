import type { TranslationDict } from "../i18n/translations";

export type EvaThemeMode = "original" | "red" | "modern" | "mono";
export type DataMode = "live" | "archive";
export type PrecipLayer = "radar" | "snow" | "lame";
export type LameType = "5" | "1" | "3" | "2" | "6" | "7" | "4";
export type DureeOption = "0.5" | "1" | "2" | "3" | "4";

export interface RadarFrame {
  index: number;
  datePath: string; // unpadded UTC YYYY/M/D
  ts: string; // padded UTC YYYYMMDDHHmm
  dateLongFr: string;
  timeLocalLong: string;
  timeLocalShort: string;
  timeUtcShort: string;
  label: string;
  unixTime: number;
}

export interface ItemsResponse {
  mode: DataMode;
  source: string;
  fetchedAt: string;
  frames: RadarFrame[];
}

export interface RadarCity {
  n: string;
  x: number; // in [0..768]
  y: number; // in [0..768]
  b?: number;
  i?: number;
}

export interface LegendBin {
  hex: string;
  r: number;
  g: number;
  b: number;
  value: number;
  dbz?: number;
  kind?: "rain" | "snow" | "lame";
}

export interface SectorPreset {
  id: string;
  label: string;
  shortKey?: "sectorFrance" | "sectorCorsica";
  short: string;
  x: number; // in [0..768]
  y: number; // in [0..768]
  zoom: number;
}

export type CategoryCode =
  | "outOfRange"
  | "dry"
  | "loading"
  | "trace"
  | "drizzle"
  | "light"
  | "moderate"
  | "heavy"
  | "strong"
  | "intense"
  | "extreme";

export type StationPeriodMode = 0 | 1 | 2 | 3; // 0=since 06Z, 1=3h, 2=12h, 3=24h
export type StationNetworkFilter = "official" | "all";

export interface StationMeta {
  n: string; // station name
  a: number; // altitude in meters
  t: number; // 1=primary official, 2=secondary official, 3=amateur StatIC
  x: number; // [0..768]
  y: number; // [0..768]
}

export interface StationPoint {
  id: string;
  name: string;
  altitudeM: number;
  type: number;
  x: number; // [0..768]
  y: number; // [0..768]
  valueMm: number;
}

export interface StationsResponse {
  data: Array<{ ech: number; data: Record<string, { v: string }> }>;
  meta: Record<string, StationMeta>;
}

export interface NearestStationInfo {
  station: StationPoint;
  distKm: number;
}

export interface PinnedPoint {
  worldX: number;
  worldY: number;
  lat: number;
  lon: number;
  nearestCity: string | null;
  nearestDistKm: number | null;
}

export interface ProbeReading {
  lat: number;
  lon: number;
  worldX: number;
  worldY: number;
  nearestCity: string | null;
  nearestDistKm: number | null;
  nearestStation: NearestStationInfo | null;
  insideCoverage: boolean;
  hasEcho: boolean;
  value: number | null;
  dbz: number | null;
  unit: string;
  categoryCode: CategoryCode;
  precipKind: "rain" | "snow" | "lame" | "none";
  colorHex: string | null;
  binIndex: number;
  sampledFromNeighbor?: boolean;
}

export interface IntensityBand {
  key: "drizzle" | "light" | "moderate" | "heavy" | "intense" | "extreme";
  ratio: number; // percentage of wet pixels (0..100)
  count: number;
}

export type AlertLevel = "NOMINAL" | "WATCH" | "WARNING" | "CRITICAL";

export interface ViewportWorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface ViewportGeoSummary {
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
  areaKm2: number;
}

export interface VisibleStationsSummary {
  totalCount: number;
  wetCount: number;
  maxStation: StationPoint | null;
  meanWetMm: number;
  topStations: StationPoint[];
}

export interface FrameTelemetry {
  ts: string;
  wetRatio: number; // 0..100 %
  heavyRatio: number; // 0..100 %
  meanWetValue: number;
  insidePixels: number;
  peakValue: number;
  peakDbz: number | null;
  peakColor: string | null;
  unit: string;
  alertLevel: AlertLevel;
  bands: IntensityBand[];
}

export const WORLD_SIZE = 12288; // 16 * 768
export const TILE_PX = 768;
export const MAX_ZOOM_LEVEL = 4;
export const MAX_CAMERA_ZOOM = 11;

export const LAME_OPTIONS: { id: LameType; short: string }[] = [
  { id: "5", short: "5M" },
  { id: "1", short: "3H" },
  { id: "3", short: "12H" },
  { id: "2", short: "24H" },
  { id: "6", short: "48H" },
  { id: "7", short: "72H" },
  { id: "4", short: "06Z" },
];

export const DUREE_OPTIONS: { value: DureeOption; label: string }[] = [
  { value: "0.5", label: "30m" },
  { value: "1", label: "1h" },
  { value: "2", label: "2h" },
  { value: "3", label: "3h" },
  { value: "4", label: "4h" },
];

export const SECTOR_PRESETS: SectorPreset[] = [
  { id: "france", label: "France", shortKey: "sectorFrance", short: "FRANCE", x: 392, y: 405, zoom: 0.16 },
  { id: "paris", label: "Paris / IDF", short: "PARIS", x: 394.58, y: 283.28, zoom: 2.2 },
  { id: "lille", label: "Lille / North", short: "LILLE", x: 415.17, y: 186.25, zoom: 2.2 },
  { id: "strasbourg", label: "Strasbourg / East", short: "STRASB.", x: 588.6, y: 281.13, zoom: 2.2 },
  { id: "brest", label: "Brest / Brittany", short: "BREST", x: 148.53, y: 304.08, zoom: 2.0 },
  { id: "nantes", label: "Nantes / West", short: "NANTES", x: 252.68, y: 373.72, zoom: 2.2 },
  { id: "lyon", label: "Lyon / Alps", short: "LYON", x: 497.06, y: 447.31, zoom: 2.2 },
  { id: "bordeaux", label: "Bordeaux / SW", short: "BORDX", x: 287.65, y: 505.97, zoom: 2.2 },
  { id: "toulouse", label: "Toulouse / Occitanie", short: "TOUL.", x: 369.35, y: 574.63, zoom: 2.2 },
  { id: "marseille", label: "Marseille / PACA", short: "MARS.", x: 530.41, y: 582.51, zoom: 2.2 },
  { id: "nice", label: "Nice / Riviera", short: "NICE", x: 604.95, y: 551.42, zoom: 2.4 },
  { id: "corsica", label: "Corsica / Ajaccio", shortKey: "sectorCorsica", short: "CORSICA", x: 679.02, y: 642.44, zoom: 2.4 },
];

function hexToBin(
  hex: string,
  value: number,
  dbz?: number,
  kind?: "rain" | "snow" | "lame",
): LegendBin {
  const clean = hex.replace("#", "");
  return {
    hex,
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
    value,
    dbz,
    kind,
  };
}

// Exact Meteociel Rain HD legend (31 entries: mm/h & dBZ)
export const KEY_COLORS_RAIN: LegendBin[] = [
  hexToBin("#05E6E7", 0.1, 8, "rain"),
  hexToBin("#03C5ED", 0.15, 10, "rain"),
  hexToBin("#01A3F3", 0.2, 12, "rain"),
  hexToBin("#0274F4", 0.3, 14, "rain"),
  hexToBin("#024BF4", 0.4, 16, "rain"),
  hexToBin("#0220F4", 0.5, 18, "rain"),
  hexToBin("#029F5B", 0.6, 20, "rain"),
  hexToBin("#01FD01", 0.9, 22, "rain"),
  hexToBin("#01E101", 1.2, 24, "rain"),
  hexToBin("#01C801", 1.5, 26, "rain"),
  hexToBin("#01A201", 2, 28, "rain"),
  hexToBin("#018801", 2.7, 30, "rain"),
  hexToBin("#006B00", 3.7, 32, "rain"),
  hexToBin("#7FBC01", 4.8, 34, "rain"),
  hexToBin("#FDF802", 6, 36, "rain"),
  hexToBin("#F1DA02", 9, 38, "rain"),
  hexToBin("#E5BC02", 12, 40, "rain"),
  hexToBin("#F2A801", 15, 42, "rain"),
  hexToBin("#FF9400", 21, 44, "rain"),
  hexToBin("#FE4A00", 27, 46, "rain"),
  hexToBin("#FD0000", 37, 48, "rain"),
  hexToBin("#E90000", 49, 50, "rain"),
  hexToBin("#D40000", 65, 52, "rain"),
  hexToBin("#C80000", 86, 54, "rain"),
  hexToBin("#BC0000", 120, 56, "rain"),
  hexToBin("#DA007F", 153, 58, "rain"),
  hexToBin("#F800FD", 210, 60, "rain"),
  hexToBin("#C82AE2", 273, 62, "rain"),
  hexToBin("#9854C6", 370, 64, "rain"),
  hexToBin("#CCAAE3", 486, 66, "rain"),
  hexToBin("#EEEEEE", 650, 68, "rain"),
];

// Exact Meteociel Accumulation legend (34 entries: mm)
export const KEY_COLORS_LAME: LegendBin[] = [
  hexToBin("#85FAFB", 0.2, undefined, "lame"),
  hexToBin("#05E6E7", 0.5, undefined, "lame"),
  hexToBin("#03C5ED", 0.7, undefined, "lame"),
  hexToBin("#01A3F3", 1, undefined, "lame"),
  hexToBin("#0274F4", 2, undefined, "lame"),
  hexToBin("#024BF4", 3, undefined, "lame"),
  hexToBin("#0220F4", 4, undefined, "lame"),
  hexToBin("#029F5B", 5, undefined, "lame"),
  hexToBin("#01FD01", 7, undefined, "lame"),
  hexToBin("#01E101", 10, undefined, "lame"),
  hexToBin("#01C801", 15, undefined, "lame"),
  hexToBin("#01A201", 20, undefined, "lame"),
  hexToBin("#018801", 25, undefined, "lame"),
  hexToBin("#006B00", 30, undefined, "lame"),
  hexToBin("#7FBC01", 35, undefined, "lame"),
  hexToBin("#FDF802", 40, undefined, "lame"),
  hexToBin("#F1DA02", 45, undefined, "lame"),
  hexToBin("#E5BC02", 50, undefined, "lame"),
  hexToBin("#F2A801", 60, undefined, "lame"),
  hexToBin("#FF9400", 70, undefined, "lame"),
  hexToBin("#FE4A00", 80, undefined, "lame"),
  hexToBin("#FD0000", 90, undefined, "lame"),
  hexToBin("#E90000", 100, undefined, "lame"),
  hexToBin("#D40000", 110, undefined, "lame"),
  hexToBin("#C80000", 120, undefined, "lame"),
  hexToBin("#BC0000", 150, undefined, "lame"),
  hexToBin("#DA007F", 200, undefined, "lame"),
  hexToBin("#F800FD", 250, undefined, "lame"),
  hexToBin("#C82AE2", 300, undefined, "lame"),
  hexToBin("#9854C6", 350, undefined, "lame"),
  hexToBin("#CCAAE3", 400, undefined, "lame"),
  hexToBin("#EEEEEE", 500, undefined, "lame"),
  hexToBin("#AAAAAA", 600, undefined, "lame"),
  hexToBin("#707070", 700, undefined, "lame"),
];

// Exact Meteociel Rain/Snow legend (6 Rain + 6 Snow entries: mm/h)
export const KEY_COLORS_SNOW_RAIN: LegendBin[] = [
  hexToBin("#00FF00", 0.1, undefined, "rain"),
  hexToBin("#00D000", 0.4, undefined, "rain"),
  hexToBin("#00A000", 1.2, undefined, "rain"),
  hexToBin("#007000", 3.7, undefined, "rain"),
  hexToBin("#005000", 12, undefined, "rain"),
  hexToBin("#003000", 37, undefined, "rain"),
];

export const KEY_COLORS_SNOW_SNOW: LegendBin[] = [
  hexToBin("#F0A0A0", 0.1, undefined, "snow"),
  hexToBin("#E05050", 0.4, undefined, "snow"),
  hexToBin("#D03030", 1.2, undefined, "snow"),
  hexToBin("#C01010", 3.7, undefined, "snow"),
  hexToBin("#A00000", 12, undefined, "snow"),
  hexToBin("#800000", 37, undefined, "snow"),
];

export function worldToLatLon(wx: number, wy: number): { lat: number; lon: number } {
  const u = (wx / 16 - 384) / 384;
  const v = (wy / 16 - 384) / 384;
  const lat = 47.024218 - 0.228759 * u - 6.974815 * v - 0.644174 * u * u + 0.144305 * u * v + 0.14775 * v * v;
  const lon = 1.958989 + 10.249136 * u - 0.344695 * v - 0.042225 * u * u - 1.705484 * u * v + 0.079334 * v * v;
  return { lat, lon };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Meteociel radar tiles use exact RGB(128,128,128) exclusively for the
 * outside-radar coverage mask. French department contours use RGB(127,127,127)
 * and RGB(191,191,191), so NEVER broaden this range past exact 128!
 */
export function isOutsideDomePixel(r: number, g: number, b: number): boolean {
  return r === 128 && g === 128 && b === 128;
}

export function isInsideDomePixel(r: number, g: number, b: number): boolean {
  return !isOutsideDomePixel(r, g, b);
}

export function isDryBackgroundPixel(r: number, g: number, b: number): boolean {
  return r >= 246 && g >= 246 && b >= 246;
}

export function classifyIntensityCode(value: number, layer: PrecipLayer): CategoryCode {
  if (layer === "lame") {
    if (value < 1) return "trace";
    if (value < 5) return "light";
    if (value < 20) return "moderate";
    if (value < 50) return "heavy";
    if (value < 100) return "strong";
    return "extreme";
  }
  if (value < 0.5) return "drizzle";
  if (value < 2) return "light";
  if (value < 6) return "moderate";
  if (value < 15) return "heavy";
  if (value < 40) return "strong";
  if (value < 100) return "intense";
  return "extreme";
}

export function formatCategoryLabel(probe: ProbeReading, t: TranslationDict): string {
  const map: Record<CategoryCode, string> = {
    outOfRange: t.probeOutOfRange,
    dry: t.probeDry,
    loading: t.probeLoading,
    trace: t.catTrace,
    drizzle: t.catDrizzle,
    light: t.catLight,
    moderate: t.catModerate,
    heavy: t.catHeavy,
    strong: t.catStrong,
    intense: t.catIntense,
    extreme: t.catExtreme,
  };
  const base = map[probe.categoryCode];
  if (probe.precipKind === "snow") return `${t.catSnowPrefix} ${base}`;
  if (probe.precipKind === "rain" && probe.hasEcho) return `${t.catRainPrefix} ${base}`;
  return base;
}

export function classifyRadarPixel(
  r: number,
  g: number,
  b: number,
  layer: PrecipLayer,
): {
  insideCoverage: boolean;
  hasEcho: boolean;
  value: number | null;
  dbz: number | null;
  unit: string;
  categoryCode: CategoryCode;
  precipKind: "rain" | "snow" | "lame" | "none";
  colorHex: string | null;
  binIndex: number;
} {
  const unit = layer === "lame" ? "mm" : "mm/h";

  if (isOutsideDomePixel(r, g, b)) {
    return {
      insideCoverage: false,
      hasEcho: false,
      value: null,
      dbz: null,
      unit,
      categoryCode: "outOfRange",
      precipKind: "none",
      colorHex: null,
      binIndex: -1,
    };
  }

  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const isHail =
    layer !== "snow" &&
    r >= 230 &&
    r <= 244 &&
    Math.abs(r - g) <= 4 &&
    Math.abs(g - b) <= 4;

  // Dry white background or neutral coastline/department borders
  if (isDryBackgroundPixel(r, g, b) || (!isHail && maxC - minC <= 12)) {
    return {
      insideCoverage: true,
      hasEcho: false,
      value: 0,
      dbz: null,
      unit,
      categoryCode: "dry",
      precipKind: "none",
      colorHex: null,
      binIndex: -1,
    };
  }

  if (layer === "snow") {
    const allSnow = [...KEY_COLORS_SNOW_RAIN, ...KEY_COLORS_SNOW_SNOW];
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < allSnow.length; i++) {
      const bin = allSnow[i];
      const d = Math.abs(bin.r - r) + Math.abs(bin.g - g) + Math.abs(bin.b - b);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx < 0 || bestDist > 120) {
      return {
        insideCoverage: true,
        hasEcho: false,
        value: 0,
        dbz: null,
        unit,
        categoryCode: "dry",
        precipKind: "none",
        colorHex: null,
        binIndex: -1,
      };
    }
    const bin = allSnow[bestIdx];
    return {
      insideCoverage: true,
      hasEcho: true,
      value: bin.value,
      dbz: null,
      unit,
      categoryCode: classifyIntensityCode(bin.value, layer),
      precipKind: bin.kind || "rain",
      colorHex: bin.hex,
      binIndex: bestIdx,
    };
  }

  const palette = layer === "lame" ? KEY_COLORS_LAME : KEY_COLORS_RAIN;
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const bin = palette[i];
    const d = Math.abs(bin.r - r) + Math.abs(bin.g - g) + Math.abs(bin.b - b);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  if (bestIdx < 0 || bestDist > 110) {
    return {
      insideCoverage: true,
      hasEcho: false,
      value: 0,
      dbz: null,
      unit,
      categoryCode: "dry",
      precipKind: "none",
      colorHex: null,
      binIndex: -1,
    };
  }
  const bin = palette[bestIdx];
  return {
    insideCoverage: true,
    hasEcho: true,
    value: bin.value,
    dbz: bin.dbz ?? null,
    unit,
    categoryCode: classifyIntensityCode(bin.value, layer),
    precipKind: layer === "lame" ? "lame" : "rain",
    colorHex: bin.hex,
    binIndex: bestIdx,
  };
}

export function buildTileUrl(params: {
  kind: "radar" | "snow" | "lame" | "foudre" | "relief";
  z: number;
  x: number;
  y: number;
  frame?: RadarFrame;
  lame?: LameType;
}): string {
  const sp = new URLSearchParams();
  sp.set("kind", params.kind);
  sp.set("z", String(params.z));
  sp.set("x", String(params.x));
  sp.set("y", String(params.y));
  if (params.kind !== "relief" && params.frame) {
    sp.set("datePath", params.frame.datePath);
    sp.set("ts", params.frame.ts);
    if (params.kind === "lame") {
      sp.set("lame", params.lame || "2");
    }
  }
  return `/api/meteociel/tile?${sp.toString()}`;
}

export async function fetchRadarItems(opts: {
  mode: DataMode;
  duree: DureeOption;
  layer: PrecipLayer;
  lame: LameType;
  archiveDate: string;
  archiveHour: number;
  signal?: AbortSignal;
}): Promise<ItemsResponse> {
  const sp = new URLSearchParams();
  sp.set("mode", opts.mode);
  sp.set("duree", opts.duree);
  sp.set("snow", opts.layer === "snow" ? "1" : "0");
  sp.set("lame", opts.layer === "lame" ? opts.lame : "0");
  if (opts.mode === "archive") {
    sp.set("date", opts.archiveDate);
    sp.set("hour", String(opts.archiveHour));
  }
  const res = await fetch(`/api/meteociel/items?${sp.toString()}`, { signal: opts.signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(err.error || `Failed to load radar frames (HTTP ${res.status})`);
  }
  return (await res.json()) as ItemsResponse;
}

export const STATION_PERIOD_OPTIONS: { mode: StationPeriodMode; short: string }[] = [
  { mode: 0, short: "06Z" },
  { mode: 1, short: "3H" },
  { mode: 2, short: "12H" },
  { mode: 3, short: "24H" },
];

export function frameTsToUnix(ts: string): number {
  if (!/^\d{12}$/.test(ts)) return 0;
  const y = Number(ts.slice(0, 4));
  const m = Number(ts.slice(4, 6));
  const d = Number(ts.slice(6, 8));
  const h = Number(ts.slice(8, 10));
  const mi = Number(ts.slice(10, 12));
  return Math.floor(Date.UTC(y, m - 1, d, h, mi, 0) / 1000);
}

export function getAccumulationColor(mm: number): string {
  for (let i = KEY_COLORS_LAME.length - 1; i >= 0; i--) {
    if (mm >= KEY_COLORS_LAME[i].value) return KEY_COLORS_LAME[i].hex;
  }
  return "#7b8494";
}

export async function fetchStations(params: {
  zoom: number;
  offsetx: number;
  offsety: number;
  width: number;
  height: number;
  numEch: number;
  dateUnix: number;
  mode: StationPeriodMode;
  signal?: AbortSignal;
}): Promise<StationsResponse | null> {
  if (!params.dateUnix || params.dateUnix < 1577836800) return null;
  const sp = new URLSearchParams({
    zoom: String(Math.max(0, Math.min(3, Math.floor(params.zoom)))),
    offsetx: String(Math.round(params.offsetx)),
    offsety: String(Math.round(params.offsety)),
    width: String(Math.round(params.width)),
    height: String(Math.round(params.height)),
    numEch: String(Math.max(1, Math.min(60, Math.floor(params.numEch)))),
    date: String(Math.floor(params.dateUnix)),
    mode: String(params.mode),
  });
  const res = await fetch(`/api/meteociel/stations?${sp.toString()}`, { signal: params.signal });
  if (!res.ok) return null;
  const data = (await res.json()) as unknown;
  if (!data || typeof data !== "object") return null;
  const typed = data as StationsResponse;
  if (!Array.isArray(typed.data) || !typed.meta || typeof typed.meta !== "object") return null;
  return typed;
}

export function extractStationsForFrame(
  res: StationsResponse | null,
  echIndex: number,
  network: StationNetworkFilter,
): StationPoint[] {
  if (!res || !res.meta) return [];
  const frameBucket = res.data.find((d) => d.ech === echIndex) || res.data[res.data.length - 1];
  if (!frameBucket || !frameBucket.data) return [];

  const points: StationPoint[] = [];
  for (const [id, entry] of Object.entries(frameBucket.data)) {
    const meta = res.meta[id];
    if (!meta) continue;
    if (network === "official" && meta.t > 2) continue;
    const val = parseFloat(entry.v);
    if (!Number.isFinite(val) || val < 0 || val > 250) continue; // drop corrupted spikes (e.g. >250mm glitch)
    points.push({
      id,
      name: meta.n,
      altitudeM: meta.a,
      type: meta.t,
      x: meta.x,
      y: meta.y,
      valueMm: val,
    });
  }
  return points;
}

export function findNearestStation(
  lat: number,
  lon: number,
  stations: StationPoint[],
): NearestStationInfo | null {
  let best: StationPoint | null = null;
  let bestDist = Infinity;
  for (const st of stations) {
    const stCoord = worldToLatLon(st.x * 16, st.y * 16);
    const dist = haversineKm(lat, lon, stCoord.lat, stCoord.lon);
    if (dist < bestDist) {
      bestDist = dist;
      best = st;
    }
  }
  return best ? { station: best, distKm: bestDist } : null;
}

export function computeViewportGeoSummary(bounds: ViewportWorldBounds): ViewportGeoSummary {
  const nw = worldToLatLon(bounds.minX, bounds.minY);
  const ne = worldToLatLon(bounds.maxX, bounds.minY);
  const sw = worldToLatLon(bounds.minX, bounds.maxY);
  const se = worldToLatLon(bounds.maxX, bounds.maxY);
  const latMin = Math.min(nw.lat, ne.lat, sw.lat, se.lat);
  const latMax = Math.max(nw.lat, ne.lat, sw.lat, se.lat);
  const lonMin = Math.min(nw.lon, ne.lon, sw.lon, se.lon);
  const lonMax = Math.max(nw.lon, ne.lon, sw.lon, se.lon);
  const midLat = (latMin + latMax) / 2;
  const midLon = (lonMin + lonMax) / 2;
  const widthKm = haversineKm(midLat, lonMin, midLat, lonMax);
  const heightKm = haversineKm(latMin, midLon, latMax, midLon);
  return {
    latMin,
    latMax,
    lonMin,
    lonMax,
    areaKm2: Math.max(0, widthKm * heightKm),
  };
}

export function filterStationsInBounds(
  stations: StationPoint[],
  bounds: ViewportWorldBounds,
): StationPoint[] {
  return stations.filter((st) => {
    const wx = st.x * 16;
    const wy = st.y * 16;
    return wx >= bounds.minX && wx <= bounds.maxX && wy >= bounds.minY && wy <= bounds.maxY;
  });
}

export function summarizeVisibleStations(stations: StationPoint[]): VisibleStationsSummary {
  if (stations.length === 0) {
    return {
      totalCount: 0,
      wetCount: 0,
      maxStation: null,
      meanWetMm: 0,
      topStations: [],
    };
  }
  const wet = stations.filter((s) => s.valueMm > 0);
  const sumWet = wet.reduce((acc, s) => acc + s.valueMm, 0);
  const sortedWet = [...wet].sort((a, b) => b.valueMm - a.valueMm);
  return {
    totalCount: stations.length,
    wetCount: wet.length,
    maxStation: sortedWet[0] || stations[0] || null,
    meanWetMm: wet.length > 0 ? sumWet / wet.length : 0,
    topStations: sortedWet.slice(0, 3),
  };
}

export async function fetchCities(params: {
  zoom: number;
  offsetx: number;
  offsety: number;
  width: number;
  height: number;
  limit?: number;
  signal?: AbortSignal;
}): Promise<RadarCity[]> {
  const sp = new URLSearchParams({
    zoom: String(Math.max(0, Math.min(3, Math.floor(params.zoom)))),
    offsetx: String(Math.round(params.offsetx)),
    offsety: String(Math.round(params.offsety)),
    width: String(Math.round(params.width)),
    height: String(Math.round(params.height)),
    limit: String(params.limit ?? 0),
  });
  const res = await fetch(`/api/meteociel/cities?${sp.toString()}`, { signal: params.signal });
  if (!res.ok) return [];
  const data = (await res.json()) as unknown;
  return Array.isArray(data) ? (data as RadarCity[]) : [];
}

export function getTodayParisDateStr(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function getCurrentParisHour(): number {
  const h = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Paris",
      hour: "2-digit",
      hour12: false,
    }).format(new Date()),
  );
  return h === 24 ? 0 : h;
}

export function shiftParisDateHour(hoursDelta: number): { date: string; hour: number } {
  const target = new Date(Date.now() + hoursDelta * 3600 * 1000);
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(target);
  const h = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Paris",
      hour: "2-digit",
      hour12: false,
    }).format(target),
  );
  return { date, hour: h === 24 ? 0 : h };
}

export const FIVE_MIN_MS = 5 * 60 * 1000;

/**
 * Returns the UTC epoch ms of the next fixed 5-minute wall-clock slot
 * (:00:00, :05:00, :10:00, ..., :55:00) strictly after `nowMs`.
 */
export function getNextFiveMinuteSlotMs(nowMs = Date.now()): number {
  return Math.floor(nowMs / FIVE_MIN_MS) * FIVE_MIN_MS + FIVE_MIN_MS;
}

/**
 * Returns milliseconds remaining until the next fixed 5-minute wall-clock slot.
 */
export function getMsUntilNextFiveMinuteSlot(nowMs = Date.now()): number {
  return getNextFiveMinuteSlotMs(nowMs) - nowMs;
}

/**
 * Splits a remaining millisecond count into single-digit minutes, 2-digit seconds,
 * and 2-digit centiseconds for EvaCountdownDigits.
 */
export function formatCountdownParts(remainingMs: number): {
  mins: string;
  secs: string;
  centis: string;
} {
  const clamped = Math.max(0, Math.min(FIVE_MIN_MS, remainingMs));
  const totalCentis = Math.floor(clamped / 10);
  const mins = Math.floor(totalCentis / 6000);
  const secs = Math.floor((totalCentis % 6000) / 100);
  const centis = totalCentis % 100;
  return {
    mins: String(mins),
    secs: String(secs).padStart(2, "0"),
    centis: String(centis).padStart(2, "0"),
  };
}
