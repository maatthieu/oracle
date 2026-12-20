import { ChevronLeft, ChevronRight, Pause, Play, SkipForward } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import {
  KEY_COLORS_LAME,
  KEY_COLORS_RAIN,
  KEY_COLORS_SNOW_RAIN,
  KEY_COLORS_SNOW_SNOW,
  type PrecipLayer,
  type ProbeReading,
  type RadarFrame,
} from "../lib/meteociel";

interface TimelineDockProps {
  frames: RadarFrame[];
  currentIndex: number;
  layer: PrecipLayer;
  hoverProbe: ProbeReading | null;
  isPlaying: boolean;
  speed: number;
  leftOpen: boolean;
  rightOpen: boolean;
  loadedFrameTs: Set<string>;
  onSelectIndex: (index: number) => void;
  onTogglePlay: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onJumpLatest: () => void;
  onSpeedChange: (speed: number) => void;
}

const SPEED_OPTIONS = [0.5, 1, 2, 4];

export function TimelineDock({
  frames,
  currentIndex,
  layer,
  hoverProbe,
  isPlaying,
  speed,
  leftOpen,
  rightOpen,
  loadedFrameTs,
  onSelectIndex,
  onTogglePlay,
  onStepBack,
  onStepForward,
  onJumpLatest,
  onSpeedChange,
}: TimelineDockProps) {
  const { t, formatFrameDate } = useI18n();
  const frame = frames[currentIndex] || null;
  const maxIndex = Math.max(0, frames.length - 1);
  const firstFrame = frames[0] || null;
  const midFrame = frames[Math.floor(maxIndex / 2)] || null;
  const lastFrame = frames[maxIndex] || null;

  const handleScrubHover = (e: React.MouseEvent<HTMLDivElement>) => {
    if (frames.length <= 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const halfThumb = 7;
    const usable = Math.max(1, rect.width - halfThumb * 2);
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - halfThumb) / usable));
    const nextIndex = Math.round(ratio * maxIndex);
    if (nextIndex !== currentIndex) {
      onSelectIndex(nextIndex);
    }
  };

  const ticks =
    layer === "lame"
      ? ["0.2", "1", "5", "15", "30", "50", "80", "120", "250", "500+"]
      : ["0.1", "0.4", "1.2", "2.7", "6", "15", "37", "86", "210", "650+"];

  return (
    <section
      className={`oracle-timeline-dock oracle-glass ${leftOpen ? "" : "is-left-collapsed"} ${rightOpen ? "" : "is-right-collapsed"}`}
      aria-label={t.tooltipScrubber}
    >
      {/* Interactive Color Legend */}
      <div className="oracle-legend-strip">
        {layer === "snow" ? (
          <div className="oracle-legend-row">
            <span className="oracle-legend-unit">{t.legendRain}</span>
            <div className="oracle-legend-swatches">
              {KEY_COLORS_SNOW_RAIN.map((bin, idx) => (
                <div
                  key={`r-${bin.hex}`}
                  className={`oracle-legend-cell ${hoverProbe?.binIndex === idx ? "is-highlighted" : ""}`}
                  style={{ background: bin.hex }}
                  title={`${bin.value} mm/h`}
                />
              ))}
            </div>
            <span className="oracle-legend-unit" style={{ marginLeft: 8 }}>
              {t.legendSnow}
            </span>
            <div className="oracle-legend-swatches">
              {KEY_COLORS_SNOW_SNOW.map((bin, idx) => (
                <div
                  key={`s-${bin.hex}`}
                  className={`oracle-legend-cell ${
                    hoverProbe?.binIndex === KEY_COLORS_SNOW_RAIN.length + idx ? "is-highlighted" : ""
                  }`}
                  style={{ background: bin.hex }}
                  title={`${bin.value} mm/h`}
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="oracle-legend-row">
              <span className="oracle-legend-unit">
                {layer === "lame" ? t.legendAccumulation : t.legendRainRate}
              </span>
              <div className="oracle-legend-swatches">
                {(layer === "lame" ? KEY_COLORS_LAME : KEY_COLORS_RAIN).map((bin, idx) => (
                  <div
                    key={`${bin.hex}-${idx}`}
                    className={`oracle-legend-cell ${hoverProbe?.binIndex === idx ? "is-highlighted" : ""}`}
                    style={{ background: bin.hex }}
                    title={bin.dbz ? `${bin.value} mm/h (${bin.dbz} dBZ)` : `${bin.value} mm`}
                  />
                ))}
              </div>
            </div>
            <div className="oracle-legend-ticks">
              {ticks.map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="oracle-hazard-strip" aria-hidden="true" />

      <div className="oracle-timeline-body">
        <div className="oracle-timeline-row">
          <div className="oracle-transport">
            <button
              type="button"
              className="oracle-icon-only-btn"
              onClick={onStepBack}
              disabled={frames.length <= 1}
              aria-label={t.tooltipPrevFrame}
              title={t.tooltipPrevFrame}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className={`oracle-icon-only-btn ${isPlaying ? "is-active" : ""}`}
              onClick={onTogglePlay}
              disabled={frames.length <= 1}
              aria-label={isPlaying ? t.tooltipPause : t.tooltipPlay}
              title={isPlaying ? t.tooltipPause : t.tooltipPlay}
            >
              {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button
              type="button"
              className="oracle-icon-only-btn"
              onClick={onStepForward}
              disabled={frames.length <= 1}
              aria-label={t.tooltipNextFrame}
              title={t.tooltipNextFrame}
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              className="oracle-icon-only-btn"
              onClick={onJumpLatest}
              disabled={frames.length <= 1 || currentIndex === maxIndex}
              aria-label={t.tooltipJumpLatest}
              title={t.tooltipJumpLatest}
            >
              <SkipForward size={15} />
            </button>

            <div className="oracle-seg" role="group" aria-label="Speed">
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  className="oracle-seg-btn"
                  aria-pressed={speed === sp}
                  onClick={() => onSpeedChange(sp)}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>

          <div className="oracle-frame-readout">
            <span className="oracle-frame-clock">{frame ? frame.timeLocalShort : "--:--"}</span>
            <span className="oracle-frame-date">
              {frame
                ? `${formatFrameDate(frame.unixTime, frame.dateLongFr)} · ${frame.timeUtcShort}Z`
                : t.timelineWaiting}
            </span>
            <span className="oracle-frame-idx">
              {frames.length > 0
                ? `[${String(currentIndex + 1).padStart(2, "0")}/${String(frames.length).padStart(2, "0")}]`
                : "[00/00]"}
            </span>
          </div>
        </div>

        <div className="oracle-scrub-zone" onMouseMove={handleScrubHover}>
          <input
            type="range"
            className="oracle-scrubber"
            min={0}
            max={maxIndex}
            step={1}
            value={Math.min(currentIndex, maxIndex)}
            disabled={frames.length <= 1}
            aria-label={t.tooltipScrubber}
            onChange={(e) => onSelectIndex(Number(e.target.value))}
          />

          <div className="oracle-tick-row" aria-hidden="true">
            {frames.map((f, idx) => (
              <span
                key={f.ts}
                className={`oracle-tick ${
                  idx === currentIndex ? "is-active" : loadedFrameTs.has(f.ts) ? "is-loaded" : ""
                }`}
                title={`${f.timeLocalShort} (${f.timeUtcShort} UTC)`}
                onMouseEnter={() => {
                  if (idx !== currentIndex) onSelectIndex(idx);
                }}
                onClick={() => onSelectIndex(idx)}
              />
            ))}
          </div>

          {frames.length > 0 && (
            <div className="oracle-tick-labels">
              <span>{firstFrame?.timeLocalShort}</span>
              <span>{midFrame?.timeLocalShort}</span>
              <span>{lastFrame?.timeLocalShort}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
