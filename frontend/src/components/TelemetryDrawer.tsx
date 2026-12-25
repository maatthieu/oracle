import { useMemo } from "react";
import { X } from "lucide-react";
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
  computeViewportGeoSummary,
  formatCategoryLabel,
  getAccumulationColor,
  summarizeVisibleStations,
  type AlertLevel,
  type FrameTelemetry,
  type NearestStationInfo,
  type PinnedPoint,
  type PrecipLayer,
  type ProbeReading,
  type RadarFrame,
  type StationPeriodMode,
  type StationPoint,
  type ViewportWorldBounds,
} from "../lib/meteociel";
import type { HdPointSample } from "../hooks/usePinnedPointHd";

interface TelemetryDrawerProps {
  open: boolean;
  layer: PrecipLayer;
  frames: RadarFrame[];
  viewportBounds: ViewportWorldBounds;
  currentTelemetry: FrameTelemetry | null;
  seriesByTs: Record<string, FrameTelemetry>;
  probe: ProbeReading | null;
  showStations: boolean;
  showCities: boolean;
  stationMode: StationPeriodMode;
  visibleStations: StationPoint[];
  pinnedPoint: PinnedPoint | null;
  pinnedNearestStation: NearestStationInfo | null;
  pinnedSample: HdPointSample | null;
  pinnedSeries: { time: string; value: number }[];
  pinnedPeak: number;
  pinnedEstAccumMm: number | null;
  pinnedLoading: boolean;
  onUnpinPoint: () => void;
}

const STATION_MODE_LABELS: Record<StationPeriodMode, string> = {
  0: "06Z",
  1: "3H",
  2: "12H",
  3: "24H",
};

export function TelemetryDrawer({
  open,
  layer,
  frames,
  viewportBounds,
  currentTelemetry,
  seriesByTs,
  probe,
  showStations,
  showCities,
  stationMode,
  visibleStations,
  pinnedPoint,
  pinnedNearestStation,
  pinnedSample,
  pinnedSeries,
  pinnedPeak,
  pinnedEstAccumMm,
  pinnedLoading,
  onUnpinPoint,
}: TelemetryDrawerProps) {
  const { t } = useI18n();

  const geo = useMemo(() => computeViewportGeoSummary(viewportBounds), [viewportBounds]);
  const stationSummary = useMemo(
    () => (showStations ? summarizeVisibleStations(visibleStations) : null),
    [showStations, visibleStations],
  );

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
      const tel = seriesByTs[f.ts];
      if (!tel) continue;
      rows.push({
        time: f.timeLocalShort,
        coverage: Number(tel.wetRatio.toFixed(1)),
        heavy: Number(tel.heavyRatio.toFixed(2)),
      });
    }
    return rows;
  }, [frames, seriesByTs]);

  const unit = currentTelemetry?.unit || (layer === "lame" ? "mm" : "mm/h");
  const probeVal =
    probe && probe.insideCoverage && probe.value !== null
      ? probe.value >= 10
        ? probe.value.toFixed(0)
        : probe.value.toFixed(1)
      : "--";
  const probeUnit = probe ? probe.unit : unit;
  const probeCat = probe ? formatCategoryLabel(probe, t) : t.probeHoverPrompt;

  const formatLon = (lon: number) => `${Math.abs(lon).toFixed(1)}°${lon >= 0 ? "E" : "W"}`;

  return (
    <aside
      className={`oracle-drawer-right oracle-glass ${open ? "" : "is-collapsed"}`}
      aria-label={t.panelAnalysis}
    >
      {/* 1. Current Viewport Analysis */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelAnalysis}</div>
        <div className="oracle-section-body">
          <EvaStatusPlate tone={alertTone} label={`${t.analysisAlertLabel}: ${alertLabel}`} />

          <div
            style={{
              fontFamily: "var(--eva-mono), monospace",
              fontSize: 10.5,
              color: "var(--eu-muted)",
              display: "flex",
              justifyContent: "space-between",
              gap: 6,
            }}
          >
            <span>
              {geo.latMin.toFixed(1)}–{geo.latMax.toFixed(1)}°N · {formatLon(geo.lonMin)}–
              {formatLon(geo.lonMax)}
            </span>
            <span style={{ color: "var(--eu-accent)" }}>
              {Math.round(geo.areaKm2).toLocaleString()} km²
            </span>
          </div>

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
              unit={unit}
              tone={alertLevel === "CRITICAL" ? "alert" : alertLevel === "WARNING" ? "warn" : "default"}
            />
            <EvaStatTile
              label={t.analysisHeavyCells}
              value={currentTelemetry ? currentTelemetry.heavyRatio.toFixed(2) : "--"}
              unit="%"
            />
            {currentTelemetry?.peakDbz !== null && currentTelemetry?.peakDbz !== undefined ? (
              <EvaStatTile
                label={t.analysisPeakDbz}
                value={String(currentTelemetry.peakDbz)}
                unit="dBZ"
              />
            ) : (
              <EvaStatTile
                label={t.analysisMeanWet}
                value={currentTelemetry ? currentTelemetry.meanWetValue.toFixed(1) : "--"}
                unit={unit}
              />
            )}
          </div>
        </div>
      </section>

      {/* 2. Intensity Distribution within current viewport */}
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

      {/* 3. Temporal Evolution within current viewport */}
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
              height={118}
              footer={t.chartFooter}
              formatY={(v) => `${v}%`}
            />
          ) : (
            <div className="oracle-source-note">{t.chartWaiting}</div>
          )}
        </div>
      </section>

      {/* 4. Visible Rain Gauges inside current viewport (only when stations layer is ON) */}
      {showStations && stationSummary && (
        <section className="oracle-section">
          <div className="oracle-section-head">
            {t.panelVisibleGauges} ({STATION_MODE_LABELS[stationMode]})
          </div>
          <div className="oracle-section-body">
            {stationSummary.totalCount === 0 ? (
              <div className="oracle-source-note">{t.gaugesNoneVisible}</div>
            ) : (
              <>
                <div className="oracle-stat-grid">
                  <EvaStatTile
                    label={t.gaugesWetLabel}
                    value={`${stationSummary.wetCount}/${stationSummary.totalCount}`}
                    tone={stationSummary.wetCount > 0 ? "ok" : "default"}
                  />
                  <EvaStatTile
                    label={t.gaugesMeanWetLabel}
                    value={stationSummary.meanWetMm.toFixed(1)}
                    unit="mm"
                  />
                </div>
                {stationSummary.maxStation && (
                  <EvaStatTile
                    label={t.gaugesMaxLabel}
                    value={stationSummary.maxStation.valueMm.toFixed(1)}
                    unit="mm"
                    caption={stationSummary.maxStation.name}
                    tone={
                      stationSummary.maxStation.valueMm >= 20
                        ? "alert"
                        : stationSummary.maxStation.valueMm > 0
                          ? "warn"
                          : "default"
                    }
                  />
                )}
                {stationSummary.topStations.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <span className="oracle-field-label">{t.gaugesTopLabel}</span>
                    {stationSummary.topStations.map((st) => (
                      <div
                        key={st.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          fontFamily: "var(--eva-mono), monospace",
                          fontSize: 11,
                          padding: "3px 6px",
                          background: "rgba(0,0,0,0.3)",
                          border: "1px solid var(--eu-border-soft)",
                          gap: 6,
                        }}
                      >
                        <span
                          style={{
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            color: "var(--eu-ink)",
                          }}
                        >
                          {st.name}
                        </span>
                        <span style={{ color: getAccumulationColor(st.valueMm), flexShrink: 0 }}>
                          {st.valueMm.toFixed(1)} mm
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {/* 5. Pinned HD Point (z=4) */}
      {pinnedPoint && (
        <section className="oracle-section">
          <div
            className="oracle-section-head"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingRight: 6,
            }}
          >
            <span>{t.panelPinned}</span>
            <button
              type="button"
              className="oracle-icon-only-btn"
              style={{ width: 24, height: 24 }}
              aria-label={t.tooltipUnpin}
              title={t.tooltipUnpin}
              onClick={onUnpinPoint}
            >
              <X size={13} />
            </button>
          </div>
          <div className="oracle-section-body">
            <div
              style={{
                fontFamily: "var(--eva-mono), monospace",
                fontSize: 11,
                color: "var(--eu-muted)",
                display: "flex",
                justifyContent: "space-between",
                gap: 6,
              }}
            >
              <span>
                {pinnedPoint.lat.toFixed(3)}°N {Math.abs(pinnedPoint.lon).toFixed(3)}°
                {pinnedPoint.lon >= 0 ? "E" : "W"}
              </span>
              <span style={{ color: "var(--eu-accent)" }}>
                {pinnedSample ? `Z${pinnedSample.sourceZoom}` : t.pinnedHdTag}
              </span>
            </div>

            <div className="oracle-stat-grid">
              <EvaStatTile
                label={t.probeIntensity}
                value={
                  pinnedSample
                    ? pinnedSample.value >= 10
                      ? pinnedSample.value.toFixed(0)
                      : pinnedSample.value.toFixed(1)
                    : "--"
                }
                unit={unit}
                caption={
                  pinnedSample?.sampledFromNeighbor
                    ? t.probeBorderInterpolated
                    : showCities
                      ? pinnedPoint.nearestCity || ""
                      : ""
                }
                tone={
                  pinnedSample && pinnedSample.value >= 15
                    ? "alert"
                    : pinnedSample && pinnedSample.value > 0
                      ? "warn"
                      : "ok"
                }
              />
              <EvaStatTile
                label={t.pinnedWindowPeak}
                value={pinnedPeak >= 10 ? pinnedPeak.toFixed(0) : pinnedPeak.toFixed(1)}
                unit={unit}
                tone={pinnedPeak >= 15 ? "alert" : pinnedPeak > 0 ? "warn" : "default"}
              />
              {pinnedEstAccumMm !== null ? (
                <EvaStatTile
                  label={t.pinnedEstAccum}
                  value={pinnedEstAccumMm.toFixed(1)}
                  unit="mm"
                />
              ) : (
                <EvaStatTile
                  label={t.probeReflectivity}
                  value={pinnedSample && pinnedSample.dbz !== null ? String(pinnedSample.dbz) : "--"}
                  unit="dBZ"
                />
              )}
              {showStations && (
                <EvaStatTile
                  label={`${t.probeGroundGauge} ${STATION_MODE_LABELS[stationMode]}`}
                  value={
                    pinnedNearestStation
                      ? pinnedNearestStation.station.valueMm.toFixed(1)
                      : "--"
                  }
                  unit="mm"
                  caption={
                    pinnedNearestStation
                      ? `${pinnedNearestStation.station.name.slice(0, 12)} (${Math.round(pinnedNearestStation.distKm)}km)`
                      : ""
                  }
                />
              )}
            </div>

            {pinnedSeries.length >= 2 ? (
              <EvaAreaChart
                data={pinnedSeries}
                xKey="time"
                series={[{ key: "value", label: `${t.pinnedLocalChart} (${unit})`, tone: "amber" }]}
                curve="natural"
                axes
                height={104}
                formatY={(v) => `${v}`}
              />
            ) : (
              <div className="oracle-source-note">
                {pinnedLoading ? t.pinnedLoading : t.chartWaiting}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 6. Live Cursor Probe on current map */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelProbe}</div>
        <div className="oracle-section-body">
          <EvaStatTile
            label={t.probeIntensity}
            value={probeVal}
            unit={probeUnit}
            caption={
              probe?.sampledFromNeighbor ? `${probeCat} · ${t.probeBorderInterpolated}` : probeCat
            }
            tone={probe?.hasEcho ? (probe.value && probe.value >= 15 ? "alert" : "warn") : "default"}
          />

          <div className="oracle-stat-grid">
            <EvaStatTile
              label={t.probeReflectivity}
              value={probe && probe.dbz !== null ? String(probe.dbz) : "--"}
              unit="dBZ"
            />
            {(showStations || showCities) && (
              <EvaStatTile
                label={
                  showStations
                    ? `${t.probeGroundGauge} ${STATION_MODE_LABELS[stationMode]}`
                    : t.probeNearestCity
                }
                value={
                  showStations
                    ? probe?.nearestStation
                      ? probe.nearestStation.station.valueMm.toFixed(1)
                      : "--"
                    : probe?.nearestCity
                      ? probe.nearestCity.slice(0, 10)
                      : "--"
                }
                unit={showStations ? "mm" : undefined}
                caption={
                  showStations
                    ? probe?.nearestStation
                      ? `${probe.nearestStation.station.name.slice(0, 12)} (${Math.round(probe.nearestStation.distKm)}km)`
                      : ""
                    : probe?.nearestDistKm != null
                      ? `${Math.round(probe.nearestDistKm)} km`
                      : ""
                }
              />
            )}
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

          {!pinnedPoint && <div className="oracle-source-note">{t.pinnedHint}</div>}
        </div>
      </section>
    </aside>
  );
}
