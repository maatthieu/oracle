import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EvaShell, playSfx, setSfxEnabled, type OracleEvaTheme } from "./components/evangelion";
import { TopTelemetryBar } from "./components/TopTelemetryBar";
import { CommandDrawer } from "./components/CommandDrawer";
import { RadarViewport, type CameraState } from "./components/RadarViewport";
import { TimelineDock } from "./components/TimelineDock";
import { TelemetryDrawer } from "./components/TelemetryDrawer";
import { useI18n } from "./i18n/I18nContext";
import { usePinnedPointHd } from "./hooks/usePinnedPointHd";
import {
  SECTOR_PRESETS,
  WORLD_SIZE,
  extractStationsForFrame,
  fetchRadarItems,
  fetchStations,
  filterStationsInBounds,
  findNearestStation,
  frameTsToUnix,
  getCurrentParisHour,
  getMsUntilNextFiveMinuteSlot,
  getTodayParisDateStr,
  type DataMode,
  type DureeOption,
  type FrameTelemetry,
  type LameType,
  type PinnedPoint,
  type PrecipLayer,
  type ProbeReading,
  type RadarFrame,
  type SectorPreset,
  type StationNetworkFilter,
  type StationPeriodMode,
  type StationsResponse,
  type ViewportWorldBounds,
} from "./lib/meteociel";
import type { BasemapId } from "./lib/basemap";

const FRANCE_DEFAULT = SECTOR_PRESETS[0];

export function App() {
  const { t } = useI18n();
  const [theme, setTheme] = useState<OracleEvaTheme>("original");
  const [halation, setHalation] = useState(true);
  const [soundOn, setSoundOn] = useState(false);

  const [leftOpen, setLeftOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 980 : true,
  );
  const [rightOpen, setRightOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1160 : true,
  );

  const [mode, setMode] = useState<DataMode>("live");
  const [duree, setDuree] = useState<DureeOption>("2");
  const [archiveDate, setArchiveDate] = useState(() => getTodayParisDateStr());
  const [archiveHour, setArchiveHour] = useState(() => Math.max(0, getCurrentParisHour() - 1));

  const [layer, setLayer] = useState<PrecipLayer>("radar");
  const [lame, setLame] = useState<LameType>("2");
  const [basemap, setBasemap] = useState<BasemapId>("ign");
  const [nervDark, setNervDark] = useState(true);
  const [showFoudre, setShowFoudre] = useState(false);
  const [showCities, setShowCities] = useState(true);
  const [showStations, setShowStations] = useState(false);
  const [stationMode, setStationMode] = useState<StationPeriodMode>(0);
  const [stationNetwork, setStationNetwork] = useState<StationNetworkFilter>("all");
  const [stationsRes, setStationsRes] = useState<StationsResponse | null>(null);
  const [pinnedPoint, setPinnedPoint] = useState<PinnedPoint | null>(null);
  const [showRelief, setShowRelief] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [frames, setFrames] = useState<RadarFrame[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const [activeSectorId, setActiveSectorId] = useState(FRANCE_DEFAULT.id);
  const [camera, setCamera] = useState<CameraState>({
    offsetX: FRANCE_DEFAULT.x * 16,
    offsetY: FRANCE_DEFAULT.y * 16,
    zoom: FRANCE_DEFAULT.zoom,
  });

  const [probe, setProbe] = useState<ProbeReading | null>(null);
  const [loadedFrameTs, setLoadedFrameTs] = useState<Set<string>>(() => new Set());
  const [viewportBounds, setViewportBounds] = useState<ViewportWorldBounds>({
    minX: 0,
    maxX: WORLD_SIZE,
    minY: 0,
    maxY: WORLD_SIZE,
  });
  const [currentViewportTelemetry, setCurrentViewportTelemetry] = useState<FrameTelemetry | null>(
    null,
  );
  const [viewportSeriesByTs, setViewportSeriesByTs] = useState<Record<string, FrameTelemetry>>({});

  const reqSeqRef = useRef(0);

  const handleToggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      setSfxEnabled(next);
      if (next) playSfx("confirm");
      return next;
    });
  }, []);

  const loadFrames = useCallback(
    async (keepIndexAtEnd = true) => {
      const seq = ++reqSeqRef.current;
      setIsLoadingItems(true);
      setError(null);
      try {
        const res = await fetchRadarItems({
          mode,
          duree,
          layer,
          lame,
          archiveDate,
          archiveHour,
        });
        if (seq !== reqSeqRef.current) return;
        setFrames(res.frames);
        setViewportSeriesByTs({});
        setCurrentViewportTelemetry(null);
        setLoadedFrameTs(new Set());
        if (res.frames.length > 0) {
          setCurrentIndex(keepIndexAtEnd ? res.frames.length - 1 : 0);
        } else {
          setCurrentIndex(0);
          setError(t.errorEmptyFrames);
        }
      } catch (err) {
        if (seq !== reqSeqRef.current) return;
        setError((err as Error).message);
      } finally {
        if (seq === reqSeqRef.current) setIsLoadingItems(false);
      }
    },
    [mode, duree, layer, lame, archiveDate, archiveHour, t.errorEmptyFrames],
  );

  useEffect(() => {
    setIsPlaying(false);
    void loadFrames(true);
  }, [loadFrames]);

  // Schedule live auto-refresh strictly on fixed 5-minute clock slots (:00, :05, :10, ...)
  useEffect(() => {
    if (mode !== "live" || !autoRefresh) return;
    let timer: number | null = null;
    let cancelled = false;

    const scheduleNext = () => {
      const delay = getMsUntilNextFiveMinuteSlot(Date.now()) + 250;
      timer = window.setTimeout(() => {
        if (cancelled) return;
        void loadFrames(true);
        scheduleNext();
      }, delay);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [mode, autoRefresh, loadFrames]);

  useEffect(() => {
    if (!isPlaying || frames.length <= 1) return;
    const isLast = currentIndex === frames.length - 1;
    const baseMs = 520 / speed;
    const delay = isLast ? baseMs * 2.8 : baseMs;
    const timer = window.setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % frames.length);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentIndex, frames.length, speed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentIndex((i) => Math.max(0, i - 1));
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentIndex((i) => Math.min(Math.max(0, frames.length - 1), i + 1));
      } else if (e.code === "End") {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentIndex(Math.max(0, frames.length - 1));
      } else if (e.key === "r" || e.key === "R") {
        void loadFrames(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [frames.length, loadFrames]);

  const handleFrameLoaded = useCallback((ts: string) => {
    setLoadedFrameTs((prev) => {
      if (prev.has(ts)) return prev;
      const next = new Set(prev);
      next.add(ts);
      return next;
    });
  }, []);

  const handleViewportAnalytics = useCallback(
    (payload: {
      bounds: ViewportWorldBounds;
      currentTelemetry: FrameTelemetry | null;
      seriesByTs: Record<string, FrameTelemetry>;
    }) => {
      setViewportBounds(payload.bounds);
      setCurrentViewportTelemetry(payload.currentTelemetry);
      setViewportSeriesByTs(payload.seriesByTs);
    },
    [],
  );

  const handleSelectSector = useCallback((sec: SectorPreset) => {
    playSfx("click");
    setActiveSectorId(sec.id);
    setCamera({
      offsetX: sec.x * 16,
      offsetY: sec.y * 16,
      zoom: sec.zoom,
    });
  }, []);

  const handleCameraChange = useCallback((next: CameraState) => {
    setCamera(next);
    setActiveSectorId("");
  }, []);

  // Fetch ground rain-gauge stations when enabled
  useEffect(() => {
    if (!showStations || frames.length === 0) {
      setStationsRes(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const firstTs = frameTsToUnix(frames[0].ts);
      const data = await fetchStations({
        zoom: Math.max(0, Math.min(3, Math.floor(camera.zoom + 0.35))),
        offsetx: camera.offsetX,
        offsety: camera.offsetY,
        width: window.innerWidth,
        height: window.innerHeight,
        numEch: frames.length,
        dateUnix: firstTs,
        mode: stationMode,
        signal: controller.signal,
      });
      if (!controller.signal.aborted && data) {
        setStationsRes(data);
      }
    }, 220);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [showStations, frames, stationMode, camera.offsetX, camera.offsetY, camera.zoom]);

  const currentStations = useMemo(
    () =>
      showStations
        ? extractStationsForFrame(stationsRes, currentIndex, stationNetwork)
        : [],
    [showStations, stationsRes, currentIndex, stationNetwork],
  );

  const visibleStations = useMemo(
    () =>
      showStations ? filterStationsInBounds(currentStations, viewportBounds) : [],
    [showStations, currentStations, viewportBounds],
  );

  const pinnedNearestStation = useMemo(
    () =>
      showStations && pinnedPoint
        ? findNearestStation(pinnedPoint.lat, pinnedPoint.lon, visibleStations)
        : null,
    [showStations, pinnedPoint, visibleStations],
  );

  const pinnedHd = usePinnedPointHd({
    pinnedPoint,
    frames,
    currentIndex,
    layer,
    lame,
  });

  return (
    <EvaShell theme={theme} postProcessing={halation} className="oracle-shell">
      <RadarViewport
        frames={frames}
        currentIndex={currentIndex}
        mode={mode}
        layer={layer}
        lame={lame}
        basemap={basemap}
        nervDark={nervDark}
        showFoudre={showFoudre}
        showCities={showCities}
        showStations={showStations}
        stations={visibleStations}
        pinnedPoint={pinnedPoint}
        showRelief={showRelief}
        showGrid={showGrid}
        theme={theme}
        camera={camera}
        error={error}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        hoverProbe={probe}
        onCameraChange={handleCameraChange}
        onResetView={() => handleSelectSector(FRANCE_DEFAULT)}
        onProbeChange={setProbe}
        onPinPoint={(pt) => {
          playSfx("confirm");
          setPinnedPoint(pt);
          if (pt) setRightOpen(true);
        }}
        onFrameLoaded={handleFrameLoaded}
        onViewportAnalytics={handleViewportAnalytics}
      />

      <TopTelemetryBar
        mode={mode}
        error={error}
        isLoadingItems={isLoadingItems}
        autoRefresh={autoRefresh}
        theme={theme}
        halation={halation}
        soundOn={soundOn}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        onThemeChange={(next) => {
          playSfx("click");
          setTheme(next);
        }}
        onToggleHalation={() => {
          playSfx("click");
          setHalation((v) => !v);
        }}
        onToggleSound={handleToggleSound}
        onToggleLeft={() => {
          playSfx("click");
          setLeftOpen((v) => !v);
        }}
        onToggleRight={() => {
          playSfx("click");
          setRightOpen((v) => !v);
        }}
        onRefresh={() => {
          playSfx("confirm");
          void loadFrames(true);
        }}
      />

      <CommandDrawer
        open={leftOpen}
        mode={mode}
        duree={duree}
        archiveDate={archiveDate}
        archiveHour={archiveHour}
        layer={layer}
        lame={lame}
        basemap={basemap}
        nervDark={nervDark}
        showFoudre={showFoudre}
        showCities={showCities}
        showStations={showStations}
        stationMode={stationMode}
        stationNetwork={stationNetwork}
        showRelief={showRelief}
        showGrid={showGrid}
        autoRefresh={autoRefresh}
        activeSectorId={activeSectorId}
        onModeChange={(m) => {
          playSfx("click");
          setMode(m);
          if (m === "archive") setIsPlaying(false);
        }}
        onDureeChange={(d) => {
          playSfx("click");
          setDuree(d);
        }}
        onArchiveDateChange={setArchiveDate}
        onArchiveHourChange={setArchiveHour}
        onApplyArchivePreset={(date, hour) => {
          playSfx("click");
          setMode("archive");
          setArchiveDate(date);
          setArchiveHour(hour);
        }}
        onLayerChange={(l) => {
          playSfx("click");
          setLayer(l);
        }}
        onLameChange={(lm) => {
          playSfx("click");
          setLame(lm);
        }}
        onBasemapChange={(bm) => {
          playSfx("click");
          setBasemap(bm);
        }}
        onToggleNervDark={() => {
          playSfx("click");
          setNervDark((v) => !v);
        }}
        onToggleFoudre={() => {
          playSfx("click");
          setShowFoudre((v) => !v);
        }}
        onToggleCities={() => {
          playSfx("click");
          setShowCities((v) => !v);
        }}
        onToggleStations={() => {
          playSfx("click");
          setShowStations((v) => !v);
        }}
        onStationModeChange={(sm) => {
          playSfx("click");
          setStationMode(sm);
        }}
        onStationNetworkChange={(sn) => {
          playSfx("click");
          setStationNetwork(sn);
        }}
        onToggleRelief={() => {
          playSfx("click");
          setShowRelief((v) => !v);
        }}
        onToggleGrid={() => {
          playSfx("click");
          setShowGrid((v) => !v);
        }}
        onToggleAutoRefresh={() => {
          playSfx("click");
          setAutoRefresh((v) => !v);
        }}
        onSelectSector={handleSelectSector}
      />

      <TelemetryDrawer
        open={rightOpen}
        layer={layer}
        frames={frames}
        viewportBounds={viewportBounds}
        currentTelemetry={currentViewportTelemetry}
        seriesByTs={viewportSeriesByTs}
        probe={probe}
        showStations={showStations}
        showCities={showCities}
        stationMode={stationMode}
        visibleStations={visibleStations}
        pinnedPoint={pinnedPoint}
        pinnedNearestStation={pinnedNearestStation}
        pinnedSample={pinnedHd.currentSample}
        pinnedSeries={pinnedHd.series}
        pinnedPeak={pinnedHd.peakValue}
        pinnedEstAccumMm={pinnedHd.estimatedAccumMm}
        pinnedLoading={pinnedHd.isLoading}
        onUnpinPoint={() => {
          playSfx("click");
          setPinnedPoint(null);
        }}
      />

      <TimelineDock
        frames={frames}
        currentIndex={currentIndex}
        layer={layer}
        hoverProbe={probe}
        isPlaying={isPlaying}
        speed={speed}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        loadedFrameTs={loadedFrameTs}
        onSelectIndex={(idx) => {
          setIsPlaying(false);
          setCurrentIndex(idx);
        }}
        onTogglePlay={() => {
          playSfx("click");
          setIsPlaying((p) => !p);
        }}
        onStepBack={() => {
          setIsPlaying(false);
          setCurrentIndex((i) => Math.max(0, i - 1));
        }}
        onStepForward={() => {
          setIsPlaying(false);
          setCurrentIndex((i) => Math.min(Math.max(0, frames.length - 1), i + 1));
        }}
        onJumpLatest={() => {
          setIsPlaying(false);
          setCurrentIndex(Math.max(0, frames.length - 1));
        }}
        onSpeedChange={(s) => {
          playSfx("click");
          setSpeed(s);
        }}
      />
    </EvaShell>
  );
}

export default App;
