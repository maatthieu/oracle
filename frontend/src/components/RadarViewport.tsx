import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import {
  MAX_CAMERA_ZOOM,
  MAX_ZOOM_LEVEL,
  TILE_PX,
  WORLD_SIZE,
  buildTileUrl,
  fetchCities,
  findNearestStation,
  getAccumulationColor,
  haversineKm,
  worldToLatLon,
  type DataMode,
  type EvaThemeMode,
  type FrameTelemetry,
  type LameType,
  type PinnedPoint,
  type PrecipLayer,
  type ProbeReading,
  type RadarCity,
  type RadarFrame,
  type StationPoint,
} from "../lib/meteociel";
import {
  analyzeOverviewTile,
  analyzeViewportTiles,
  buildNervBasemapTile,
  buildNervDarkTile,
  buildNervOrthoTile,
  buildNervReliefOverlay,
  buildRadarOverlayTile,
  extractRawTileBuffer,
  sampleRadarPixelWithNeighborhood,
  type RawTileBuffer,
  type ViewportTileSlice,
} from "../lib/tileProcessor";
import {
  BASEMAP_MIN_ZOOM,
  buildBasemapProxyUrl,
  drawWarpedBasemapTile,
  getBasemapZoomForView,
  getVisibleBasemapTiles,
  type BasemapId,
  type TopographicProvider,
} from "../lib/basemap";
import type { ViewportWorldBounds } from "../lib/meteociel";

export interface CameraState {
  offsetX: number; // world coord at viewport center (0..12288)
  offsetY: number;
  zoom: number;
}

interface RadarViewportProps {
  frames: RadarFrame[];
  currentIndex: number;
  mode: DataMode;
  layer: PrecipLayer;
  lame: LameType;
  basemap: BasemapId;
  nervDark: boolean;
  showFoudre: boolean;
  showCities: boolean;
  showStations: boolean;
  stations: StationPoint[];
  pinnedPoint: PinnedPoint | null;
  showRelief: boolean;
  showGrid: boolean;
  theme: EvaThemeMode;
  camera: CameraState;
  error: string | null;
  leftOpen: boolean;
  rightOpen: boolean;
  hoverProbe: ProbeReading | null;
  onCameraChange: (next: CameraState) => void;
  onResetView: () => void;
  onProbeChange: (probe: ProbeReading | null) => void;
  onPinPoint: (point: PinnedPoint | null) => void;
  onFrameLoaded: (ts: string) => void;
  onViewportAnalytics: (payload: {
    bounds: ViewportWorldBounds;
    currentTelemetry: FrameTelemetry | null;
    seriesByTs: Record<string, FrameTelemetry>;
  }) => void;
}

interface CachedTile {
  key: string;
  url: string;
  img: HTMLImageElement;
  raw?: RawTileBuffer;
  darkByTheme: Partial<Record<EvaThemeMode, HTMLCanvasElement>>;
  overlayByKey: Record<string, HTMLCanvasElement>;
  ready: boolean;
  failed: boolean;
}

interface CachedBasemapTile {
  key: string;
  url: string;
  img: HTMLImageElement;
  raw?: RawTileBuffer;
  darkByTheme: Partial<Record<EvaThemeMode, HTMLCanvasElement>>;
  ready: boolean;
  failed: boolean;
}

function getWorldScale(zoom: number, canvasW: number, canvasH: number): number {
  const baseScale = Math.min(canvasW / WORLD_SIZE, canvasH / WORLD_SIZE);
  return baseScale * Math.pow(2, zoom);
}

function getTileLevelForZoom(zoom: number): number {
  return Math.max(0, Math.min(MAX_ZOOM_LEVEL, Math.round(zoom + 0.35)));
}

/**
 * Draws the visible intersection of a world-space tile onto the canvas so
 * deep camera zoom over z=4 radar/relief/lightning tiles never creates huge
 * off-screen destination coordinates.
 */
function drawClippedWorldTile(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  wx: number,
  wy: number,
  worldSpan: number,
  srcX: number,
  srcY: number,
  srcW: number,
  srcH: number,
  leftWorld: number,
  topWorld: number,
  viewWorldW: number,
  viewWorldH: number,
  scale: number,
): void {
  const rightWorld = leftWorld + viewWorldW;
  const bottomWorld = topWorld + viewWorldH;
  const cx0 = Math.max(wx, leftWorld);
  const cy0 = Math.max(wy, topWorld);
  const cx1 = Math.min(wx + worldSpan, rightWorld);
  const cy1 = Math.min(wy + worldSpan, bottomWorld);
  if (cx1 <= cx0 || cy1 <= cy0) return;

  const sx = srcX + ((cx0 - wx) / worldSpan) * srcW;
  const sy = srcY + ((cy0 - wy) / worldSpan) * srcH;
  const sw = ((cx1 - cx0) / worldSpan) * srcW;
  const sh = ((cy1 - cy0) / worldSpan) * srcH;

  const dx = (cx0 - leftWorld) * scale;
  const dy = (cy0 - topWorld) * scale;
  const dw = (cx1 - cx0) * scale;
  const dh = (cy1 - cy0) * scale;

  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
}

function computeViewportWorldBounds(
  camera: CameraState,
  size: { w: number; h: number },
  leftOpen: boolean,
  rightOpen: boolean,
): ViewportWorldBounds {
  let leftPx = 0;
  let rightPx = size.w;
  let topPx = 58;
  let bottomPx = size.h;

  if (size.w >= 980) {
    const candidateLeft = leftOpen ? 296 : 0;
    const candidateRight = rightOpen ? size.w - 336 : size.w;
    if (candidateRight - candidateLeft >= 160) {
      leftPx = candidateLeft;
      rightPx = candidateRight;
    }
    const candidateBottom = size.h - 132;
    if (candidateBottom - topPx >= 160) {
      bottomPx = candidateBottom;
    }
  }

  const scale = getWorldScale(camera.zoom, size.w, size.h);
  const toWorldX = (px: number) =>
    Math.max(0, Math.min(WORLD_SIZE, camera.offsetX + (px - size.w / 2) / scale));
  const toWorldY = (py: number) =>
    Math.max(0, Math.min(WORLD_SIZE, camera.offsetY + (py - size.h / 2) / scale));

  return {
    minX: toWorldX(leftPx),
    maxX: toWorldX(rightPx),
    minY: toWorldY(topPx),
    maxY: toWorldY(bottomPx),
  };
}

export function RadarViewport({
  frames,
  currentIndex,
  mode,
  layer,
  lame,
  basemap,
  nervDark,
  showFoudre,
  showCities,
  showStations,
  stations,
  pinnedPoint,
  showRelief,
  showGrid,
  theme,
  camera,
  error,
  leftOpen,
  rightOpen,
  hoverProbe,
  onCameraChange,
  onResetView,
  onProbeChange,
  onPinPoint,
  onFrameLoaded,
  onViewportAnalytics,
}: RadarViewportProps) {
  const { t, formatFrameDate } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tileCacheRef = useRef<Map<string, CachedTile>>(new Map());
  const foudreCacheRef = useRef<Map<string, CachedTile>>(new Map());
  const reliefCacheRef = useRef<Map<string, CachedTile>>(new Map());
  const basemapCacheRef = useRef<Map<string, CachedBasemapTile>>(new Map());
  const citiesRef = useRef<RadarCity[]>([]);
  const cityFetchTimerRef = useRef<number | null>(null);
  const analyticsTimerRef = useRef<number | null>(null);
  const drawRequestedRef = useRef<number | null>(null);

  const [size, setSize] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1280,
    h: typeof window !== "undefined" ? window.innerHeight : 800,
  }));
  const [isDragging, setIsDragging] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    movedPx: 0,
    pointerId: -1,
  });

  const currentFrame = frames[currentIndex] || null;
  const propsRef = useRef({
    frames,
    currentIndex,
    currentFrame,
    layer,
    lame,
    basemap,
    nervDark,
    showFoudre,
    showCities,
    showStations,
    stations,
    pinnedPoint,
    showRelief,
    showGrid,
    theme,
    camera,
    size,
    leftOpen,
    rightOpen,
    onFrameLoaded,
    onViewportAnalytics,
  });
  propsRef.current = {
    frames,
    currentIndex,
    currentFrame,
    layer,
    lame,
    basemap,
    nervDark,
    showFoudre,
    showCities,
    showStations,
    stations,
    pinnedPoint,
    showRelief,
    showGrid,
    theme,
    camera,
    size,
    leftOpen,
    rightOpen,
    onFrameLoaded,
    onViewportAnalytics,
  };

  useEffect(() => {
    const onResize = () => {
      setSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const scheduleAnalytics = useCallback((immediate = false) => {
    if (analyticsTimerRef.current !== null) {
      window.clearTimeout(analyticsTimerRef.current);
      analyticsTimerRef.current = null;
    }
    const run = () => {
      analyticsTimerRef.current = null;
      const {
        frames: allFrames,
        currentFrame: frame,
        layer: curLayer,
        lame: curLame,
        camera: cam,
        size: sz,
        leftOpen: lOpen,
        rightOpen: rOpen,
        onViewportAnalytics: emit,
      } = propsRef.current;

      const bounds = computeViewportWorldBounds(cam, sz, lOpen, rOpen);
      const level = getTileLevelForZoom(cam.zoom);
      const tileWorld = TILE_PX << (MAX_ZOOM_LEVEL - level);
      const maxIdx = (1 << level) - 1;

      let currentTelemetry: FrameTelemetry | null = null;
      if (frame) {
        if (level > 0) {
          const tx0 = Math.max(0, Math.floor(bounds.minX / tileWorld));
          const ty0 = Math.max(0, Math.floor(bounds.minY / tileWorld));
          const tx1 = Math.min(maxIdx, Math.floor(bounds.maxX / tileWorld));
          const ty1 = Math.min(maxIdx, Math.floor(bounds.maxY / tileWorld));
          const slices: ViewportTileSlice[] = [];
          let allReady = true;

          for (let ty = ty0; ty <= ty1; ty++) {
            for (let tx = tx0; tx <= tx1; tx++) {
              const url = buildTileUrl({
                kind: curLayer,
                z: level,
                x: tx,
                y: ty,
                frame,
                lame: curLame,
              });
              const tEntry = tileCacheRef.current.get(url);
              if (tEntry && tEntry.ready && tEntry.raw) {
                slices.push({
                  raw: tEntry.raw,
                  worldX: tx * tileWorld,
                  worldY: ty * tileWorld,
                  worldSize: tileWorld,
                });
              } else {
                allReady = false;
              }
            }
          }

          if (allReady && slices.length > 0) {
            currentTelemetry = analyzeViewportTiles(slices, frame.ts, curLayer, bounds);
          }
        }

        if (!currentTelemetry) {
          const z0Url = buildTileUrl({
            kind: curLayer,
            z: 0,
            x: 0,
            y: 0,
            frame,
            lame: curLame,
          });
          const z0Tile = tileCacheRef.current.get(z0Url);
          if (z0Tile && z0Tile.ready && z0Tile.raw) {
            currentTelemetry = analyzeOverviewTile(z0Tile.raw, frame.ts, curLayer, bounds);
          }
        }
      }

      const seriesByTs: Record<string, FrameTelemetry> = {};
      for (const f of allFrames) {
        const z0Url = buildTileUrl({
          kind: curLayer,
          z: 0,
          x: 0,
          y: 0,
          frame: f,
          lame: curLame,
        });
        const z0Tile = tileCacheRef.current.get(z0Url);
        if (z0Tile && z0Tile.ready && z0Tile.raw) {
          seriesByTs[f.ts] = analyzeOverviewTile(z0Tile.raw, f.ts, curLayer, bounds);
        }
      }

      emit({ bounds, currentTelemetry, seriesByTs });
    };

    if (immediate) {
      run();
    } else {
      analyticsTimerRef.current = window.setTimeout(run, 160);
    }
  }, []);

  useEffect(() => {
    scheduleAnalytics(false);
    return () => {
      if (analyticsTimerRef.current !== null) {
        window.clearTimeout(analyticsTimerRef.current);
      }
    };
  }, [
    frames,
    currentIndex,
    layer,
    lame,
    camera.offsetX,
    camera.offsetY,
    camera.zoom,
    size.w,
    size.h,
    leftOpen,
    rightOpen,
    scheduleAnalytics,
  ]);

  const scheduleDraw = useCallback(() => {
    if (drawRequestedRef.current !== null) return;
    drawRequestedRef.current = window.requestAnimationFrame(() => {
      drawRequestedRef.current = null;
      drawRef.current();
    });
  }, []);

  const pruneCache = <T,>(map: Map<string, T>, maxEntries: number) => {
    if (map.size <= maxEntries) return;
    const overflow = map.size - maxEntries;
    const keys = map.keys();
    for (let i = 0; i < overflow; i++) {
      const k = keys.next().value;
      if (k !== undefined) map.delete(k);
    }
  };

  const ensureBasemapTile = useCallback(
    (provider: TopographicProvider, z: number, x: number, y: number): CachedBasemapTile => {
      const map = basemapCacheRef.current;
      const url = buildBasemapProxyUrl(provider, z, x, y);
      const existing = map.get(url);
      if (existing) {
        map.delete(url);
        map.set(url, existing);
        return existing;
      }

      const img = new Image();
      img.crossOrigin = "anonymous";
      const entry: CachedBasemapTile = {
        key: url,
        url,
        img,
        darkByTheme: {},
        ready: false,
        failed: false,
      };
      map.set(url, entry);
      pruneCache(map, 640);

      img.onload = () => {
        entry.ready = true;
        try {
          entry.raw = extractRawTileBuffer(img);
        } catch {
          // Keep raw img fallback
        }
        scheduleDraw();
      };
      img.onerror = () => {
        entry.failed = true;
        scheduleDraw();
      };
      img.src = url;
      return entry;
    },
    [scheduleDraw],
  );

  const ensureTile = useCallback(
    (
      kind: "radar" | "snow" | "lame" | "foudre" | "relief",
      z: number,
      x: number,
      y: number,
      frame?: RadarFrame,
    ): CachedTile => {
      const map =
        kind === "relief"
          ? reliefCacheRef.current
          : kind === "foudre"
            ? foudreCacheRef.current
            : tileCacheRef.current;

      const url = buildTileUrl({
        kind,
        z,
        x,
        y,
        frame,
        lame: propsRef.current.lame,
      });

      const existing = map.get(url);
      if (existing) {
        map.delete(url);
        map.set(url, existing);
        return existing;
      }

      const img = new Image();
      img.crossOrigin = "anonymous";
      const entry: CachedTile = {
        key: url,
        url,
        img,
        darkByTheme: {},
        overlayByKey: {},
        ready: false,
        failed: false,
      };
      map.set(url, entry);
      pruneCache(map, kind === "relief" ? 120 : 280);

      img.onload = () => {
        entry.ready = true;
        if (kind !== "foudre") {
          try {
            entry.raw = extractRawTileBuffer(img);
            if (frame && kind !== "relief") {
              propsRef.current.onFrameLoaded(frame.ts);
              scheduleAnalytics(false);
            }
          } catch {
            // Keep raw img fallback
          }
        }
        scheduleDraw();
      };
      img.onerror = () => {
        entry.failed = true;
        scheduleDraw();
      };
      img.src = url;
      return entry;
    },
    [scheduleDraw, scheduleAnalytics],
  );

  // Preload z=0 tiles for smooth timeline playback and full sparkline data
  useEffect(() => {
    if (frames.length === 0) return;
    let cancelled = false;
    const timers: number[] = [];
    const order = frames
      .map((f, idx) => ({ f, dist: Math.abs(idx - currentIndex) }))
      .sort((a, b) => a.dist - b.dist);

    order.forEach(({ f }, i) => {
      const id = window.setTimeout(() => {
        if (cancelled) return;
        ensureTile(layer, 0, 0, 0, f);
      }, i * 50);
      timers.push(id);
    });

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [frames, layer, lame, ensureTile]);

  useEffect(() => {
    if (!showCities) {
      citiesRef.current = [];
      scheduleDraw();
      return;
    }
    if (cityFetchTimerRef.current !== null) {
      window.clearTimeout(cityFetchTimerRef.current);
    }
    const controller = new AbortController();
    cityFetchTimerRef.current = window.setTimeout(async () => {
      const scale = getWorldScale(camera.zoom, size.w, size.h);
      const cityZoom = Math.max(0, Math.min(3, Math.floor(camera.zoom + 0.5)));
      const data = await fetchCities({
        zoom: cityZoom,
        offsetx: camera.offsetX,
        offsety: camera.offsetY,
        width: size.w / scale,
        height: size.h / scale,
        limit: 0,
        signal: controller.signal,
      });
      if (!controller.signal.aborted && data.length > 0) {
        citiesRef.current = data;
        scheduleDraw();
      }
    }, 180);

    return () => {
      controller.abort();
      if (cityFetchTimerRef.current !== null) {
        window.clearTimeout(cityFetchTimerRef.current);
      }
    };
  }, [camera.offsetX, camera.offsetY, camera.zoom, size.w, size.h, showCities, scheduleDraw]);

  const drawRef = useRef<() => void>(() => {});
  drawRef.current = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const {
      currentFrame: frame,
      layer: curLayer,
      basemap: curBasemap,
      nervDark: isDark,
      showFoudre: hasFoudre,
      showCities: hasCities,
      showStations: hasStations,
      stations: stationList,
      pinnedPoint: pin,
      showRelief: hasRelief,
      showGrid: hasGrid,
      theme: curTheme,
      camera: cam,
      size: sz,
    } = propsRef.current;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(sz.w * dpr);
    const targetH = Math.round(sz.h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    ctx.fillStyle = isDark
      ? curTheme === "red"
        ? "#0a0304"
        : curTheme === "modern" || curTheme === "mono"
          ? "#0d0d11"
          : "#090506"
      : curBasemap !== "radar"
        ? "#d4dce2"
        : "#7d7d7d";
    ctx.fillRect(0, 0, sz.w, sz.h);

    const scale = getWorldScale(cam.zoom, sz.w, sz.h);
    const viewWorldW = sz.w / scale;
    const viewWorldH = sz.h / scale;
    const leftWorld = cam.offsetX - viewWorldW / 2;
    const topWorld = cam.offsetY - viewWorldH / 2;

    const toScreenX = (wx: number) => (wx - leftWorld) * scale;
    const toScreenY = (wy: number) => (wy - topWorld) * scale;

    const level = getTileLevelForZoom(cam.zoom);
    const tileWorld = TILE_PX << (MAX_ZOOM_LEVEL - level);
    const maxIdx = (1 << level) - 1;
    const tx0 = Math.max(0, Math.floor(leftWorld / tileWorld));
    const ty0 = Math.max(0, Math.floor(topWorld / tileWorld));
    const tx1 = Math.min(maxIdx, Math.floor((leftWorld + viewWorldW) / tileWorld));
    const ty1 = Math.min(maxIdx, Math.floor((topWorld + viewWorldH) / tileWorld));

    const getRenderableBasemap = (
      tile: CachedBasemapTile,
      provider: TopographicProvider,
    ): HTMLCanvasElement | HTMLImageElement => {
      if (!isDark || !tile.raw) return tile.img;
      let dark = tile.darkByTheme[curTheme];
      if (!dark) {
        dark =
          provider === "ortho"
            ? buildNervOrthoTile(tile.raw, curTheme)
            : buildNervBasemapTile(tile.raw, curTheme);
        tile.darkByTheme[curTheme] = dark;
      }
      return dark;
    };

    const getRenderableCanvas = (tile: CachedTile): HTMLCanvasElement | HTMLImageElement => {
      if (!isDark || !tile.raw) return tile.img;
      let dark = tile.darkByTheme[curTheme];
      if (!dark) {
        dark = buildNervDarkTile(tile.raw, curTheme, curLayer);
        tile.darkByTheme[curTheme] = dark;
      }
      return dark;
    };

    const getRenderableOverlay = (tile: CachedTile): HTMLCanvasElement | null => {
      if (!tile.raw) return null;
      const key = `${curTheme}:${isDark ? "dark" : "raw"}:${curLayer}`;
      let overlay = tile.overlayByKey[key];
      if (!overlay) {
        overlay = buildRadarOverlayTile(tile.raw, curTheme, curLayer, isDark);
        tile.overlayByKey[key] = overlay;
      }
      return overlay;
    };

    const getRenderableRelief = (tile: CachedTile): HTMLCanvasElement | HTMLImageElement => {
      if (!isDark || !tile.raw) return tile.img;
      let dark = tile.darkByTheme[curTheme];
      if (!dark) {
        dark = buildNervReliefOverlay(tile.raw, curTheme);
        tile.darkByTheme[curTheme] = dark;
      }
      return dark;
    };

    let loadingNow = 0;

    // Topographic / satellite basemap (warped from Web Mercator to Meteociel's conic radar grid)
    if (curBasemap !== "radar") {
      let bz = getBasemapZoomForView(cam.offsetX, cam.offsetY, scale, dpr, curBasemap);
      let bBounds = getVisibleBasemapTiles(leftWorld, topWorld, viewWorldW, viewWorldH, bz);
      const maxTiles = curBasemap === "opentopo" ? 84 : 136;
      while (
        (bBounds.txMax - bBounds.txMin + 1) * (bBounds.tyMax - bBounds.tyMin + 1) > maxTiles &&
        bz > BASEMAP_MIN_ZOOM
      ) {
        bz -= 1;
        bBounds = getVisibleBasemapTiles(leftWorld, topWorld, viewWorldW, viewWorldH, bz);
      }

      for (let ty = bBounds.tyMin; ty <= bBounds.tyMax; ty++) {
        for (let tx = bBounds.txMin; tx <= bBounds.txMax; tx++) {
          const bTile = ensureBasemapTile(curBasemap, bz, tx, ty);
          if (bTile.ready) {
            drawWarpedBasemapTile(
              ctx,
              getRenderableBasemap(bTile, curBasemap),
              bz,
              tx,
              ty,
              toScreenX,
              toScreenY,
            );
          } else if (!bTile.failed) {
            loadingNow++;
            for (let pz = bz - 1; pz >= BASEMAP_MIN_ZOOM; pz--) {
              const shift = bz - pz;
              const px = tx >> shift;
              const py = ty >> shift;
              const pUrl = buildBasemapProxyUrl(curBasemap, pz, px, py);
              const pTile = basemapCacheRef.current.get(pUrl);
              if (pTile && pTile.ready) {
                const pSrc = getRenderableBasemap(pTile, curBasemap);
                const pw =
                  pSrc instanceof HTMLImageElement ? pSrc.naturalWidth || pSrc.width : pSrc.width;
                const ph =
                  pSrc instanceof HTMLImageElement
                    ? pSrc.naturalHeight || pSrc.height
                    : pSrc.height;
                const div = 1 << shift;
                const subX = tx & (div - 1);
                const subY = ty & (div - 1);
                drawWarpedBasemapTile(ctx, pSrc, bz, tx, ty, toScreenX, toScreenY, {
                  sx: (subX * pw) / div,
                  sy: (subY * ph) / div,
                  sw: pw / div,
                  sh: ph / div,
                });
                break;
              }
            }
          }
        }
      }
    }

    if (frame) {
      const baseTile = ensureTile(curLayer, 0, 0, 0, frame);
      if (curBasemap === "radar") {
        if (level === 0) {
          if (baseTile.ready) {
            const bSrc = getRenderableCanvas(baseTile);
            const bw = bSrc instanceof HTMLImageElement ? bSrc.naturalWidth || TILE_PX : bSrc.width;
            const bh = bSrc instanceof HTMLImageElement ? bSrc.naturalHeight || TILE_PX : bSrc.height;
            drawClippedWorldTile(
              ctx,
              bSrc,
              0,
              0,
              WORLD_SIZE,
              0,
              0,
              bw,
              bh,
              leftWorld,
              topWorld,
              viewWorldW,
              viewWorldH,
              scale,
            );
          } else if (!baseTile.failed) {
            loadingNow++;
          }
        } else {
          for (let ty = ty0; ty <= ty1; ty++) {
            for (let tx = tx0; tx <= tx1; tx++) {
              const tile = ensureTile(curLayer, level, tx, ty, frame);
              const wx = tx * tileWorld;
              const wy = ty * tileWorld;
              if (tile.ready) {
                const tSrc = getRenderableCanvas(tile);
                const tw = tSrc instanceof HTMLImageElement ? tSrc.naturalWidth || TILE_PX : tSrc.width;
                const th = tSrc instanceof HTMLImageElement ? tSrc.naturalHeight || TILE_PX : tSrc.height;
                drawClippedWorldTile(
                  ctx,
                  tSrc,
                  wx,
                  wy,
                  tileWorld,
                  0,
                  0,
                  tw,
                  th,
                  leftWorld,
                  topWorld,
                  viewWorldW,
                  viewWorldH,
                  scale,
                );
              } else if (!tile.failed) {
                loadingNow++;
                const pLevel = level - 1;
                const pUrl = buildTileUrl({
                  kind: curLayer,
                  z: pLevel,
                  x: tx >> 1,
                  y: ty >> 1,
                  frame,
                  lame: propsRef.current.lame,
                });
                const pTile = tileCacheRef.current.get(pUrl);
                if (pTile && pTile.ready) {
                  const pSrc = getRenderableCanvas(pTile);
                  const pw = pSrc instanceof HTMLImageElement ? pSrc.naturalWidth || TILE_PX : pSrc.width;
                  const ph = pSrc instanceof HTMLImageElement ? pSrc.naturalHeight || TILE_PX : pSrc.height;
                  drawClippedWorldTile(
                    ctx,
                    pSrc,
                    wx,
                    wy,
                    tileWorld,
                    (tx & 1) * (pw / 2),
                    (ty & 1) * (ph / 2),
                    pw / 2,
                    ph / 2,
                    leftWorld,
                    topWorld,
                    viewWorldW,
                    viewWorldH,
                    scale,
                  );
                } else if (baseTile.ready) {
                  const z0Src = getRenderableCanvas(baseTile);
                  const zw = z0Src instanceof HTMLImageElement ? z0Src.naturalWidth || TILE_PX : z0Src.width;
                  const zh = z0Src instanceof HTMLImageElement ? z0Src.naturalHeight || TILE_PX : z0Src.height;
                  const factor = 1 << level;
                  drawClippedWorldTile(
                    ctx,
                    z0Src,
                    wx,
                    wy,
                    tileWorld,
                    (tx * zw) / factor,
                    (ty * zh) / factor,
                    zw / factor,
                    zh / factor,
                    leftWorld,
                    topWorld,
                    viewWorldW,
                    viewWorldH,
                    scale,
                  );
                }
              }
            }
          }
        }
      } else if (level === 0) {
        if (baseTile.ready) {
          const overlay = getRenderableOverlay(baseTile);
          if (overlay) {
            drawClippedWorldTile(
              ctx,
              overlay,
              0,
              0,
              WORLD_SIZE,
              0,
              0,
              overlay.width,
              overlay.height,
              leftWorld,
              topWorld,
              viewWorldW,
              viewWorldH,
              scale,
            );
          }
        } else if (!baseTile.failed) {
          loadingNow++;
        }
      } else {
        // Draw each tile's semi-transparent overlay strictly once (no z=0 double-blending)
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const tile = ensureTile(curLayer, level, tx, ty, frame);
            const wx = tx * tileWorld;
            const wy = ty * tileWorld;

            if (tile.ready && tile.raw) {
              const overlay = getRenderableOverlay(tile);
              if (overlay) {
                drawClippedWorldTile(
                  ctx,
                  overlay,
                  wx,
                  wy,
                  tileWorld,
                  0,
                  0,
                  overlay.width,
                  overlay.height,
                  leftWorld,
                  topWorld,
                  viewWorldW,
                  viewWorldH,
                  scale,
                );
              }
            } else if (!tile.failed) {
              loadingNow++;
              const pLevel = level - 1;
              const pUrl = buildTileUrl({
                kind: curLayer,
                z: pLevel,
                x: tx >> 1,
                y: ty >> 1,
                frame,
                lame: propsRef.current.lame,
              });
              const pTile = tileCacheRef.current.get(pUrl);
              const pOverlay = pTile && pTile.ready ? getRenderableOverlay(pTile) : null;
              if (pOverlay) {
                const subW = pOverlay.width / 2;
                const subH = pOverlay.height / 2;
                drawClippedWorldTile(
                  ctx,
                  pOverlay,
                  wx,
                  wy,
                  tileWorld,
                  (tx & 1) * subW,
                  (ty & 1) * subH,
                  subW,
                  subH,
                  leftWorld,
                  topWorld,
                  viewWorldW,
                  viewWorldH,
                  scale,
                );
              } else if (baseTile.ready) {
                const z0Overlay = getRenderableOverlay(baseTile);
                if (z0Overlay) {
                  const factor = 1 << level;
                  const subW = z0Overlay.width / factor;
                  const subH = z0Overlay.height / factor;
                  drawClippedWorldTile(
                    ctx,
                    z0Overlay,
                    wx,
                    wy,
                    tileWorld,
                    tx * subW,
                    ty * subH,
                    subW,
                    subH,
                    leftWorld,
                    topWorld,
                    viewWorldW,
                    viewWorldH,
                    scale,
                  );
                }
              }
            }
          }
        }
      }

      if (hasRelief) {
        ctx.save();
        if (!isDark) {
          ctx.globalCompositeOperation = "multiply";
          ctx.globalAlpha = 0.55;
        }
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const rTile = ensureTile("relief", level, tx, ty);
            if (rTile.ready) {
              const rSrc = getRenderableRelief(rTile);
              const rw = rSrc instanceof HTMLImageElement ? rSrc.naturalWidth || TILE_PX : rSrc.width;
              const rh = rSrc instanceof HTMLImageElement ? rSrc.naturalHeight || TILE_PX : rSrc.height;
              drawClippedWorldTile(
                ctx,
                rSrc,
                tx * tileWorld,
                ty * tileWorld,
                tileWorld,
                0,
                0,
                rw,
                rh,
                leftWorld,
                topWorld,
                viewWorldW,
                viewWorldH,
                scale,
              );
            }
          }
        }
        ctx.restore();
      }

      if (hasFoudre) {
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const fTile = ensureTile("foudre", level, tx, ty, frame);
            if (fTile.ready) {
              const fw = fTile.img.naturalWidth || TILE_PX;
              const fh = fTile.img.naturalHeight || TILE_PX;
              drawClippedWorldTile(
                ctx,
                fTile.img,
                tx * tileWorld,
                ty * tileWorld,
                tileWorld,
                0,
                0,
                fw,
                fh,
                leftWorld,
                topWorld,
                viewWorldW,
                viewWorldH,
                scale,
              );
            }
          }
        }
      }
    }

    // Subtle tactical coordinate grid
    if (hasGrid) {
      const gridColor =
        curTheme === "red"
          ? "rgba(255, 34, 24, 0.14)"
          : curTheme === "mono"
            ? "rgba(220, 220, 220, 0.12)"
            : curTheme === "modern"
              ? "rgba(213, 180, 101, 0.12)"
              : "rgba(240, 135, 36, 0.14)";
      const labelColor =
        curTheme === "red"
          ? "rgba(255, 110, 96, 0.48)"
          : curTheme === "mono"
            ? "rgba(220, 220, 220, 0.45)"
            : "rgba(240, 135, 36, 0.48)";

      const gridSteps = [16, 32, 64, 128, 256, 512, 1024, 2048];
      const step = gridSteps.find((s) => s * scale >= 130) ?? 2048;
      const decimals = step <= 64 ? 3 : step <= 256 ? 2 : 1;
      ctx.save();
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.font = '10px "Share Tech Mono", monospace';
      ctx.fillStyle = labelColor;

      const startX = Math.floor(Math.max(0, leftWorld) / step) * step;
      const endX = Math.min(WORLD_SIZE, leftWorld + viewWorldW);
      for (let wx = startX; wx <= endX; wx += step) {
        const sx = Math.round(toScreenX(wx)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, sz.h);
        ctx.stroke();
        const { lon } = worldToLatLon(wx, cam.offsetY);
        ctx.fillText(`${Math.abs(lon).toFixed(decimals)}°${lon >= 0 ? "E" : "W"}`, sx + 3, 76);
      }

      const startY = Math.floor(Math.max(0, topWorld) / step) * step;
      const endY = Math.min(WORLD_SIZE, topWorld + viewWorldH);
      for (let wy = startY; wy <= endY; wy += step) {
        const sy = Math.round(toScreenY(wy)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(sz.w, sy);
        ctx.stroke();
        const { lat } = worldToLatLon(cam.offsetX, wy);
        ctx.fillText(`${lat.toFixed(decimals)}°N`, 14, sy - 4);
      }
      ctx.restore();
    }

    // Crisp city labels
    if (hasCities && citiesRef.current.length > 0) {
      ctx.save();
      ctx.font = '700 11.5px "Share Tech Mono", monospace';
      const labelColor =
        curTheme === "red"
          ? "#ffdfd9"
          : curTheme === "mono"
            ? "#f6f6f6"
            : "#fff4e8";
      const dotColor =
        curTheme === "red"
          ? "#ff3b2f"
          : curTheme === "mono"
            ? "#f2f2f2"
            : "#ffaa48";

      for (const city of citiesRef.current) {
        const sx = toScreenX(city.x * 16);
        const sy = toScreenY(city.y * 16);
        if (sx < -40 || sy < -20 || sx > sz.w + 40 || sy > sz.h + 20) continue;

        ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
        ctx.fillRect(sx - 3.5, sy - 3.5, 7, 7);
        ctx.fillStyle = dotColor;
        ctx.fillRect(sx - 2, sy - 2, 4, 4);

        const label = city.n.toUpperCase();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = isDark ? "rgba(6, 4, 5, 0.92)" : "rgba(255, 255, 255, 0.9)";
        ctx.strokeText(label, sx + 7, sy + 4);
        ctx.fillStyle = isDark ? labelColor : "#111111";
        ctx.fillText(label, sx + 7, sy + 4);
      }
      ctx.restore();
    }

    // Ground rain-gauge stations overlay (decluttered, prioritizing wet & official gauges)
    if (hasStations && stationList.length > 0) {
      ctx.save();
      ctx.font = '700 10.5px "Share Tech Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const occupied = new Set<string>();
      const cellW = 46;
      const cellH = 22;

      const sorted = [...stationList].sort((a, b) => {
        if (b.valueMm !== a.valueMm) return b.valueMm - a.valueMm;
        return a.type - b.type;
      });

      for (const st of sorted) {
        if (st.valueMm === 0 && cam.zoom < 1.8) continue;
        const sx = toScreenX(st.x * 16);
        const sy = toScreenY(st.y * 16);
        if (sx < 10 || sy < 66 || sx > sz.w - 10 || sy > sz.h - 20) continue;

        const key = `${Math.floor(sx / cellW)}:${Math.floor(sy / cellH)}`;
        if (occupied.has(key)) continue;
        occupied.add(key);

        const text = st.valueMm >= 10 ? st.valueMm.toFixed(0) : st.valueMm.toFixed(1);
        const pillW = Math.max(28, text.length * 7 + 10);
        const pillH = 16;
        const borderColor = st.valueMm > 0 ? getAccumulationColor(st.valueMm) : "rgba(180,180,190,0.45)";

        ctx.fillStyle = isDark ? "rgba(6, 4, 5, 0.88)" : "rgba(255, 255, 255, 0.92)";
        ctx.fillRect(sx - pillW / 2, sy - pillH / 2, pillW, pillH);
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = st.type <= 2 ? 1.5 : 1;
        ctx.strokeRect(sx - pillW / 2, sy - pillH / 2, pillW, pillH);
        ctx.fillStyle = st.valueMm > 0 ? borderColor : isDark ? "rgba(220,220,225,0.72)" : "#333333";
        ctx.fillText(text, sx, sy + 0.5);
      }
      ctx.restore();
    }

    // Pinned HD (z4) target reticle
    if (pin) {
      const px = toScreenX(pin.worldX);
      const py = toScreenY(pin.worldY);
      const accent =
        curTheme === "red" ? "#ff3b2f" : curTheme === "mono" ? "#ffffff" : "#f08724";
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      // Outer crosshair circle
      ctx.beginPath();
      ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.stroke();
      // Rotating diamond
      ctx.beginPath();
      ctx.moveTo(px, py - 20);
      ctx.lineTo(px + 20, py);
      ctx.lineTo(px, py + 20);
      ctx.lineTo(px - 20, py);
      ctx.closePath();
      ctx.stroke();
      // Center dot
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Badge tag
      ctx.font = '700 10px "Share Tech Mono", monospace';
      const tag = "HD Z4";
      const tw = 42;
      ctx.fillStyle = "rgba(6, 4, 5, 0.9)";
      ctx.fillRect(px + 18, py - 22, tw, 15);
      ctx.strokeRect(px + 18, py - 22, tw, 15);
      ctx.fillStyle = accent;
      ctx.fillText(tag, px + 23, py - 11);
      ctx.restore();
    }

    ctx.restore();
    setPendingCount(loadingNow);
  };

  useEffect(() => {
    scheduleDraw();
  }, [
    currentFrame,
    layer,
    lame,
    basemap,
    nervDark,
    showFoudre,
    showCities,
    showStations,
    stations,
    pinnedPoint,
    showRelief,
    showGrid,
    theme,
    camera,
    size,
    scheduleDraw,
  ]);

  const sampleProbeAt = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const frame = propsRef.current.currentFrame;
      if (!rect || !frame) return;
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const scale = getWorldScale(camera.zoom, size.w, size.h);
      const wx = camera.offsetX + (sx - size.w / 2) / scale;
      const wy = camera.offsetY + (sy - size.h / 2) / scale;

      if (wx < 0 || wy < 0 || wx >= WORLD_SIZE || wy >= WORLD_SIZE) {
        onProbeChange(null);
        return;
      }

      const { lat, lon } = worldToLatLon(wx, wy);

      let nearestCity: string | null = null;
      let nearestDistKm: number | null = null;
      for (const c of citiesRef.current) {
        const cl = worldToLatLon(c.x * 16, c.y * 16);
        const dist = haversineKm(lat, lon, cl.lat, cl.lon);
        if (nearestDistKm === null || dist < nearestDistKm) {
          nearestDistKm = dist;
          nearestCity = c.n;
        }
      }

      let sampled: ReturnType<typeof sampleRadarPixelWithNeighborhood> | null = null;
      const maxCheckLevel = getTileLevelForZoom(camera.zoom);
      for (let lvl = maxCheckLevel; lvl >= 0; lvl--) {
        const tw = TILE_PX << (MAX_ZOOM_LEVEL - lvl);
        const tx = Math.floor(wx / tw);
        const ty = Math.floor(wy / tw);
        const url = buildTileUrl({ kind: layer, z: lvl, x: tx, y: ty, frame, lame });
        const tile = tileCacheRef.current.get(url);
        if (tile && tile.ready && tile.raw) {
          const px = Math.max(0, Math.min(tile.raw.width - 1, Math.floor(((wx - tx * tw) / tw) * tile.raw.width)));
          const py = Math.max(0, Math.min(tile.raw.height - 1, Math.floor(((wy - ty * tw) / tw) * tile.raw.height)));
          sampled = sampleRadarPixelWithNeighborhood(
            tile.raw.imageData.data,
            tile.raw.width,
            tile.raw.height,
            px,
            py,
            layer,
          );
          break;
        }
      }

      const nearestStation = propsRef.current.showStations
        ? findNearestStation(lat, lon, propsRef.current.stations)
        : null;

      onProbeChange({
        lat,
        lon,
        worldX: wx,
        worldY: wy,
        nearestCity,
        nearestDistKm,
        nearestStation,
        insideCoverage: sampled?.insideCoverage ?? true,
        hasEcho: sampled?.hasEcho ?? false,
        value: sampled?.value ?? null,
        dbz: sampled?.dbz ?? null,
        unit: sampled?.unit ?? (layer === "lame" ? "mm" : "mm/h"),
        categoryCode: sampled?.categoryCode ?? "loading",
        precipKind: sampled?.precipKind ?? "none",
        colorHex: sampled?.colorHex ?? null,
        binIndex: sampled?.binIndex ?? -1,
        sampledFromNeighbor: sampled?.sampledFromNeighbor ?? false,
      });
    },
    [camera, size, layer, lame, onProbeChange],
  );

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const cam = propsRef.current.camera;
      const sz = propsRef.current.size;

      const oldScale = getWorldScale(cam.zoom, sz.w, sz.h);
      const worldX = cam.offsetX + (mx - sz.w / 2) / oldScale;
      const worldY = cam.offsetY + (my - sz.h / 2) / oldScale;

      const delta =
        Math.abs(e.deltaY) < 40
          ? Math.max(-0.45, Math.min(0.45, -e.deltaY * 0.015))
          : e.deltaY < 0
            ? 0.45
            : -0.45;
      const nextZoom = Math.max(0, Math.min(MAX_CAMERA_ZOOM, cam.zoom + delta));
      const newScale = getWorldScale(nextZoom, sz.w, sz.h);

      const nextOffsetX = Math.max(0, Math.min(WORLD_SIZE, worldX - (mx - sz.w / 2) / newScale));
      const nextOffsetY = Math.max(0, Math.min(WORLD_SIZE, worldY - (my - sz.h / 2) / newScale));
      onCameraChange({ offsetX: nextOffsetX, offsetY: nextOffsetY, zoom: nextZoom });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onCameraChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startOffsetX: camera.offsetX,
      startOffsetY: camera.offsetY,
      movedPx: 0,
      pointerId: e.pointerId,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active && dragRef.current.pointerId === e.pointerId) {
      const scale = getWorldScale(camera.zoom, size.w, size.h);
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      dragRef.current.movedPx = Math.max(dragRef.current.movedPx, Math.hypot(dx, dy));
      if (dragRef.current.movedPx >= 5) {
        onCameraChange({
          offsetX: Math.max(0, Math.min(WORLD_SIZE, dragRef.current.startOffsetX - dx / scale)),
          offsetY: Math.max(0, Math.min(WORLD_SIZE, dragRef.current.startOffsetY - dy / scale)),
          zoom: camera.zoom,
        });
      }
      return;
    }
    sampleProbeAt(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      const wasClick = dragRef.current.movedPx < 5;
      dragRef.current.active = false;
      setIsDragging(false);

      if (wasClick) {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (rect) {
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const scale = getWorldScale(camera.zoom, size.w, size.h);
          const wx = camera.offsetX + (sx - size.w / 2) / scale;
          const wy = camera.offsetY + (sy - size.h / 2) / scale;
          if (wx >= 0 && wy >= 0 && wx < WORLD_SIZE && wy < WORLD_SIZE) {
            const { lat, lon } = worldToLatLon(wx, wy);
            let nearestCity: string | null = null;
            let nearestDistKm: number | null = null;
            for (const c of citiesRef.current) {
              const cl = worldToLatLon(c.x * 16, c.y * 16);
              const dist = haversineKm(lat, lon, cl.lat, cl.lon);
              if (nearestDistKm === null || dist < nearestDistKm) {
                nearestDistKm = dist;
                nearestCity = c.n;
              }
            }
            onPinPoint({ worldX: wx, worldY: wy, lat, lon, nearestCity, nearestDistKm });
          } else {
            onPinPoint(null);
          }
        }
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const oldScale = getWorldScale(camera.zoom, size.w, size.h);
    const wx = camera.offsetX + (mx - size.w / 2) / oldScale;
    const wy = camera.offsetY + (my - size.h / 2) / oldScale;
    onCameraChange({
      offsetX: Math.max(0, Math.min(WORLD_SIZE, wx)),
      offsetY: Math.max(0, Math.min(WORLD_SIZE, wy)),
      zoom: Math.min(MAX_CAMERA_ZOOM, camera.zoom + 1.0),
    });
  };

  const layerTitle = useMemo(() => {
    if (layer === "snow") return t.hudTitleSnow;
    if (layer === "lame") {
      const map: Record<LameType, string> = {
        "5": t.hudTitleLame5,
        "1": t.hudTitleLame1,
        "3": t.hudTitleLame3,
        "2": t.hudTitleLame2,
        "6": t.hudTitleLame6,
        "7": t.hudTitleLame7,
        "4": t.hudTitleLame4,
      };
      return map[lame];
    }
    return t.hudTitleRain;
  }, [layer, lame, t]);

  const activeBasemapZ = useMemo(() => {
    if (basemap === "radar") return null;
    const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    return getBasemapZoomForView(
      camera.offsetX,
      camera.offsetY,
      getWorldScale(camera.zoom, size.w, size.h),
      dpr,
      basemap,
    );
  }, [basemap, camera.offsetX, camera.offsetY, camera.zoom, size.w, size.h]);

  return (
    <>
      <div className="oracle-viewport-layer">
        <canvas
          ref={canvasRef}
          className={`oracle-canvas ${isDragging ? "is-dragging" : ""}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => onProbeChange(null)}
          onDoubleClick={handleDoubleClick}
        />
      </div>

      {/* Tactical corner reticle brackets */}
      <div className="oracle-corner oracle-corner-tl" aria-hidden="true" />
      <div className="oracle-corner oracle-corner-tr" aria-hidden="true" />
      <div className="oracle-corner oracle-corner-bl" aria-hidden="true" />
      <div className="oracle-corner oracle-corner-br" aria-hidden="true" />

      {/* Top-Left translucent frame readout */}
      <div className={`oracle-map-hud-tl oracle-glass ${leftOpen ? "" : "is-left-collapsed"}`}>
        <span className="oracle-hud-kicker">
          {mode === "live" ? t.hudLivePrefix : t.hudArchivePrefix}
          {layerTitle}
        </span>
        <span className="oracle-hud-time">
          {currentFrame ? currentFrame.timeLocalShort : "--:--"}
        </span>
        <span className="oracle-hud-date">
          {currentFrame
            ? `${formatFrameDate(currentFrame.unixTime, currentFrame.dateLongFr)} · ${currentFrame.timeUtcShort}Z`
            : t.hudInit}
        </span>
      </div>

      {/* Live cursor hover pill */}
      {hoverProbe && hoverProbe.insideCoverage && (
        <div className="oracle-hover-pill oracle-glass">
          {hoverProbe.colorHex && (
            <span className="oracle-hover-swatch" style={{ background: hoverProbe.colorHex }} />
          )}
          <strong>
            {hoverProbe.hasEcho && hoverProbe.value !== null
              ? `${hoverProbe.value} ${hoverProbe.unit}${hoverProbe.dbz ? ` (${hoverProbe.dbz} dBZ)` : ""}`
              : t.probeDry}
          </strong>
          <span style={{ color: "var(--eu-muted)" }}>
            {hoverProbe.lat.toFixed(camera.zoom >= 5 ? 4 : 2)}°N{" "}
            {Math.abs(hoverProbe.lon).toFixed(camera.zoom >= 5 ? 4 : 2)}°
            {hoverProbe.lon >= 0 ? "E" : "W"}
          </span>
        </div>
      )}

      {/* Top-Right icon-only zoom controls */}
      <div className={`oracle-map-hud-tr ${rightOpen ? "" : "is-right-collapsed"}`}>
        <div className="oracle-zoom-stack">
          <button
            type="button"
            className="oracle-icon-only-btn oracle-glass"
            aria-label={t.tooltipZoomIn}
            title={t.tooltipZoomIn}
            disabled={camera.zoom >= MAX_CAMERA_ZOOM}
            onClick={() =>
              onCameraChange({ ...camera, zoom: Math.min(MAX_CAMERA_ZOOM, camera.zoom + 0.65) })
            }
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            className="oracle-icon-only-btn oracle-glass"
            aria-label={t.tooltipZoomOut}
            title={t.tooltipZoomOut}
            disabled={camera.zoom <= 0}
            onClick={() => onCameraChange({ ...camera, zoom: Math.max(0, camera.zoom - 0.65) })}
          >
            <Minus size={16} />
          </button>
          <button
            type="button"
            className="oracle-icon-only-btn oracle-glass"
            aria-label={t.tooltipResetView}
            title={t.tooltipResetView}
            onClick={onResetView}
          >
            <RotateCcw size={15} />
          </button>
        </div>
        <div className="oracle-zoom-badge oracle-glass">
          {activeBasemapZ !== null
            ? `MAP Z${activeBasemapZ} · RADAR Z${getTileLevelForZoom(camera.zoom)}`
            : `RADAR Z${getTileLevelForZoom(camera.zoom)} · ${camera.zoom.toFixed(1)}`}
        </div>
        {basemap !== "radar" && (
          <div className="oracle-basemap-badge oracle-glass">
            {basemap === "ign"
              ? t.creditIgn
              : basemap === "ortho"
                ? t.creditOrtho
                : t.creditOpenTopo}
          </div>
        )}
      </div>

      {/* Loading / error floating banner */}
      {error && (
        <div className="oracle-viewport-banner oracle-glass is-error">
          {t.bannerErrorPrefix}
          {error}
        </div>
      )}
      {!error && pendingCount > 0 && (
        <div className="oracle-viewport-banner oracle-glass">
          {t.bannerAcquiring} ({pendingCount})
        </div>
      )}
    </>
  );
}
