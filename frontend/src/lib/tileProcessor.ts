import {
  classifyRadarPixel,
  isDryBackgroundPixel,
  isOutsideDomePixel,
  type AlertLevel,
  type EvaThemeMode,
  type FrameTelemetry,
  type IntensityBand,
  type PrecipLayer,
} from "./meteociel";

interface ThemeRgbPalette {
  voidRgb: [number, number, number];
  outsideRgb: [number, number, number];
  deptRgb: [number, number, number];
  coastRgb: [number, number, number];
  roadRgb: [number, number, number];
  riverRgb: [number, number, number];
  isMono: boolean;
}

export const THEME_PALETTES: Record<EvaThemeMode, ThemeRgbPalette> = {
  original: {
    voidRgb: [6, 4, 5],
    outsideRgb: [20, 14, 16],
    deptRgb: [255, 168, 72], // High-contrast warm amber for French department contours
    coastRgb: [255, 195, 112], // Bright amber-gold for coastlines & borders
    roadRgb: [240, 135, 36],
    riverRgb: [86, 162, 255],
    isMono: false,
  },
  red: {
    voidRgb: [6, 2, 3],
    outsideRgb: [20, 7, 8],
    deptRgb: [255, 88, 74],
    coastRgb: [255, 118, 102],
    roadRgb: [255, 80, 56],
    riverRgb: [130, 122, 196],
    isMono: false,
  },
  modern: {
    voidRgb: [10, 10, 13],
    outsideRgb: [19, 19, 24],
    deptRgb: [215, 186, 118],
    coastRgb: [238, 214, 152],
    roadRgb: [213, 180, 101],
    riverRgb: [98, 118, 214],
    isMono: false,
  },
  mono: {
    voidRgb: [9, 9, 10],
    outsideRgb: [19, 19, 21],
    deptRgb: [210, 210, 215],
    coastRgb: [240, 240, 245],
    roadRgb: [175, 175, 180],
    riverRgb: [128, 128, 134],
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
 * Extracts roads (orange), rivers (blue), and subtle relief shading from
 * Meteociel's light arometiles overlay into a transparent tactical layer.
 */
export function buildNervRoadsOverlay(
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
  const [rr, rg, rb] = pal.roadRgb;
  const [vr, vg, vb] = pal.riverRgb;
  const [wr, wg, wb] = pal.deptRgb;

  for (let i = 0; i < src.length; i += 4) {
    const r = src[i];
    const g = src[i + 1];
    const b = src[i + 2];

    if (r - b > 45 && r > 150) {
      const strength = Math.min(1, (r - b) / 180);
      dst[i] = rr;
      dst[i + 1] = rg;
      dst[i + 2] = rb;
      dst[i + 3] = Math.round(75 + strength * 120);
      continue;
    }

    if (b - r > 28 && b > 140) {
      const strength = Math.min(1, (b - r) / 140);
      dst[i] = vr;
      dst[i + 1] = vg;
      dst[i + 2] = vb;
      dst[i + 3] = Math.round(75 + strength * 135);
      continue;
    }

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
 * Samples the zoom-0 overview tile of a radar frame to compute France-wide
 * precipitation coverage %, peak intensity, 6-band distribution, and alert level.
 */
export function analyzeOverviewTile(
  raw: RawTileBuffer,
  ts: string,
  layer: PrecipLayer,
): FrameTelemetry {
  const data = raw.imageData.data;
  const w = raw.width;
  const h = raw.height;
  const stride = 3;

  let insideCount = 0;
  let wetCount = 0;
  let heavyCount = 0;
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

  for (let y = 0; y < h; y += stride) {
    const rowOff = y * w * 4;
    for (let x = 0; x < w; x += stride) {
      const i = rowOff + x * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      if (isOutsideDomePixel(r, g, b)) continue;
      insideCount++;

      if (isDryBackgroundPixel(r, g, b)) continue;

      const cls = classifyRadarPixel(r, g, b, layer);
      if (cls.hasEcho && cls.value !== null) {
        wetCount++;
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

  const denom = Math.max(1, insideCount);
  const wetDenom = Math.max(1, wetCount);
  const wetRatio = Math.min(100, (wetCount / denom) * 100);
  const heavyRatio = Math.min(100, (heavyCount / denom) * 100);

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
    peakValue,
    peakDbz,
    peakColor,
    unit: layer === "lame" ? "mm" : "mm/h",
    alertLevel,
    bands,
  };
}
