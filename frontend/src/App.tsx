import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EvaShell, playSfx, setSfxEnabled, type OracleEvaTheme } from "./components/evangelion";
import { TopTelemetryBar } from "./components/TopTelemetryBar";
import { CommandDrawer } from "./components/CommandDrawer";
import { RadarViewport, type CameraState } from "./components/RadarViewport";
import { TimelineDock } from "./components/TimelineDock";
import { TelemetryDrawer } from "./components/TelemetryDrawer";
import { useI18n } from "./i18n/I18nContext";
import {
  SECTOR_PRESETS,
  fetchRadarItems,
  getCurrentParisHour,
  getMsUntilNextFiveMinuteSlot,
  getTodayParisDateStr,
  type DataMode,
  type DureeOption,
  type FrameTelemetry,
  type LameType,
  type PrecipLayer,
  type ProbeReading,
  type RadarFrame,
  type SectorPreset,
} from "./lib/meteociel";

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
  const [nervDark, setNervDark] = useState(true);
  const [showFoudre, setShowFoudre] = useState(false);
  const [showCities, setShowCities] = useState(true);
  const [showRoads, setShowRoads] = useState(false);
  const [showRivers, setShowRivers] = useState(false);
  const [showRelief, setShowRelief] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [frames, setFrames] = useState<RadarFrame[]>([]);
  const [source, setSource] = useState("");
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
  const [telemetryByTs, setTelemetryByTs] = useState<Record<string, FrameTelemetry>>({});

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
        setSource(res.source);
        setTelemetryByTs({});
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

  const handleFrameLoaded = useCallback((ts: string, telemetry?: FrameTelemetry) => {
    setLoadedFrameTs((prev) => {
      if (prev.has(ts)) return prev;
      const next = new Set(prev);
      next.add(ts);
      return next;
    });
    if (telemetry) {
      setTelemetryByTs((prev) => (prev[ts] ? prev : { ...prev, [ts]: telemetry }));
    }
  }, []);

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

  const layerMask = useMemo(
    () => `${showRelief ? "1" : "0"}${showRivers ? "1" : "0"}${showRoads ? "1" : "0"}`,
    [showRelief, showRivers, showRoads],
  );

  return (
    <EvaShell theme={theme} postProcessing={halation} className="oracle-shell">
      <RadarViewport
        frames={frames}
        currentIndex={currentIndex}
        mode={mode}
        layer={layer}
        lame={lame}
        nervDark={nervDark}
        showFoudre={showFoudre}
        showCities={showCities}
        layerMask={layerMask}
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
        onFrameLoaded={handleFrameLoaded}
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
        nervDark={nervDark}
        showFoudre={showFoudre}
        showCities={showCities}
        showRoads={showRoads}
        showRivers={showRivers}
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
        onToggleRoads={() => {
          playSfx("click");
          setShowRoads((v) => !v);
        }}
        onToggleRivers={() => {
          playSfx("click");
          setShowRivers((v) => !v);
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
        mode={mode}
        source={source}
        layer={layer}
        error={error}
        isLoadingItems={isLoadingItems}
        frames={frames}
        currentIndex={currentIndex}
        probe={probe}
        telemetryByTs={telemetryByTs}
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
