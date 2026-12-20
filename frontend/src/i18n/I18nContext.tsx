import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { TRANSLATIONS, type Locale, type TranslationDict } from "./translations";

const STORAGE_KEY = "oracle.locale";

function detectInitialLocale(): Locale {
  if (typeof window === "undefined") return "en";
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === "en" || saved === "fr") return saved;
  const navLang = window.navigator.language.toLowerCase();
  return navLang.startsWith("fr") ? "fr" : "en";
}

interface I18nContextValue {
  locale: Locale;
  t: TranslationDict;
  setLocale: (locale: Locale) => void;
  formatFrameDate: (unixTime: number, fallback: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectInitialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const formatFrameDate = useCallback(
    (unixTime: number, fallback: string) => {
      if (!unixTime) return fallback;
      const fmt = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
        timeZone: "Europe/Paris",
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      return fmt.format(new Date(unixTime * 1000)).toUpperCase();
    },
    [locale],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      t: TRANSLATIONS[locale],
      setLocale,
      formatFrameDate,
    }),
    [locale, setLocale, formatFrameDate],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return ctx;
}
