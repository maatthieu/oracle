import { useEffect, useMemo, useRef, useState } from "react";
import {
  TILE_PX,
  WORLD_SIZE,
  buildTileUrl,
  type CategoryCode,
  type LameType,
  type PinnedPoint,
  type PrecipLayer,
  type RadarFrame,
} from "../lib/meteociel";
import {
  extractRawTileBuffer,
  sampleRadarPixelWithNeighborhood,
  type RawTileBuffer,
} from "../lib/tileProcessor";

export interface HdPointSample {
  ts: string;
  time: string;
  value: number;
  dbz: number | null;
  categoryCode: CategoryCode;
  colorHex: string | null;
  sampledFromNeighbor: boolean;
  sourceZoom: 4 | 0;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
}

export function usePinnedPointHd(params: {
  pinnedPoint: PinnedPoint | null;
  frames: RadarFrame[];
  currentIndex: number;
  layer: PrecipLayer;
  lame: LameType;
}) {
  const { pinnedPoint, frames, currentIndex, layer, lame } = params;
  const rawCacheRef = useRef<Map<string, RawTileBuffer>>(new Map());
  const [samplesByTs, setSamplesByTs] = useState<Record<string, HdPointSample>>({});
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!pinnedPoint || frames.length === 0) {
      setSamplesByTs({});
      setIsLoading(false);
      return;
    }

    const wx = Math.max(0, Math.min(WORLD_SIZE - 1, pinnedPoint.worldX));
    const wy = Math.max(0, Math.min(WORLD_SIZE - 1, pinnedPoint.worldY));
    const tx4 = Math.floor(wx / TILE_PX);
    const ty4 = Math.floor(wy / TILE_PX);
    const px4 = Math.floor(wx % TILE_PX);
    const py4 = Math.floor(wy % TILE_PX);

    // Fallback coordinates on zoom 0 (768x768 covering 12288x12288)
    const px0 = Math.floor((wx / WORLD_SIZE) * TILE_PX);
    const py0 = Math.floor((wy / WORLD_SIZE) * TILE_PX);

    let cancelled = false;
    setSamplesByTs({});
    setIsLoading(true);

    // Prioritize current frame and nearest neighbors first
    const queue = frames
      .map((f, idx) => ({ f, dist: Math.abs(idx - currentIndex) }))
      .sort((a, b) => a.dist - b.dist)
      .map((item) => item.f);

    let completed = 0;
    const total = queue.length;

    const getRawTile = async (url: string): Promise<RawTileBuffer> => {
      const cached = rawCacheRef.current.get(url);
      if (cached) return cached;
      const img = await loadImage(url);
      const raw = extractRawTileBuffer(img);
      const cache = rawCacheRef.current;
      cache.set(url, raw);
      if (cache.size > 160) {
        const oldest = cache.keys().next().value;
        if (oldest !== undefined) cache.delete(oldest);
      }
      return raw;
    };

    const sampleFrame = async (frame: RadarFrame): Promise<HdPointSample | null> => {
      const urlZ4 = buildTileUrl({ kind: layer, z: 4, x: tx4, y: ty4, frame, lame });
      try {
        const raw = await getRawTile(urlZ4);
        const cls = sampleRadarPixelWithNeighborhood(
          raw.imageData.data,
          raw.width,
          raw.height,
          px4,
          py4,
          layer,
        );
        return {
          ts: frame.ts,
          time: frame.timeLocalShort,
          value: cls.value ?? 0,
          dbz: cls.dbz,
          categoryCode: cls.categoryCode,
          colorHex: cls.colorHex,
          sampledFromNeighbor: cls.sampledFromNeighbor,
          sourceZoom: 4,
        };
      } catch {
        // Fallback to zoom 0 if z4 tile is unavailable (e.g. older archive)
        try {
          const urlZ0 = buildTileUrl({ kind: layer, z: 0, x: 0, y: 0, frame, lame });
          const raw = await getRawTile(urlZ0);
          const cls = sampleRadarPixelWithNeighborhood(
            raw.imageData.data,
            raw.width,
            raw.height,
            px0,
            py0,
            layer,
          );
          return {
            ts: frame.ts,
            time: frame.timeLocalShort,
            value: cls.value ?? 0,
            dbz: cls.dbz,
            categoryCode: cls.categoryCode,
            colorHex: cls.colorHex,
            sampledFromNeighbor: cls.sampledFromNeighbor,
            sourceZoom: 0,
          };
        } catch {
          return null;
        }
      }
    };

    // Throttle concurrency to 4 simultaneous tile loads to respect upstream rate limits
    let cursor = 0;
    const worker = async () => {
      while (!cancelled) {
        const idx = cursor++;
        if (idx >= queue.length) break;
        const frame = queue[idx];
        const sample = await sampleFrame(frame);
        if (cancelled) return;
        if (sample) {
          setSamplesByTs((prev) => ({ ...prev, [frame.ts]: sample }));
        }
        completed++;
        if (completed >= total) {
          setIsLoading(false);
        }
      }
    };

    const workers = Array.from({ length: Math.min(4, queue.length) }, () => worker());
    void Promise.all(workers).finally(() => {
      if (!cancelled) setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [
    pinnedPoint?.worldX,
    pinnedPoint?.worldY,
    frames,
    layer,
    lame,
  ]);

  const summary = useMemo(() => {
    const currentFrame = frames[currentIndex] || null;
    const currentSample = currentFrame ? samplesByTs[currentFrame.ts] || null : null;

    let peakValue = 0;
    let accumMm = 0;
    const series: { time: string; value: number }[] = [];

    for (const f of frames) {
      const s = samplesByTs[f.ts];
      if (!s) continue;
      if (s.value > peakValue) peakValue = s.value;
      if (layer !== "lame") {
        // Integrate 5-minute mm/h rate into mm
        accumMm += s.value * (5 / 60);
      }
      series.push({ time: f.timeLocalShort, value: Number(s.value.toFixed(2)) });
    }

    return {
      samplesByTs,
      series,
      isLoading,
      currentSample,
      peakValue,
      estimatedAccumMm: layer !== "lame" ? accumMm : null,
    };
  }, [frames, currentIndex, samplesByTs, isLoading, layer]);

  return summary;
}
