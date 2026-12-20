import { useI18n } from "../i18n/I18nContext";
import {
  DUREE_OPTIONS,
  LAME_OPTIONS,
  SECTOR_PRESETS,
  getTodayParisDateStr,
  shiftParisDateHour,
  type DataMode,
  type DureeOption,
  type LameType,
  type PrecipLayer,
  type SectorPreset,
} from "../lib/meteociel";

interface CommandDrawerProps {
  open: boolean;
  mode: DataMode;
  duree: DureeOption;
  archiveDate: string;
  archiveHour: number;
  layer: PrecipLayer;
  lame: LameType;
  nervDark: boolean;
  showFoudre: boolean;
  showCities: boolean;
  showRoads: boolean;
  showRivers: boolean;
  showRelief: boolean;
  showGrid: boolean;
  autoRefresh: boolean;
  activeSectorId: string;
  onModeChange: (mode: DataMode) => void;
  onDureeChange: (duree: DureeOption) => void;
  onArchiveDateChange: (date: string) => void;
  onArchiveHourChange: (hour: number) => void;
  onApplyArchivePreset: (date: string, hour: number) => void;
  onLayerChange: (layer: PrecipLayer) => void;
  onLameChange: (lame: LameType) => void;
  onToggleNervDark: () => void;
  onToggleFoudre: () => void;
  onToggleCities: () => void;
  onToggleRoads: () => void;
  onToggleRivers: () => void;
  onToggleRelief: () => void;
  onToggleGrid: () => void;
  onToggleAutoRefresh: () => void;
  onSelectSector: (sector: SectorPreset) => void;
}

export function CommandDrawer({
  open,
  mode,
  duree,
  archiveDate,
  archiveHour,
  layer,
  lame,
  nervDark,
  showFoudre,
  showCities,
  showRoads,
  showRivers,
  showRelief,
  showGrid,
  autoRefresh,
  activeSectorId,
  onModeChange,
  onDureeChange,
  onArchiveDateChange,
  onArchiveHourChange,
  onApplyArchivePreset,
  onLayerChange,
  onLameChange,
  onToggleNervDark,
  onToggleFoudre,
  onToggleCities,
  onToggleRoads,
  onToggleRivers,
  onToggleRelief,
  onToggleGrid,
  onToggleAutoRefresh,
  onSelectSector,
}: CommandDrawerProps) {
  const { t } = useI18n();
  const todayStr = getTodayParisDateStr();

  const archivePresets = [
    { label: "-3H", deltaHours: -3 },
    { label: "-6H", deltaHours: -6 },
    { label: "-12H", deltaHours: -12 },
    { label: t.presetYesterday, deltaHours: -24 },
    { label: t.preset7d, deltaHours: -24 * 7 },
  ];

  return (
    <aside
      className={`oracle-drawer-left oracle-glass ${open ? "" : "is-collapsed"}`}
      aria-label={t.panelTemporal}
    >
      {/* 1. Temporal Feed */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelTemporal}</div>
        <div className="oracle-section-body">
          <div className="oracle-grid-2">
            <button
              type="button"
              className={`oracle-btn oracle-btn-live ${mode === "live" ? "is-active" : ""}`}
              aria-pressed={mode === "live"}
              onClick={() => onModeChange("live")}
            >
              {t.modeLive}
            </button>
            <button
              type="button"
              className={`oracle-btn ${mode === "archive" ? "is-active" : ""}`}
              aria-pressed={mode === "archive"}
              onClick={() => onModeChange("archive")}
            >
              {t.modeArchive}
            </button>
          </div>

          <div>
            <span className="oracle-field-label">{t.labelWindow}</span>
            <div className="oracle-grid-5">
              {DUREE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className="oracle-btn"
                  aria-pressed={duree === opt.value}
                  onClick={() => onDureeChange(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {mode === "live" ? (
            <button
              type="button"
              className="oracle-toggle-row"
              aria-pressed={autoRefresh}
              onClick={onToggleAutoRefresh}
            >
              <span>{t.labelAutoRefresh}</span>
              <span className="oracle-toggle-state">{autoRefresh ? t.stateOn : t.stateOff}</span>
            </button>
          ) : (
            <div className="eu-stack-xs">
              <div className="oracle-field-row">
                <div>
                  <label className="oracle-field-label" htmlFor="oracle-archive-date">
                    {t.labelArchiveDate}
                  </label>
                  <input
                    id="oracle-archive-date"
                    type="date"
                    className="oracle-input"
                    min="2020-01-01"
                    max={todayStr}
                    value={archiveDate}
                    onChange={(e) => {
                      if (e.target.value) onArchiveDateChange(e.target.value);
                    }}
                  />
                </div>
                <div>
                  <label className="oracle-field-label" htmlFor="oracle-archive-hour">
                    {t.labelArchiveHour}
                  </label>
                  <select
                    id="oracle-archive-hour"
                    className="oracle-select"
                    value={archiveHour}
                    onChange={(e) => onArchiveHourChange(Number(e.target.value))}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, "0")}:00
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="oracle-field-label">{t.labelQuickHistory}</span>
                <div className="oracle-grid-5">
                  {archivePresets.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className="oracle-btn"
                      onClick={() => {
                        const shifted = shiftParisDateHour(p.deltaHours);
                        onApplyArchivePreset(shifted.date, shifted.hour);
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. Precipitation Type */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelPrecipitation}</div>
        <div className="oracle-section-body">
          <div className="oracle-grid-3">
            <button
              type="button"
              className="oracle-btn"
              aria-pressed={layer === "radar"}
              onClick={() => onLayerChange("radar")}
            >
              {t.layerRain}
            </button>
            <button
              type="button"
              className="oracle-btn"
              aria-pressed={layer === "snow"}
              onClick={() => onLayerChange("snow")}
            >
              {t.layerSnow}
            </button>
            <button
              type="button"
              className="oracle-btn"
              aria-pressed={layer === "lame"}
              onClick={() => onLayerChange("lame")}
            >
              {t.layerAccumulation}
            </button>
          </div>

          {layer === "lame" && (
            <div>
              <span className="oracle-field-label">{t.labelAccumulationPeriod}</span>
              <div className="oracle-grid-4">
                {LAME_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="oracle-btn"
                    aria-pressed={lame === opt.id}
                    onClick={() => onLameChange(opt.id)}
                  >
                    {opt.short}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. Map Layers */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelLayers}</div>
        <div className="oracle-section-body">
          <button
            type="button"
            className="oracle-toggle-row"
            aria-pressed={nervDark}
            onClick={onToggleNervDark}
          >
            <span>{t.toggleNervDark}</span>
            <span className="oracle-toggle-state">{nervDark ? t.stateNerv : t.stateRaw}</span>
          </button>
          <button
            type="button"
            className="oracle-toggle-row"
            aria-pressed={showFoudre}
            onClick={onToggleFoudre}
          >
            <span>{t.toggleLightning}</span>
            <span className="oracle-toggle-state">{showFoudre ? t.stateOn : t.stateOff}</span>
          </button>
          <button
            type="button"
            className="oracle-toggle-row"
            aria-pressed={showCities}
            onClick={onToggleCities}
          >
            <span>{t.toggleCities}</span>
            <span className="oracle-toggle-state">{showCities ? t.stateOn : t.stateOff}</span>
          </button>
          <button
            type="button"
            className="oracle-toggle-row"
            aria-pressed={showRoads}
            onClick={onToggleRoads}
          >
            <span>{t.toggleRoads}</span>
            <span className="oracle-toggle-state">{showRoads ? t.stateOn : t.stateOff}</span>
          </button>
          <button
            type="button"
            className="oracle-toggle-row"
            aria-pressed={showRivers}
            onClick={onToggleRivers}
          >
            <span>{t.toggleRivers}</span>
            <span className="oracle-toggle-state">{showRivers ? t.stateOn : t.stateOff}</span>
          </button>
          <button
            type="button"
            className="oracle-toggle-row"
            aria-pressed={showRelief}
            onClick={onToggleRelief}
          >
            <span>{t.toggleRelief}</span>
            <span className="oracle-toggle-state">{showRelief ? t.stateOn : t.stateOff}</span>
          </button>
          <button
            type="button"
            className="oracle-toggle-row"
            aria-pressed={showGrid}
            onClick={onToggleGrid}
          >
            <span>{t.toggleGrid}</span>
            <span className="oracle-toggle-state">{showGrid ? t.stateOn : t.stateOff}</span>
          </button>
        </div>
      </section>

      {/* 4. France Sectors */}
      <section className="oracle-section">
        <div className="oracle-section-head">{t.panelSectors}</div>
        <div className="oracle-section-body">
          <div className="oracle-grid-3">
            {SECTOR_PRESETS.map((sec) => {
              const label = sec.shortKey ? t[sec.shortKey] : sec.short;
              return (
                <button
                  key={sec.id}
                  type="button"
                  className={`oracle-btn ${activeSectorId === sec.id ? "is-active" : ""}`}
                  style={{ fontSize: 10.5, padding: "4px 4px" }}
                  onClick={() => onSelectSector(sec)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </aside>
  );
}
