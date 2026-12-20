import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import {
  MAX_ZOOM_LEVEL,
  TILE_PX,
  WORLD_SIZE,
  buildTileUrl,
  classifyRadarPixel,
  fetchCities,
  haversineKm,
  worldToLatLon,
  type DataMode,
  type EvaThemeMode,
  type FrameTelemetry,
  type LameType,
  type PrecipLayer,
  type ProbeReading,
  type RadarCity,
  type RadarFrame,
} from "../lib/meteociel";
import {
  analyzeOverviewTile,
  buildNervDarkTile,
  buildNervRoadsOverlay,
  extractRawTileBuffer,
  type RawTileBuffer,
} from "../lib/tileProcessor";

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
  nervDark: boolean;
  showFoudre: boolean;
  showCities: boolean;
  layerMask: string; // "${relief}${rivers}${roads}"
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
  onFrameLoaded: (ts: string, telemetry?: FrameTelemetry) => void;
}

interface CachedTile {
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

export function RadarViewport({
  frames,
  currentIndex,
  mode,
  layer,
  lame,
  nervDark,
  showFoudre,
  showCities,
  layerMask,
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
  onFrameLoaded,
}: RadarViewportProps) {
  const { t, formatFrameDate } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tileCacheRef = useRef<Map<string, CachedTile>>(new Map());
  const foudreCacheRef = useRef<Map<string, CachedTile>>(new Map());
  const roadsCacheRef = useRef<Map<string, CachedTile>>(new Map());
  const citiesRef = useRef<RadarCity[]>([]);
  const cityFetchTimerRef = useRef<number | null>(null);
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
    pointerId: -1,
  });

  const currentFrame = frames[currentIndex] || null;
  const propsRef = useRef({
    frames,
    currentIndex,
    currentFrame,
    layer,
    lame,
    nervDark,
    showFoudre,
    showCities,
    layerMask,
    showGrid,
    theme,
    camera,
    size,
    onFrameLoaded,
  });
  propsRef.current = {
    frames,
    currentIndex,
    currentFrame,
    layer,
    lame,
    nervDark,
    showFoudre,
    showCities,
    layerMask,
    showGrid,
    theme,
    camera,
    size,
    onFrameLoaded,
  };

  useEffect(() => {
    const onResize = () => {
      setSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const scheduleDraw = useCallback(() => {
    if (drawRequestedRef.current !== null) return;
    drawRequestedRef.current = window.requestAnimationFrame(() => {
      drawRequestedRef.current = null;
      drawRef.current();
    });
  }, []);

  const pruneCache = (map: Map<string, CachedTile>, maxEntries: number) => {
    if (map.size <= maxEntries) return;
    const overflow = map.size - maxEntries;
    const keys = map.keys();
    for (let i = 0; i < overflow; i++) {
      const k = keys.next().value;
      if (k !== undefined) map.delete(k);
    }
  };

  const ensureTile = useCallback(
    (
      kind: "radar" | "snow" | "lame" | "foudre" | "roads",
      z: number,
      x: number,
      y: number,
      frame?: RadarFrame,
      overrideLayer?: string,
    ): CachedTile => {
      const map =
        kind === "roads"
          ? roadsCacheRef.current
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
        layer: overrideLayer ?? propsRef.current.layerMask,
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
        ready: false,
        failed: false,
      };
      map.set(url, entry);
      pruneCache(map, kind === "roads" ? 120 : 280);

      img.onload = () => {
        entry.ready = true;
        if (kind !== "foudre") {
          try {
            entry.raw = extractRawTileBuffer(img);
            if (frame && z === 0 && x === 0 && y === 0 && kind !== "roads") {
              const tel = analyzeOverviewTile(entry.raw, frame.ts, propsRef.current.layer);
              propsRef.current.onFrameLoaded(frame.ts, tel);
            } else if (frame && kind !== "roads") {
              propsRef.current.onFrameLoaded(frame.ts);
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
    [scheduleDraw],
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
      nervDark: isDark,
      showFoudre: hasFoudre,
      showCities: hasCities,
      layerMask: mask,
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

    ctx.fillStyle = isDark
      ? curTheme === "red"
        ? "#0a0304"
        : curTheme === "modern" || curTheme === "mono"
          ? "#0d0d11"
          : "#090506"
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

    const getRenderableCanvas = (tile: CachedTile): HTMLCanvasElement | HTMLImageElement => {
      if (!isDark || !tile.raw) return tile.img;
      let dark = tile.darkByTheme[curTheme];
      if (!dark) {
        dark = buildNervDarkTile(tile.raw, curTheme, curLayer);
        tile.darkByTheme[curTheme] = dark;
      }
      return dark;
    };

    const getRenderableRoads = (tile: CachedTile): HTMLCanvasElement | HTMLImageElement => {
      if (!isDark || !tile.raw) return tile.img;
      let dark = tile.darkByTheme[curTheme];
      if (!dark) {
        dark = buildNervRoadsOverlay(tile.raw, curTheme);
        tile.darkByTheme[curTheme] = dark;
      }
      return dark;
    };

    let loadingNow = 0;

    if (frame) {
      const baseTile = ensureTile(curLayer, 0, 0, 0, frame);
      if (baseTile.ready) {
        ctx.drawImage(
          getRenderableCanvas(baseTile),
          toScreenX(0),
          toScreenY(0),
          WORLD_SIZE * scale,
          WORLD_SIZE * scale,
        );
      } else if (!baseTile.failed) {
        loadingNow++;
      }

      if (level > 0) {
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const tile = ensureTile(curLayer, level, tx, ty, frame);
            if (tile.ready) {
              const wx = tx * tileWorld;
              const wy = ty * tileWorld;
              const x0 = Math.round(toScreenX(wx));
              const y0 = Math.round(toScreenY(wy));
              const x1 = Math.round(toScreenX(wx + tileWorld));
              const y1 = Math.round(toScreenY(wy + tileWorld));
              ctx.drawImage(getRenderableCanvas(tile), x0, y0, x1 - x0, y1 - y0);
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
                const subX = (tx & 1) * (TILE_PX / 2);
                const subY = (ty & 1) * (TILE_PX / 2);
                const wx = tx * tileWorld;
                const wy = ty * tileWorld;
                const x0 = Math.round(toScreenX(wx));
                const y0 = Math.round(toScreenY(wy));
                const x1 = Math.round(toScreenX(wx + tileWorld));
                const y1 = Math.round(toScreenY(wy + tileWorld));
                ctx.drawImage(
                  getRenderableCanvas(pTile),
                  subX,
                  subY,
                  TILE_PX / 2,
                  TILE_PX / 2,
                  x0,
                  y0,
                  x1 - x0,
                  y1 - y0,
                );
              }
            }
          }
        }
      }

      if (mask !== "000") {
        ctx.save();
        if (!isDark) {
          ctx.globalCompositeOperation = "multiply";
          ctx.globalAlpha = 0.55;
        }
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const rTile = ensureTile("roads", level, tx, ty, undefined, mask);
            if (rTile.ready) {
              const wx = tx * tileWorld;
              const wy = ty * tileWorld;
              const x0 = Math.round(toScreenX(wx));
              const y0 = Math.round(toScreenY(wy));
              const x1 = Math.round(toScreenX(wx + tileWorld));
              const y1 = Math.round(toScreenY(wy + tileWorld));
              ctx.drawImage(getRenderableRoads(rTile), x0, y0, x1 - x0, y1 - y0);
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
              const wx = tx * tileWorld;
              const wy = ty * tileWorld;
              const x0 = Math.round(toScreenX(wx));
              const y0 = Math.round(toScreenY(wy));
              const x1 = Math.round(toScreenX(wx + tileWorld));
              const y1 = Math.round(toScreenY(wy + tileWorld));
              ctx.drawImage(fTile.img, x0, y0, x1 - x0, y1 - y0);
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

      const step = level >= 3 ? 512 : level >= 2 ? 1024 : 2048;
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
        ctx.fillText(`${Math.abs(lon).toFixed(1)}°${lon >= 0 ? "E" : "W"}`, sx + 3, 76);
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
        ctx.fillText(`${lat.toFixed(1)}°N`, 14, sy - 4);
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

    ctx.restore();
    setPendingCount(loadingNow);
  };

  useEffect(() => {
    scheduleDraw();
  }, [
    currentFrame,
    layer,
    lame,
    nervDark,
    showFoudre,
    showCities,
    layerMask,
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

      let sampled: ReturnType<typeof classifyRadarPixel> | null = null;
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
          const i = (py * tile.raw.width + px) * 4;
          const d = tile.raw.imageData.data;
          sampled = classifyRadarPixel(d[i], d[i + 1], d[i + 2], layer);
          break;
        }
      }

      onProbeChange({
        lat,
        lon,
        worldX: wx,
        worldY: wy,
        nearestCity,
        nearestDistKm,
        insideCoverage: sampled?.insideCoverage ?? true,
        hasEcho: sampled?.hasEcho ?? false,
        value: sampled?.value ?? null,
        dbz: sampled?.dbz ?? null,
        unit: sampled?.unit ?? (layer === "lame" ? "mm" : "mm/h"),
        categoryCode: sampled?.categoryCode ?? "loading",
        precipKind: sampled?.precipKind ?? "none",
        colorHex: sampled?.colorHex ?? null,
        binIndex: sampled?.binIndex ?? -1,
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

      const delta = e.deltaY < 0 ? 0.35 : -0.35;
      const nextZoom = Math.max(0, Math.min(4.4, cam.zoom + delta));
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
      pointerId: e.pointerId,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active && dragRef.current.pointerId === e.pointerId) {
      const scale = getWorldScale(camera.zoom, size.w, size.h);
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      onCameraChange({
        offsetX: Math.max(0, Math.min(WORLD_SIZE, dragRef.current.startOffsetX - dx / scale)),
        offsetY: Math.max(0, Math.min(WORLD_SIZE, dragRef.current.startOffsetY - dy / scale)),
        zoom: camera.zoom,
      });
      return;
    }
    sampleProbeAt(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      setIsDragging(false);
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
      zoom: Math.min(4.4, camera.zoom + 0.85),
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
            {hoverProbe.lat.toFixed(2)}°N {Math.abs(hoverProbe.lon).toFixed(2)}°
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
            onClick={() => onCameraChange({ ...camera, zoom: Math.min(4.4, camera.zoom + 0.5) })}
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            className="oracle-icon-only-btn oracle-glass"
            aria-label={t.tooltipZoomOut}
            title={t.tooltipZoomOut}
            onClick={() => onCameraChange({ ...camera, zoom: Math.max(0, camera.zoom - 0.5) })}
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
          Z{getTileLevelForZoom(camera.zoom)} · {camera.zoom.toFixed(1)}×
        </div>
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
