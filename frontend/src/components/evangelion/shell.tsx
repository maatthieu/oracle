import type { ReactNode } from "react";
import { EvaPostProvider, EvaThemeProvider, type EvaTheme } from "./theme";
import "./styles/evangelion.css";
import "./styles/evangelion-themes.css";

export type OracleEvaTheme = "original" | "red" | "modern" | "mono";

/**
 * Vite-compatible adaptation of EvaShell from https://www.ff.bio/ui/evangelion.
 * Loads authentic EVA-UI tokens and supports amber ("original"), emergency "red",
 * "modern", and "mono" visual themes plus CRT halation post-processing.
 */
export function EvaShell({
  theme = "original",
  postProcessing = true,
  className,
  children,
}: {
  theme?: OracleEvaTheme;
  postProcessing?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const dataTheme = theme === "original" ? "amber" : theme;
  const isFui = theme === "modern" || theme === "mono";
  const providerTheme: EvaTheme = theme === "red" ? "original" : theme;

  return (
    <div className="eva-root">
      <div
        className={className ? `eu-shell ${className}` : "eu-shell"}
        data-theme={dataTheme}
        data-fui={isFui ? "" : undefined}
        data-halation={!postProcessing || theme === "mono" ? "off" : "on"}
      >
        <EvaThemeProvider value={providerTheme}>
          <EvaPostProvider enabled={postProcessing}>{children}</EvaPostProvider>
        </EvaThemeProvider>
      </div>
    </div>
  );
}
