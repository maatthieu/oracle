import { useEffect, useState } from "react";
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Tv,
  Volume2,
  VolumeX,
} from "lucide-react";
import { EvaCountdownDigits, EvaStatusPlate, type EvaStatusTone, type OracleEvaTheme } from "./evangelion";
import { useI18n } from "../i18n/I18nContext";
import {
  formatCountdownParts,
  getMsUntilNextFiveMinuteSlot,
  getNextFiveMinuteSlotMs,
  type DataMode,
} from "../lib/meteociel";

interface TopTelemetryBarProps {
  mode: DataMode;
  error: string | null;
  isLoadingItems: boolean;
  autoRefresh: boolean;
  theme: OracleEvaTheme;
  halation: boolean;
  soundOn: boolean;
  leftOpen: boolean;
  rightOpen: boolean;
  onThemeChange: (theme: OracleEvaTheme) => void;
  onToggleHalation: () => void;
  onToggleSound: () => void;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onRefresh: () => void;
}

const THEME_OPTIONS: { id: OracleEvaTheme; label: string }[] = [
  { id: "original", label: "ORIGINAL" },
  { id: "red", label: "RED" },
  { id: "modern", label: "MODERN" },
  { id: "mono", label: "MONO" },
];

export function TopTelemetryBar({
  mode,
  error,
  isLoadingItems,
  autoRefresh,
  theme,
  halation,
  soundOn,
  leftOpen,
  rightOpen,
  onThemeChange,
  onToggleHalation,
  onToggleSound,
  onToggleLeft,
  onToggleRight,
  onRefresh,
}: TopTelemetryBarProps) {
  const { locale, setLocale, t } = useI18n();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const showCountdown = mode === "live" && autoRefresh;

  useEffect(() => {
    const stepMs = showCountdown ? 100 : 1000;
    const id = window.setInterval(() => setNowMs(Date.now()), stepMs);
    return () => window.clearInterval(id);
  }, [showCountdown]);

  const now = new Date(nowMs);
  const nextSlotMs = getNextFiveMinuteSlotMs(nowMs);
  const remainingMs = getMsUntilNextFiveMinuteSlot(nowMs);
  const countdown = formatCountdownParts(remainingMs);

  const timeFmt = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parisTime = timeFmt.format(now);
  const nextSlotLabel = timeFmt.format(new Date(nextSlotMs));

  const utcTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now);

  const statusTone: EvaStatusTone = error
    ? "alert"
    : isLoadingItems
      ? "warn"
      : mode === "live"
        ? "ok"
        : "warn";

  const statusLabel = error
    ? t.statusError
    : isLoadingItems
      ? t.statusSyncing
      : mode === "live"
        ? t.statusLive
        : t.statusArchive;

  return (
    <header className="oracle-topbar">
      <div className="oracle-topbar-left">
        <button
          type="button"
          className="oracle-icon-only-btn"
          aria-label={t.tooltipToggleLeft}
          title={t.tooltipToggleLeft}
          aria-pressed={leftOpen}
          onClick={onToggleLeft}
        >
          {leftOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
        </button>

        <div className="oracle-brand-stack">
          <span className="oracle-brand-title">{t.brandTitle}</span>
          <span className="oracle-brand-sub">{t.brandSubtitle}</span>
        </div>
      </div>

      <div className="oracle-topbar-center">
        <EvaStatusPlate tone={statusTone} label={statusLabel} />

        <div className="oracle-clocks">
          <div className="oracle-clock-block">
            <span className="oracle-clock-label">{t.clockParis}</span>
            <span className="oracle-clock-value is-accent">{parisTime}</span>
          </div>
          <div className="oracle-clock-sep" />
          <div className="oracle-clock-block">
            <span className="oracle-clock-label">{t.clockUtc}</span>
            <span className="oracle-clock-value">{utcTime}</span>
          </div>
        </div>

        {showCountdown && (
          <div className="oracle-seven-seg-box" title={`${t.clockNextSync} · ${nextSlotLabel}`}>
            <span className="oracle-clock-label">{t.clockNextSync}</span>
            <EvaCountdownDigits
              mins={countdown.mins}
              secs={countdown.secs}
              centis={countdown.centis}
              className="oracle-seven-seg-svg"
            />
          </div>
        )}
      </div>

      <div className="oracle-topbar-right">
        <button
          type="button"
          className="oracle-icon-only-btn"
          aria-label={t.tooltipSync}
          title={t.tooltipSync}
          onClick={onRefresh}
        >
          <RefreshCw size={15} className={isLoadingItems ? "animate-spin" : undefined} />
        </button>

        <div className="oracle-seg" role="group" aria-label="Language">
          <button
            type="button"
            className="oracle-seg-btn"
            aria-pressed={locale === "en"}
            onClick={() => setLocale("en")}
          >
            EN
          </button>
          <button
            type="button"
            className="oracle-seg-btn"
            aria-pressed={locale === "fr"}
            onClick={() => setLocale("fr")}
          >
            FR
          </button>
        </div>

        <div className="oracle-seg" role="group" aria-label="Theme">
          {THEME_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className="oracle-seg-btn"
              aria-pressed={theme === opt.id}
              onClick={() => onThemeChange(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="oracle-icon-only-btn"
          aria-label={soundOn ? t.tooltipAudioOn : t.tooltipAudioOff}
          title={soundOn ? t.tooltipAudioOn : t.tooltipAudioOff}
          aria-pressed={soundOn}
          onClick={onToggleSound}
        >
          {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>

        <button
          type="button"
          className="oracle-icon-only-btn"
          aria-label={t.tooltipCrt}
          title={t.tooltipCrt}
          aria-pressed={halation}
          onClick={onToggleHalation}
        >
          <Tv size={15} />
        </button>

        <button
          type="button"
          className="oracle-icon-only-btn"
          aria-label={t.tooltipToggleRight}
          title={t.tooltipToggleRight}
          aria-pressed={rightOpen}
          onClick={onToggleRight}
        >
          {rightOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
        </button>
      </div>
    </header>
  );
}
