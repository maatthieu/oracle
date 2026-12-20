import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts.css";
import "./components/evangelion/styles/evangelion.css";
import "./components/evangelion/styles/evangelion-themes.css";
import "./components/evangelion/styles/evangelion-sync.css";
import "./components/evangelion/styles/evangelion-meter.css";
import "./components/evangelion/styles/evangelion-area-chart.css";
import "./styles/oracle.css";
import { I18nProvider } from "./i18n/I18nContext";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
);
