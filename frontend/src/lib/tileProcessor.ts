import {
  WORLD_SIZE,
  classifyRadarPixel,
  isDryBackgroundPixel,
  isOutsideDomePixel,
  type AlertLevel,
  type EvaThemeMode,
  type FrameTelemetry,
  type IntensityBand,
  type PrecipLayer,
  type ViewportWorldBounds,
} from "./meteociel";

interface ThemeRgbPalette {
  voidRgb: [number, number, number];
  outsideRgb: [number, number, number];
  deptRgb: [number, number, number];
  coastRgb: [number, number, number];
  roadRgb: [number, number, number];
  topoLandRgb: [number, number, number];
  topoWaterRgb: [number, number, number];
  topoInkRgb: [number, number, number];
  isMono: boolean;
}

export const THEME_PALETTES: Record<EvaThemeMode, ThemeRgbPalette> = {
  original: {
    voidRgb: [6, 4, 5],
    outsideRgb: [20, 14, 16],
    deptRgb: [255, 168, 72], // High-contrast warm amber for French department contours
    coastRgb: [255, 195, 112], // Bright amber-gold for coastlines & borders
    roadRgb: [240, 135, 36],
    topoLandRgb: [13, 10, 11],
    topoWaterRgb: [8, 18, 30],
    topoInkRgb: [195, 134, 68],
    isMono: false,
  },
  red: {
    voidRgb: [6, 2, 3],
    outsideRgb: [20, 7, 8],
    deptRgb: [255, 88, 74],
    coastRgb: [255, 118, 102],
    roadRgb: [255, 80, 56],
    topoLandRgb: [14, 6, 7],
    topoWaterRgb: [14, 10, 20],
    topoInkRgb: [198, 86, 74],
    isMono: false,
  },
  modern: {
    voidRgb: [10, 10, 13],
    outsideRgb: [19, 19, 24],
    deptRgb: [215, 186, 118],
    coastRgb: [238, 214, 152],
    roadRgb: [213, 180, 101],
    topoLandRgb: [16, 16, 20],
    topoWaterRgb: [12, 18, 30],
    topoInkRgb: [178, 162, 118],
    isMono: false,
  },
  mono: {
    voidRgb: [9, 9, 10],
    outsideRgb: [19, 19, 21],
    deptRgb: [210, 210, 215],
    coastRgb: [240, 240, 245],
    roadRgb: [175, 175, 180],
    topoLandRgb: [14, 14, 16],
    topoWaterRgb: [8, 8, 11],
    topoInkRgb: [182, 182, 188],
    isMono: true,
  },
};

export interface RawTileBuffer {
  canvas: HTMLCanvasElement;
  imageData: ImageData;
  width: number;
  height: number;
}

export function extractRawTileBuffer(img: HTMLImageElement): RawTileBuffer {
  const w = img.naturalWidth || img.width || 768;
  const h = img.naturalHeight || img.height || 768;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context");
  }
  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  return { canvas, imageData, width: w, height: h };
}

/**
 * Pure pixel transform function for NERV dark rendering (unit-testable).
 * Distinguishes exact RGB(128,128,128) outside-radar dome from French
 * department contours RGB(127,127,127) and RGB(191,191,191), and coastlines
 * RGB(0/31/63/95), preserving exact scientific precipitation colors.
 */
export function transformPixelForNervDark(
  r: number,
  g: number,
  b: number,
  a: number,
  theme: EvaThemeMode,
  layer: PrecipLayer,
): [number, number, number, number] {
  if (a < 10) return [0, 0, 0, 0];

  const pal = THEME_PALETTES[theme];
  const [vr, vg, vb] = pal.voidRgb;
  const [or, og, ob] = pal.outsideRgb;
  const [dr, dg, db] = pal.deptRgb;
  const [cr, cg, cb] = pal.coastRgb;

  // 1. Inside-coverage dry background (#FFFFFF)
  if (isDryBackgroundPixel(r, g, b)) {
    return [vr, vg, vb, 255];
  }

  // 2. Outside-radar dome mask: EXACT RGB(128,128,128) only!
  if (isOutsideDomePixel(r, g, b)) {
    return [or, og, ob, 255];
  }

  const diffRG = Math.abs(r - g);
  const diffGB = Math.abs(g - b);
  const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
  const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
  const chroma = maxC - minC;

  // 3. Extreme hail bin (#EEEEEE) or colored precipitation pixels
  const isHail = layer !== "snow" && r >= 230 && r <= 244 && diffRG <= 4 && diffGB <= 4;
  if (chroma > 10 || isHail) {
    if (pal.isMono) {
      const lum = Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b + 34));
      return [lum, lum, lum, 255];
    }
    return [r, g, b, 255];
  }

  // 4. Neutral coastlines and international borders (0, 31, 63, 95)
  if (r < 120) {
    if (r <= 32) {
      return [
        Math.round(vr + (cr - vr) * 0.98),
        Math.round(vg + (cg - vg) * 0.98),
        Math.round(vb + (cb - vb) * 0.98),
        255,
      ];
    }
    if (r <= 75) {
      return [
        Math.round(vr + (cr - vr) * 0.86),
        Math.round(vg + (cg - vg) * 0.86),
        Math.round(vb + (cb - vb) * 0.86),
        255,
      ];
    }
    return [
      Math.round(vr + (dr - vr) * 0.62),
      Math.round(vg + (dg - vg) * 0.62),
      Math.round(vb + (db - vb) * 0.62),
      255,
    ];
  }

  // 5. French department contours: core RGB(127) and anti-aliased RGB(191)
  if (r <= 140) {
    // Core department contour pixel (127, 127, 127)
    return [
      Math.round(vr + (dr - vr) * 0.82),
      Math.round(vg + (dg - vg) * 0.82),
      Math.round(vb + (db - vb) * 0.82),
      255,
    ];
  }
  if (r <= 228) {
    // Anti-aliased department contour pixel (191, 191, 191)
    return [
      Math.round(vr + (dr - vr) * 0.58),
      Math.round(vg + (dg - vg) * 0.58),
      Math.round(vb + (db - vb) * 0.58),
      255,
    ];
  }

  // Soft fringe near white
  return [
    Math.round(vr + (dr - vr) * 0.28),
    Math.round(vg + (dg - vg) * 0.28),
    Math.round(vb + (db - vb) * 0.28),
    255,
  ];
}

export function buildNervDarkTile(
  raw: RawTileBuffer,
  theme: EvaThemeMode,
  layer: PrecipLayer,
): HTMLCanvasElement {
  const outCanvas = document.createElement("canvas");
  outCanvas.width = raw.width;
  outCanvas.height = raw.height;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) return raw.canvas;

  const src = raw.imageData.data;
  const outImg = ctx.createImageData(raw.width, raw.height);
  const dst = outImg.data;

  for (let i = 0; i < src.length; i += 4) {
    const [nr, ng, nb, na] = transformPixelForNervDark(
      src[i],
      src[i + 1],
      src[i + 2],
      src[i + 3],
      theme,
      layer,
    );
    dst[i] = nr;
    dst[i + 1] = ng;
    dst[i + 2] = nb;
    dst[i + 3] = na;
  }

  ctx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Transforms a topographic basemap pixel into a dark NERV-themed rendering,
 * keeping water, forests, highways, contour lines, and label ink clearly
 * distinct while keeping precipitation radar echoes dominant.
 */
export function transformBasemapPixelForNervDark(
  r: number,
  g: number,
  b: number,
  a: number,
  theme: EvaThemeMode,
): [number, number, number, number] {
  if (a < 10) return [0, 0, 0, 0];

  const pal = THEME_PALETTES[theme];
  const [lr, lg, lb] = pal.topoLandRgb;
  const [wr, wg, wb] = pal.topoWaterRgb;
  const [ir, ig, ib] = pal.topoInkRgb;

  const isWater = b - r > 14 && b > 130 && b >= g - 12;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  if (isWater) {
    const shade = 0.78 + (1 - lum) * 0.7;
    return [
      Math.max(0, Math.min(255, Math.round(wr * shade))),
      Math.max(0, Math.min(255, Math.round(wg * shade))),
      Math.max(0, Math.min(255, Math.round(wb * shade))),
      255,
    ];
  }

  // Warm highways and major road corridors
  if (r - b > 35 && r > 145 && lum < 0.92) {
    const roadStrength = Math.max(0.45, Math.min(1, 0.52 + (1 - lum) * 0.55));
    const [hr, hg, hb] = pal.isMono ? [ir, ir, ir] : pal.roadRgb;
    return [
      Math.round(lr + (hr - lr) * roadStrength),
      Math.round(lg + (hg - lg) * roadStrength),
      Math.round(lb + (hb - lb) * roadStrength),
      255,
    ];
  }

  // Forests and vegetation areas
  if (g - r > 8 && g - b > 8 && g > 110) {
    const vegShade = 0.65 + (1 - lum) * 0.8;
    if (pal.isMono) {
      const m = Math.round(lr + (ir - lr) * 0.18 * vegShade);
      return [m, m, m, 255];
    }
    const [fr, fg, fb] =
      theme === "red"
        ? [28, 12, 11]
        : theme === "modern"
          ? [22, 29, 25]
          : [16, 26, 17];
    return [
      Math.max(0, Math.min(255, Math.round(fr * vegShade))),
      Math.max(0, Math.min(255, Math.round(fg * vegShade))),
      Math.max(0, Math.min(255, Math.round(fb * vegShade))),
      255,
    ];
  }

  const inv = 1 - lum;
  const t = Math.pow(Math.max(0, Math.min(1, (inv - 0.03) / 0.86)), 0.88);

  return [
    Math.round(lr + (ir - lr) * t),
    Math.round(lg + (ig - lg) * t),
    Math.round(lb + (ib - lb) * t),
    255,
  ];
}

export function buildNervBasemapTile(
  raw: RawTileBuffer,
  theme: EvaThemeMode,
): HTMLCanvasElement {
  const outCanvas = document.createElement("canvas");
  outCanvas.width = raw.width;
  outCanvas.height = raw.height;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) return raw.canvas;

  const src = raw.imageData.data;
  const outImg = ctx.createImageData(raw.width, raw.height);
  const dst = outImg.data;

  for (let i = 0; i < src.length; i += 4) {
    const [nr, ng, nb, na] = transformBasemapPixelForNervDark(
      src[i],
      src[i + 1],
      src[i + 2],
      src[i + 3],
      theme,
    );
    dst[i] = nr;
    dst[i + 1] = ng;
    dst[i + 2] = nb;
    dst[i + 3] = na;
  }

  ctx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Grades aerial/satellite orthophotography into a dark tactical NERV view
 * without inverting luminance, keeping terrain, coastlines, and buildings
 * legible underneath precipitation radar echoes.
 */
export function transformOrthoPixelForNervDark(
  r: number,
  g: number,
  b: number,
  a: number,
  theme: EvaThemeMode,
): [number, number, number, number] {
  if (a < 10) return [0, 0, 0, 0];

  const pal = THEME_PALETTES[theme];
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const graded = Math.pow(Math.max(0, Math.min(1, lum)), 1.12) * 0.48;

  if (pal.isMono) {
    const v = Math.round(graded * 255);
    return [v, v, v, 255];
  }

  const satMix = 0.42;
  const [tr, tg, tb] = pal.topoInkRgb;
  const tintWeight = 0.14;

  const dr = (r / 255) * satMix + lum * (1 - satMix);
  const dg = (g / 255) * satMix + lum * (1 - satMix);
  const db = (b / 255) * satMix + lum * (1 - satMix);

  const scale = lum > 1e-4 ? graded / lum : 0;
  const br = dr * scale;
  const bg = dg * scale;
  const bb = db * scale;

  return [
    Math.max(0, Math.min(255, Math.round((br * (1 - tintWeight) + (tr / 255) * graded * tintWeight) * 255))),
    Math.max(0, Math.min(255, Math.round((bg * (1 - tintWeight) + (tg / 255) * graded * tintWeight) * 255))),
    Math.max(0, Math.min(255, Math.round((bb * (1 - tintWeight) + (tb / 255) * graded * tintWeight) * 255))),
    255,
  ];
}

export function buildNervOrthoTile(
  raw: RawTileBuffer,
  theme: EvaThemeMode,
): HTMLCanvasElement {
  const outCanvas = document.createElement("canvas");
  outCanvas.width = raw.width;
  outCanvas.height = raw.height;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) return raw.canvas;

  const src = raw.imageData.data;
  const outImg = ctx.createImageData(raw.width, raw.height);
  const dst = outImg.data;

  for (let i = 0; i < src.length; i += 4) {
    const [nr, ng, nb, na] = transformOrthoPixelForNervDark(
      src[i],
      src[i + 1],
      src[i + 2],
      src[i + 3],
      theme,
    );
    dst[i] = nr;
    dst[i + 1] = ng;
    dst[i + 2] = nb;
    dst[i + 3] = na;
  }

  ctx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Transforms a radar tile pixel into a semi-transparent overlay so the
 * topographic basemap remains clearly visible underneath.
 */
export function transformPixelForRadarOverlay(
  r: number,
  g: number,
  b: number,
  a: number,
  theme: EvaThemeMode,
  layer: PrecipLayer,
  nervDark: boolean,
): [number, number, number, number] {
  if (a < 10 || isDryBackgroundPixel(r, g, b)) {
    return [0, 0, 0, 0];
  }

  const pal = THEME_PALETTES[theme];
  const [or, og, ob] = pal.outsideRgb;
  const [dr, dg, db] = pal.deptRgb;
  const [cr, cg, cb] = pal.coastRgb;

  if (isOutsideDomePixel(r, g, b)) {
    return nervDark ? [or, og, ob, 118] : [56, 62, 70, 76];
  }

  const diffRG = Math.abs(r - g);
  const diffGB = Math.abs(g - b);
  const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
  const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
  const chroma = maxC - minC;

  const isHail = layer !== "snow" && r >= 230 && r <= 244 && diffRG <= 4 && diffGB <= 4;
  if (chroma > 10 || isHail) {
    if (pal.isMono) {
      const lum = Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b + 34));
      return [lum, lum, lum, 212];
    }
    return [r, g, b, 212];
  }

  // Neutral coastlines and international borders (0, 31, 63, 95)
  if (r < 120) {
    if (nervDark) {
      return [cr, cg, cb, r <= 65 ? 148 : 104];
    }
    return [24, 30, 38, r <= 65 ? 128 : 86];
  }

  // French department contours (core RGB(127) and anti-aliased RGB(191))
  if (r <= 228) {
    if (nervDark) {
      return [dr, dg, db, r <= 140 ? 112 : 64];
    }
    return [42, 48, 56, r <= 140 ? 100 : 56];
  }

  // Soft fringe near white: stay transparent to avoid halo artifacts over topo
  return [0, 0, 0, 0];
}

export function buildRadarOverlayTile(
  raw: RawTileBuffer,
  theme: EvaThemeMode,
  layer: PrecipLayer,
  nervDark: boolean,
): HTMLCanvasElement {
  const outCanvas = document.createElement("canvas");
  outCanvas.width = raw.width;
  outCanvas.height = raw.height;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) return raw.canvas;

  const src = raw.imageData.data;
  const outImg = ctx.createImageData(raw.width, raw.height);
  const dst = outImg.data;

  for (let i = 0; i < src.length; i += 4) {
    const [nr, ng, nb, na] = transformPixelForRadarOverlay(
      src[i],
      src[i + 1],
      src[i + 2],
      src[i + 3],
      theme,
      layer,
      nervDark,
    );
    dst[i] = nr;
    dst[i + 1] = ng;
    dst[i + 2] = nb;
    dst[i + 3] = na;
  }

  ctx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Extracts subtle topographic relief shading from Meteociel's light arometiles
 * relief mask (100_{z}_{x}_{y}.png) into a transparent tactical layer.
 */
export function buildNervReliefOverlay(
  raw: RawTileBuffer,
  theme: EvaThemeMode,
): HTMLCanvasElement {
  const pal = THEME_PALETTES[theme];
  const outCanvas = document.createElement("canvas");
  outCanvas.width = raw.width;
  outCanvas.height = raw.height;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) return raw.canvas;

  const src = raw.imageData.data;
  const outImg = ctx.createImageData(raw.width, raw.height);
  const dst = outImg.data;
  const [wr, wg, wb] = pal.deptRgb;

  for (let i = 0; i < src.length; i += 4) {
    const r = src[i];
    const g = src[i + 1];
    const b = src[i + 2];

    const lum = (r + g + b) / 3;
    const reliefDelta = 235 - lum;
    if (reliefDelta > 10 && Math.abs(r - b) < 18) {
      const alpha = Math.min(68, Math.round(reliefDelta * 1.1));
      dst[i] = wr;
      dst[i + 1] = wg;
      dst[i + 2] = wb;
      dst[i + 3] = alpha;
      continue;
    }

    dst[i + 3] = 0;
  }

  ctx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Returns true if the pixel belongs to a neutral department border or coastline
 * rather than dry background, outside-radar dome, or precipitation echo.
 */
export function isBorderOrCoastPixel(
  r: number,
  g: number,
  b: number,
  layer: PrecipLayer,
): boolean {
  if (isOutsideDomePixel(r, g, b) || isDryBackgroundPixel(r, g, b)) return false;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const isHail =
    layer !== "snow" &&
    r >= 230 &&
    r <= 244 &&
    Math.abs(r - g) <= 4 &&
    Math.abs(g - b) <= 4;
  return !isHail && maxC - minC <= 12;
}

/**
 * Checks whether a pixel looks like a precipitation echo (chroma > 10 or hail #EEEEEE).
 */
function hasEchoSignature(
  r: number,
  g: number,
  b: number,
  layer: PrecipLayer,
): boolean {
  if (isOutsideDomePixel(r, g, b) || isDryBackgroundPixel(r, g, b)) return false;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  if (maxC - minC > 10) return true;
  return (
    layer !== "snow" &&
    r >= 230 &&
    r <= 244 &&
    Math.abs(r - g) <= 4 &&
    Math.abs(g - b) <= 4
  );
}

/**
 * Samples a radar pixel while avoiding false "DRY" readings when the cursor
 * lands exactly on a 1px department border or coastline line. If the center
 * pixel is a border/coastline, scans Chebyshev rings r=1 (3x3) then r=2 (5x5)
 * and returns the median valid echo neighbor if any exist.
 */
export function sampleRadarPixelWithNeighborhood(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  px: number,
  py: number,
  layer: PrecipLayer,
): ReturnType<typeof classifyRadarPixel> & { sampledFromNeighbor: boolean } {
  const cx = Math.max(0, Math.min(width - 1, px));
  const cy = Math.max(0, Math.min(height - 1, py));
  const ci = (cy * width + cx) * 4;
  const r = data[ci];
  const g = data[ci + 1];
  const b = data[ci + 2];

  const center = classifyRadarPixel(r, g, b, layer);
  if (!isBorderOrCoastPixel(r, g, b, layer)) {
    return { ...center, sampledFromNeighbor: false };
  }

  for (const radius of [1, 2]) {
    const echoes: ReturnType<typeof classifyRadarPixel>[] = [];
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const ni = (ny * width + nx) * 4;
        const nr = data[ni];
        const ng = data[ni + 1];
        const nb = data[ni + 2];
        if (isBorderOrCoastPixel(nr, ng, nb, layer)) continue;
        const cls = classifyRadarPixel(nr, ng, nb, layer);
        if (cls.hasEcho && cls.value !== null) {
          echoes.push(cls);
        }
      }
    }
    if (echoes.length > 0) {
      echoes.sort((a, bEcho) => (a.value ?? 0) - (bEcho.value ?? 0));
      const picked = echoes[Math.floor(echoes.length / 2)];
      return { ...picked, sampledFromNeighbor: true };
    }
  }

  return { ...center, sampledFromNeighbor: false };
}

/**
 * Checks whether a pixel at (x, y) has at least one 8-connected neighbor
 * showing a precipitation echo, filtering isolated 1-pixel radar clutter.
 */
function hasEchoNeighbor(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x: number,
  y: number,
  layer: PrecipLayer,
): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    const ny = y + dy;
    if (ny < 0 || ny >= h) continue;
    const rowOff = ny * w * 4;
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx;
      if (nx < 0 || nx >= w) continue;
      const ni = rowOff + nx * 4;
      if (hasEchoSignature(data[ni], data[ni + 1], data[ni + 2], layer)) {
        return true;
      }
    }
  }
  return false;
}

export interface ViewportTileSlice {
  raw: Pick<RawTileBuffer, "imageData" | "width" | "height">;
  worldX: number;
  worldY: number;
  worldSize: number;
}

function finalizeTelemetry(
  ts: string,
  layer: PrecipLayer,
  insideCount: number,
  wetCount: number,
  heavyCount: number,
  wetValueSum: number,
  peakValue: number,
  peakDbz: number | null,
  peakColor: string | null,
  counts: {
    drizzle: number;
    light: number;
    moderate: number;
    heavy: number;
    intense: number;
    extreme: number;
  },
): FrameTelemetry {
  const denom = Math.max(1, insideCount);
  const wetDenom = Math.max(1, wetCount);
  const wetRatio = insideCount > 0 ? Math.min(100, (wetCount / denom) * 100) : 0;
  const heavyRatio = insideCount > 0 ? Math.min(100, (heavyCount / denom) * 100) : 0;
  const meanWetValue = wetCount > 0 ? wetValueSum / wetCount : 0;

  const bands: IntensityBand[] = [
    { key: "drizzle", count: counts.drizzle, ratio: (counts.drizzle / wetDenom) * 100 },
    { key: "light", count: counts.light, ratio: (counts.light / wetDenom) * 100 },
    { key: "moderate", count: counts.moderate, ratio: (counts.moderate / wetDenom) * 100 },
    { key: "heavy", count: counts.heavy, ratio: (counts.heavy / wetDenom) * 100 },
    { key: "intense", count: counts.intense, ratio: (counts.intense / wetDenom) * 100 },
    { key: "extreme", count: counts.extreme, ratio: (counts.extreme / wetDenom) * 100 },
  ];

  let alertLevel: AlertLevel = "NOMINAL";
  if (layer === "lame") {
    if (peakValue >= 100) alertLevel = "CRITICAL";
    else if (peakValue >= 50 || heavyRatio >= 3) alertLevel = "WARNING";
    else if (peakValue >= 20 || wetRatio >= 18) alertLevel = "WATCH";
  } else {
    if (peakValue >= 86) alertLevel = "CRITICAL";
    else if (peakValue >= 27 || heavyRatio >= 0.8) alertLevel = "WARNING";
    else if (peakValue >= 9 || wetRatio >= 12) alertLevel = "WATCH";
  }

  return {
    ts,
    wetRatio,
    heavyRatio,
    meanWetValue,
    insidePixels: insideCount,
    peakValue,
    peakDbz,
    peakColor,
    unit: layer === "lame" ? "mm" : "mm/h",
    alertLevel,
    bands,
  };
}

/**
 * Analyzes one or more tiles clipped strictly to the provided world viewport bounds.
 * Uses full resolution (stride = 1) when total intersected pixels <= 650,000,
 * otherwise stride = 2 to stay responsive during interactive panning.
 */
export function analyzeViewportTiles(
  tiles: ViewportTileSlice[],
  ts: string,
  layer: PrecipLayer,
  bounds?: ViewportWorldBounds,
): FrameTelemetry {
  let estimatedPixels = 0;
  const regions = tiles
    .map((tile) => {
      const w = tile.raw.width;
      const h = tile.raw.height;
      const bMinX = bounds ? Math.max(tile.worldX, bounds.minX) : tile.worldX;
      const bMaxX = bounds ? Math.min(tile.worldX + tile.worldSize, bounds.maxX) : tile.worldX + tile.worldSize;
      const bMinY = bounds ? Math.max(tile.worldY, bounds.minY) : tile.worldY;
      const bMaxY = bounds ? Math.min(tile.worldY + tile.worldSize, bounds.maxY) : tile.worldY + tile.worldSize;
      if (bMaxX <= bMinX || bMaxY <= bMinY) return null;
      const x0 = Math.max(0, Math.floor(((bMinX - tile.worldX) / tile.worldSize) * w));
      const x1 = Math.min(w, Math.ceil(((bMaxX - tile.worldX) / tile.worldSize) * w));
      const y0 = Math.max(0, Math.floor(((bMinY - tile.worldY) / tile.worldSize) * h));
      const y1 = Math.min(h, Math.ceil(((bMaxY - tile.worldY) / tile.worldSize) * h));
      if (x1 <= x0 || y1 <= y0) return null;
      estimatedPixels += (x1 - x0) * (y1 - y0);
      return { raw: tile.raw, x0, x1, y0, y1 };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  const stride = estimatedPixels > 650000 ? 2 : 1;

  let insideCount = 0;
  let wetCount = 0;
  let heavyCount = 0;
  let wetValueSum = 0;
  let peakValue = 0;
  let peakDbz: number | null = null;
  let peakColor: string | null = null;

  const counts = {
    drizzle: 0,
    light: 0,
    moderate: 0,
    heavy: 0,
    intense: 0,
    extreme: 0,
  };

  const heavyThreshold = layer === "lame" ? 20 : 12;
  const clutterCheckThreshold = layer === "lame" ? 25 : 15;

  for (const reg of regions) {
    const data = reg.raw.imageData.data;
    const w = reg.raw.width;
    const h = reg.raw.height;

    for (let y = reg.y0; y < reg.y1; y += stride) {
      const rowOff = y * w * 4;
      for (let x = reg.x0; x < reg.x1; x += stride) {
        const i = rowOff + x * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        if (isOutsideDomePixel(r, g, b)) continue;
        insideCount++;

        if (isDryBackgroundPixel(r, g, b)) continue;

        const cls = classifyRadarPixel(r, g, b, layer);
        if (cls.hasEcho && cls.value !== null) {
          const isClutter =
            cls.value >= clutterCheckThreshold && !hasEchoNeighbor(data, w, h, x, y, layer);
          if (isClutter) continue;

          wetCount++;
          wetValueSum += cls.value;
          if (cls.value >= heavyThreshold) heavyCount++;
          if (cls.value > peakValue) {
            peakValue = cls.value;
            peakDbz = cls.dbz;
            peakColor = cls.colorHex;
          }
          if (layer === "lame") {
            if (cls.value < 1) counts.drizzle++;
            else if (cls.value < 5) counts.light++;
            else if (cls.value < 15) counts.moderate++;
            else if (cls.value < 35) counts.heavy++;
            else if (cls.value < 80) counts.intense++;
            else counts.extreme++;
          } else {
            if (cls.value < 0.5) counts.drizzle++;
            else if (cls.value < 2) counts.light++;
            else if (cls.value < 6) counts.moderate++;
            else if (cls.value < 15) counts.heavy++;
            else if (cls.value < 40) counts.intense++;
            else counts.extreme++;
          }
        }
      }
    }
  }

  return finalizeTelemetry(
    ts,
    layer,
    insideCount,
    wetCount,
    heavyCount,
    wetValueSum,
    peakValue,
    peakDbz,
    peakColor,
    counts,
  );
}

/**
 * Samples the zoom-0 overview tile (optionally clipped to world viewport bounds)
 * to compute precipitation coverage %, mean wet rate, clutter-filtered peak,
 * 6-band distribution, and alert level.
 */
export function analyzeOverviewTile(
  raw: Pick<RawTileBuffer, "imageData" | "width" | "height">,
  ts: string,
  layer: PrecipLayer,
  bounds?: ViewportWorldBounds,
): FrameTelemetry {
  return analyzeViewportTiles(
    [{ raw, worldX: 0, worldY: 0, worldSize: WORLD_SIZE }],
    ts,
    layer,
    bounds,
  );
}
