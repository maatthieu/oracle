import { WORLD_SIZE, worldToLatLon } from "./meteociel";

export type BasemapId = "ign" | "opentopo" | "ortho" | "radar";
export type TopographicProvider = "ign" | "opentopo" | "ortho";

export const BASEMAP_MIN_ZOOM = 5;
export const BASEMAP_MAX_ZOOM = 18;
export const BASEMAP_PROVIDER_MAX_ZOOM: Record<TopographicProvider, number> = {
  ign: 18,
  opentopo: 17,
  ortho: 18,
};
export const BASEMAP_TILE_PX = 256;

const MAX_MERCATOR_LAT = 85.0511;

/**
 * Inverts Meteociel's quadratic `worldToLatLon` projection using 2D Newton-Raphson.
 */
export function latLonToWorld(lat: number, lon: number): { wx: number; wy: number } {
  let u = (lon - 1.958989) / 10.249136;
  let v = (47.024218 - lat) / 6.974815;

  for (let i = 0; i < 6; i++) {
    const fLat =
      47.024218 -
      0.228759 * u -
      6.974815 * v -
      0.644174 * u * u +
      0.144305 * u * v +
      0.14775 * v * v;
    const fLon =
      1.958989 +
      10.249136 * u -
      0.344695 * v -
      0.042225 * u * u -
      1.705484 * u * v +
      0.079334 * v * v;

    const dLatDu = -0.228759 - 2 * 0.644174 * u + 0.144305 * v;
    const dLatDv = -6.974815 + 0.144305 * u + 2 * 0.14775 * v;
    const dLonDu = 10.249136 - 2 * 0.042225 * u - 1.705484 * v;
    const dLonDv = -0.344695 - 1.705484 * u + 2 * 0.079334 * v;

    const det = dLatDu * dLonDv - dLatDv * dLonDu;
    if (Math.abs(det) < 1e-12) break;

    const eLat = fLat - lat;
    const eLon = fLon - lon;
    u -= (eLat * dLonDv - dLatDv * eLon) / det;
    v -= (dLatDu * eLon - eLat * dLonDu) / det;
  }

  return {
    wx: (u * 384 + 384) * 16,
    wy: (v * 384 + 384) * 16,
  };
}

export function tileFracToLatLon(x: number, y: number, z: number): { lat: number; lon: number } {
  const n = Math.pow(2, z);
  const lon = (x / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  return { lat: (latRad * 180) / Math.PI, lon };
}

export function latLonToTileFrac(lat: number, lon: number, z: number): { x: number; y: number } {
  const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const n = Math.pow(2, z);
  const x = ((lon + 180) / 360) * n;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

export function buildBasemapProxyUrl(
  provider: TopographicProvider,
  z: number,
  x: number,
  y: number,
): string {
  return `/api/basemap/tile?provider=${provider}&z=${z}&x=${x}&y=${y}`;
}

export function getBasemapZoomForView(
  camOffsetX: number,
  camOffsetY: number,
  scale: number,
  dpr = 1,
  provider?: TopographicProvider,
): number {
  const clampedDpr = Math.max(1, Math.min(2, dpr));
  const qualityScale = scale * (clampedDpr >= 1.5 ? 1.55 : 1.15);
  const dWorld = BASEMAP_TILE_PX / Math.max(1e-6, qualityScale);
  const eps = Math.min(dWorld / 2, 64);
  const cx = Math.max(eps, Math.min(WORLD_SIZE - eps, camOffsetX));
  const cy = Math.max(0, Math.min(WORLD_SIZE, camOffsetY));
  const pL = worldToLatLon(cx - eps, cy);
  const pR = worldToLatLon(cx + eps, cy);
  const dLon = Math.abs(pR.lon - pL.lon) * (dWorld / (2 * eps));
  const rawZ = Math.round(Math.log2(360 / Math.max(1e-5, dLon)));
  const maxZoom = provider ? BASEMAP_PROVIDER_MAX_ZOOM[provider] : BASEMAP_MAX_ZOOM;
  return Math.max(BASEMAP_MIN_ZOOM, Math.min(maxZoom, rawZ));
}

export function getVisibleBasemapTiles(
  leftWorld: number,
  topWorld: number,
  viewWorldW: number,
  viewWorldH: number,
  z: number,
): { txMin: number; txMax: number; tyMin: number; tyMax: number } {
  const minW = -2500;
  const maxW = WORLD_SIZE + 2500;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let iy = 0; iy <= 2; iy++) {
    const wy = Math.max(minW, Math.min(maxW, topWorld + (viewWorldH * iy) / 2));
    for (let ix = 0; ix <= 2; ix++) {
      const wx = Math.max(minW, Math.min(maxW, leftWorld + (viewWorldW * ix) / 2));
      const { lat, lon } = worldToLatLon(wx, wy);
      const frac = latLonToTileFrac(lat, lon, z);
      if (frac.x < minX) minX = frac.x;
      if (frac.x > maxX) maxX = frac.x;
      if (frac.y < minY) minY = frac.y;
      if (frac.y > maxY) maxY = frac.y;
    }
  }

  const maxIdx = (1 << z) - 1;
  return {
    txMin: Math.max(0, Math.min(maxIdx, Math.floor(minX))),
    txMax: Math.max(0, Math.min(maxIdx, Math.floor(maxX))),
    tyMin: Math.max(0, Math.min(maxIdx, Math.floor(minY))),
    tyMax: Math.max(0, Math.min(maxIdx, Math.floor(maxY))),
  };
}

interface MeshVertex {
  x: number;
  y: number;
  u: number;
  v: number;
}

function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  p0: MeshVertex,
  p1: MeshVertex,
  p2: MeshVertex,
): void {
  const du1 = p1.u - p0.u;
  const dv1 = p1.v - p0.v;
  const du2 = p2.u - p0.u;
  const dv2 = p2.v - p0.v;
  const denom = du1 * dv2 - dv1 * du2;
  if (Math.abs(denom) < 1e-6) return;

  const dx1 = p1.x - p0.x;
  const dy1 = p1.y - p0.y;
  const dx2 = p2.x - p0.x;
  const dy2 = p2.y - p0.y;

  const a = (dx1 * dv2 - dx2 * dv1) / denom;
  const b = (dy1 * dv2 - dy2 * dv1) / denom;
  const c = (du1 * dx2 - du2 * dx1) / denom;
  const d = (du1 * dy2 - du2 * dy1) / denom;
  const e = p0.x - a * p0.u - c * p0.v;
  const f = p0.y - b * p0.u - d * p0.v;

  // Expand clip region slightly away from centroid to eliminate sub-pixel seams
  const cx = (p0.x + p1.x + p2.x) / 3;
  const cy = (p0.y + p1.y + p2.y) / 3;
  const expand = (p: MeshVertex): [number, number] => {
    const vx = p.x - cx;
    const vy = p.y - cy;
    const len = Math.hypot(vx, vy);
    if (len < 1e-4) return [p.x, p.y];
    return [p.x + (vx / len) * 0.35, p.y + (vy / len) * 0.35];
  };

  const [e0x, e0y] = expand(p0);
  const [e1x, e1y] = expand(p1);
  const [e2x, e2y] = expand(p2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(e0x, e0y);
  ctx.lineTo(e1x, e1y);
  ctx.lineTo(e2x, e2y);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(source, 0, 0);
  ctx.restore();
}

function drawTexturedQuad(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  p00: MeshVertex,
  p10: MeshVertex,
  p01: MeshVertex,
  p11: MeshVertex,
): void {
  const du1 = p10.u - p00.u;
  const dv1 = p10.v - p00.v;
  const du2 = p01.u - p00.u;
  const dv2 = p01.v - p00.v;
  const denom = du1 * dv2 - dv1 * du2;
  if (Math.abs(denom) < 1e-6) return;

  const dx1 = p10.x - p00.x;
  const dy1 = p10.y - p00.y;
  const dx2 = p01.x - p00.x;
  const dy2 = p01.y - p00.y;

  const a = (dx1 * dv2 - dx2 * dv1) / denom;
  const b = (dy1 * dv2 - dy2 * dv1) / denom;
  const c = (du1 * dx2 - du2 * dx1) / denom;
  const d = (du1 * dy2 - du2 * dy1) / denom;
  const e = p00.x - a * p00.u - c * p00.v;
  const f = p00.y - b * p00.u - d * p00.v;

  const cx = (p00.x + p10.x + p11.x + p01.x) / 4;
  const cy = (p00.y + p10.y + p11.y + p01.y) / 4;
  const expand = (p: MeshVertex): [number, number] => {
    const vx = p.x - cx;
    const vy = p.y - cy;
    const len = Math.hypot(vx, vy);
    if (len < 1e-4) return [p.x, p.y];
    return [p.x + (vx / len) * 0.35, p.y + (vy / len) * 0.35];
  };

  const [e00x, e00y] = expand(p00);
  const [e10x, e10y] = expand(p10);
  const [e11x, e11y] = expand(p11);
  const [e01x, e01y] = expand(p01);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(e00x, e00y);
  ctx.lineTo(e10x, e10y);
  ctx.lineTo(e11x, e11y);
  ctx.lineTo(e01x, e01y);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(source, 0, 0);
  ctx.restore();
}

/**
 * Draws a Web Mercator basemap tile warped onto Meteociel's conic radar grid.
 * At high zoom (z >= 11), uses a single affine quad whenever projection shear
 * is sub-pixel to eliminate internal triangle seams completely.
 */
export function drawWarpedBasemapTile(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  z: number,
  tx: number,
  ty: number,
  toScreenX: (wx: number) => number,
  toScreenY: (wy: number) => number,
  srcRect?: { sx: number; sy: number; sw: number; sh: number },
): void {
  const w =
    source instanceof HTMLImageElement
      ? source.naturalWidth || source.width || BASEMAP_TILE_PX
      : source.width;
  const h =
    source instanceof HTMLImageElement
      ? source.naturalHeight || source.height || BASEMAP_TILE_PX
      : source.height;
  const rect = srcRect ?? { sx: 0, sy: 0, sw: w, sh: h };

  if (z >= 11) {
    const corner = (fi: number, fj: number): MeshVertex => {
      const { lat, lon } = tileFracToLatLon(tx + fi, ty + fj, z);
      const { wx, wy } = latLonToWorld(lat, lon);
      return {
        x: toScreenX(wx),
        y: toScreenY(wy),
        u: rect.sx + fi * rect.sw,
        v: rect.sy + fj * rect.sh,
      };
    };
    const p00 = corner(0, 0);
    const p10 = corner(1, 0);
    const p01 = corner(0, 1);
    const p11 = corner(1, 1);
    const err = Math.hypot(
      p11.x - (p10.x + p01.x - p00.x),
      p11.y - (p10.y + p01.y - p00.y),
    );
    if (err < 0.45) {
      drawTexturedQuad(ctx, source, p00, p10, p01, p11);
      return;
    }
  }

  const sub = z <= 7 ? 4 : 2;
  const stride = sub + 1;
  const grid: MeshVertex[] = new Array(stride * stride);

  for (let j = 0; j <= sub; j++) {
    const fj = j / sub;
    const v = rect.sy + fj * rect.sh;
    for (let i = 0; i <= sub; i++) {
      const fi = i / sub;
      const u = rect.sx + fi * rect.sw;
      const { lat, lon } = tileFracToLatLon(tx + fi, ty + fj, z);
      const { wx, wy } = latLonToWorld(lat, lon);
      grid[j * stride + i] = {
        x: toScreenX(wx),
        y: toScreenY(wy),
        u,
        v,
      };
    }
  }

  for (let j = 0; j < sub; j++) {
    for (let i = 0; i < sub; i++) {
      const p00 = grid[j * stride + i];
      const p10 = grid[j * stride + i + 1];
      const p01 = grid[(j + 1) * stride + i];
      const p11 = grid[(j + 1) * stride + i + 1];
      drawTexturedTriangle(ctx, source, p00, p10, p11);
      drawTexturedTriangle(ctx, source, p00, p11, p01);
    }
  }
}
