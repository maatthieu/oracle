import { useMemo } from "react";
import {
  EvaAreaChart,
  EvaLevelBars,
  EvaStatTile,
  EvaStatusPlate,
  type AreaDatum,
  type EvaLevelBarsColumn,
  type EvaStatusTone,
} from "./evangelion";
import { useI18n } from "../i18n/I18nContext";
import {
  formatCategoryLabel,
  type AlertLevel,
  type DataMode,
  type FrameTelemetry,
  type PrecipLayer,
  type ProbeReading,
  type RadarFrame,
} from "../lib/meteociel";

interface TelemetryDrawerProps {
  open: boolean;
  mode: DataMode;
  source: string;
  layer: PrecipLayer;
  error: string | null;
  isLoadingItems: boolean;
  frames: RadarFrame[];
  currentIndex: number;
  probe: ProbeReading | null;
  telemetryByTs: Record<string, FrameTelemetry>;
}

export function TelemetryDrawer({
  open,
  mode,
  source,
  layer,
  error,
  isLoadingItems,
  frames,
  currentIndex,
  probe,
  telemetryByTs,
}: TelemetryDrawerProps) {
  const { t } = useI18n();
  const currentFrame = frames[currentIndex] || null;
  const currentTelemetry = currentFrame ? telemetryByTs[currentFrame.ts] || null : null;

  const alertLevel: AlertLevel = currentTelemetry?.alertLevel || "NOMINAL";
  const alertTone: EvaStatusTone =
    alertLevel === "CRITICAL"
      ? "alert"
      : alertLevel === "WARNING" || alertLevel === "WATCH"
        ? "warn"
        : "ok";

  const alertLabel =
    alertLevel === "CRITICAL"
      ? t.alertCritical
      : alertLevel === "WARNING"
        ? t.alertWarning
        : alertLevel === "WATCH"
          ? t.alertWatch
          : t.alertNominal;

  const fluxState = error ? "error" : isLoadingItems ? "warn" : "ok";
  const radarState = currentTelemetry
    ? alertLevel === "CRITICAL"
      ? "error"
      : alertLevel === "WARNING" || alertLevel === "WATCH"
        ? "warn"
        : "ok"
    : "warn";
  const archiveState = mode === "archive" ? "warn" : "ok";

  const levelColumns = useMemo<EvaLevelBarsColumn[]>(() => {
    const labelMap = {
      drizzle: t.bandDrizzle,
      light: t.bandLight,
      moderate: t.bandModerate,
      heavy: t.bandHeavy,
      intense: t.bandIntense,
      extreme: t.bandExtreme,
    };
    const toneMap = {
      drizzle: "mint",
      light: "mint",
      moderate: "amber",
      heavy: "amber",
      intense: "red",
      extreme: "red",
    } as const;

    const bands = currentTelemetry?.bands || [
      { key: "drizzle" as const, ratio: 0, count: 0 },
      { key: "light" as const, ratio: 0, count: 0 },
      { key: "moderate" as const, ratio: 0, count: 0 },
      { key: "heavy" as const, ratio: 0, count: 0 },
      { key: "intense" as const, ratio: 0, count: 0 },
      { key: "extreme" as const, ratio: 0, count: 0 },
    ];

    // Normalize bar height relative to dominant band so structure is always clearly readable
    const maxBand = Math.max(20, ...bands.map((b) => b.ratio));
    return bands.map((b) => ({
      key: b.key,
      label: labelMap[b.key],
      value: Math.round((b.ratio / maxBand) * 100),
      max: 100,
      tone: toneMap[b.key],
    }));
  }, [currentTelemetry, t]);

  const chartData = useMemo<AreaDatum[]>(() => {
    const rows: AreaDatum[] = [];
    for (const f of frames) {
      const tel = telemetryByTs[f.ts];
      if (!tel) continue;
      rows.push({
        time: f.timeLocalShort,
        coverage: Number(tel.wetRatio.toFixed(1)),
        heavy: Number(tel.heavyRatio.toFixed(2)),
      });
    }
    return rows;
  }, [frames, telemetryByTs]);

  const probeVal =
    probe && probe.insideCoverage && probe.value !== null
      ? probe.value >= 10
        ? probe.value.toFixed(0)
        : probe.value.toFixed(1)
      : "--";

  const probeUnit = probe ? probe.unit : layer === "lame" ? "mm" : "mm/h";
  const probeCat = probe ? formatCategoryLabel(probe, t) : t.probeHoverPrompt;

  return (
    <aside
      className={`oracle-drawer-right oracle-glass ${open ? "" : "is-collapsed"}`}
      aria-label={t.panelAnalysis}
    >
      {/* 1. MAGI Status Triad */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelMagi}</div>
        <div className="oracle-section-body">
          <div className="oracle-magi-triad">
            <div className="oracle-magi-node" data-state={fluxState}>
              <span className="oracle-magi-code">MELCHIOR-1</span>
              <span className="oracle-magi-name">{t.magiFeed}</span>
              <span className="oracle-magi-verdict">
                {error ? t.magiErr : isLoadingItems ? t.magiSync : t.magiOk}
              </span>
            </div>
            <div className="oracle-magi-node" data-state={radarState}>
              <span className="oracle-magi-code">BALTHASAR-2</span>
              <span className="oracle-magi-name">{t.magiRadar}</span>
              <span className="oracle-magi-verdict">
                {currentTelemetry ? alertLabel.slice(0, 7) : t.magiInit}
              </span>
            </div>
            <div className="oracle-magi-node" data-state={archiveState}>
              <span className="oracle-magi-code">CASPER-3</span>
              <span className="oracle-magi-name">{t.magiArchive}</span>
              <span className="oracle-magi-verdict">
                {mode === "archive" ? t.magiActive : t.magiStandby}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Cursor Probe using Evangelion UI EvaStatTile */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelProbe}</div>
        <div className="oracle-section-body">
          <EvaStatTile
            label={t.probeIntensity}
            value={probeVal}
            unit={probeUnit}
            caption={probeCat}
            tone={probe?.hasEcho ? (probe.value && probe.value >= 15 ? "alert" : "warn") : "default"}
          />

          <div className="oracle-stat-grid">
            <EvaStatTile
              label={t.probeReflectivity}
              value={probe && probe.dbz !== null ? String(probe.dbz) : "--"}
              unit="dBZ"
            />
            <EvaStatTile
              label={t.probeNearestCity}
              value={probe?.nearestCity ? probe.nearestCity.slice(0, 10) : "--"}
              caption={probe?.nearestDistKm != null ? `${Math.round(probe.nearestDistKm)} km` : ""}
            />
          </div>

          <div
            style={{
              fontFamily: "var(--eva-mono), monospace",
              fontSize: 11.5,
              color: "var(--eu-muted)",
              display: "flex",
              justifyContent: "space-between",
              paddingTop: 2,
            }}
          >
            <span>{t.probeCoordinates}</span>
            <span style={{ color: "var(--eu-ink)" }}>
              {probe
                ? `${probe.lat.toFixed(3)}°N ${Math.abs(probe.lon).toFixed(3)}°${probe.lon >= 0 ? "E" : "W"}`
                : "--"}
            </span>
          </div>
        </div>
      </section>

      {/* 3. France Overview Analysis using EvaStatusPlate & EvaStatTile */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelAnalysis}</div>
        <div className="oracle-section-body">
          <EvaStatusPlate tone={alertTone} label={`${t.analysisAlertLabel}: ${alertLabel}`} />

          <div className="oracle-stat-grid">
            <EvaStatTile
              label={t.analysisCoverage}
              value={currentTelemetry ? currentTelemetry.wetRatio.toFixed(1) : "--"}
              unit="%"
              tone={currentTelemetry && currentTelemetry.wetRatio >= 20 ? "warn" : "ok"}
            />
            <EvaStatTile
              label={t.analysisPeak}
              value={currentTelemetry ? String(currentTelemetry.peakValue) : "--"}
              unit={currentTelemetry?.unit || (layer === "lame" ? "mm" : "mm/h")}
              tone={alertLevel === "CRITICAL" ? "alert" : alertLevel === "WARNING" ? "warn" : "default"}
            />
            <EvaStatTile
              label={t.analysisHeavyCells}
              value={currentTelemetry ? currentTelemetry.heavyRatio.toFixed(2) : "--"}
              unit="%"
            />
            <EvaStatTile
              label={t.analysisPeakDbz}
              value={currentTelemetry?.peakDbz ? String(currentTelemetry.peakDbz) : "--"}
              unit="dBZ"
            />
          </div>
        </div>
      </section>

      {/* 4. Intensity Distribution using Evangelion UI EvaLevelBars */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelDistribution}</div>
        <div className="oracle-section-body">
          <EvaLevelBars
            columns={levelColumns}
            segments={7}
            max={100}
            thresholdLine={false}
            aria-label={t.panelDistribution}
          />
        </div>
      </section>

      {/* 5. Temporal Evolution using Evangelion UI EvaAreaChart */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelEvolution}</div>
        <div className="oracle-section-body">
          {chartData.length >= 2 ? (
            <EvaAreaChart
              data={chartData}
              xKey="time"
              series={[
                { key: "coverage", label: t.chartCoverage, tone: "amber" },
                { key: "heavy", label: t.chartHeavy, tone: "red" },
              ]}
              curve="natural"
              axes
              legend
              height={126}
              footer={t.chartFooter}
              formatY={(v) => `${v}%`}
            />
          ) : (
            <div className="oracle-source-note">{t.chartWaiting}</div>
          )}
        </div>
      </section>

      {/* 6. Sources & Shortcuts */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelSources}</div>
        <div className="oracle-section-body">
          <div className="oracle-source-note">
            {t.sourceRadarLabel}:{" "}
            <a
              href="https://www.meteociel.fr/observations-meteo/radarzoom.php"
              target="_blank"
              rel="noreferrer"
            >
              meteociel.fr
            </a>
            <br />
            {t.sourceEngineLabel}: <code>{source || "init"}</code>
            <br />
            {t.sourceUiLabel}:{" "}
            <a href="https://www.ff.bio/ui/evangelion" target="_blank" rel="noreferrer">
              ff.bio/ui/evangelion
            </a>
            <br />
            {t.sourceShortcutsLabel}: {t.sourceShortcutsDesc}
          </div>
        </div>
      </section>
    </aside>
  );
}
