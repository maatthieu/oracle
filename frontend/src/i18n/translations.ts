export type Locale = "en" | "fr";

export interface TranslationDict {
  brandTitle: string;
  brandSubtitle: string;
  statusLive: string;
  statusArchive: string;
  statusSyncing: string;
  statusError: string;
  clockParis: string;
  clockUtc: string;
  clockNextSync: string;
  tooltipToggleLeft: string;
  tooltipToggleRight: string;
  tooltipSync: string;
  tooltipAudioOn: string;
  tooltipAudioOff: string;
  tooltipCrt: string;
  tooltipZoomIn: string;
  tooltipZoomOut: string;
  tooltipResetView: string;
  tooltipPlay: string;
  tooltipPause: string;
  tooltipPrevFrame: string;
  tooltipNextFrame: string;
  tooltipJumpLatest: string;
  tooltipScrubber: string;
  panelTemporal: string;
  panelPrecipitation: string;
  panelLayers: string;
  panelSectors: string;
  panelMagi: string;
  panelProbe: string;
  panelAnalysis: string;
  panelDistribution: string;
  panelEvolution: string;
  panelSources: string;
  modeLive: string;
  modeArchive: string;
  labelWindow: string;
  labelAutoRefresh: string;
  labelArchiveDate: string;
  labelArchiveHour: string;
  labelQuickHistory: string;
  presetYesterday: string;
  preset7d: string;
  layerRain: string;
  layerSnow: string;
  layerAccumulation: string;
  labelAccumulationPeriod: string;
  toggleNervDark: string;
  toggleLightning: string;
  toggleCities: string;
  toggleRoads: string;
  toggleRivers: string;
  toggleRelief: string;
  toggleGrid: string;
  stateOn: string;
  stateOff: string;
  stateNerv: string;
  stateRaw: string;
  magiFeed: string;
  magiRadar: string;
  magiArchive: string;
  magiOk: string;
  magiSync: string;
  magiErr: string;
  magiInit: string;
  magiActive: string;
  magiStandby: string;
  probeIntensity: string;
  probeReflectivity: string;
  probeCoordinates: string;
  probeNearestCity: string;
  probeHoverPrompt: string;
  probeOutOfRange: string;
  probeDry: string;
  probeLoading: string;
  catTrace: string;
  catDrizzle: string;
  catLight: string;
  catModerate: string;
  catHeavy: string;
  catStrong: string;
  catIntense: string;
  catExtreme: string;
  catRainPrefix: string;
  catSnowPrefix: string;
  analysisAlertLabel: string;
  analysisCoverage: string;
  analysisPeak: string;
  analysisHeavyCells: string;
  analysisPeakDbz: string;
  alertNominal: string;
  alertWatch: string;
  alertWarning: string;
  alertCritical: string;
  bandDrizzle: string;
  bandLight: string;
  bandModerate: string;
  bandHeavy: string;
  bandIntense: string;
  bandExtreme: string;
  chartCoverage: string;
  chartHeavy: string;
  chartFooter: string;
  chartWaiting: string;
  hudLivePrefix: string;
  hudArchivePrefix: string;
  hudTitleRain: string;
  hudTitleSnow: string;
  hudTitleLame5: string;
  hudTitleLame1: string;
  hudTitleLame3: string;
  hudTitleLame2: string;
  hudTitleLame6: string;
  hudTitleLame7: string;
  hudTitleLame4: string;
  hudInit: string;
  bannerAcquiring: string;
  bannerErrorPrefix: string;
  legendRainRate: string;
  legendAccumulation: string;
  legendRain: string;
  legendSnow: string;
  timelineWaiting: string;
  timelineLatest: string;
  timelineEndArchive: string;
  sectorFrance: string;
  sectorCorsica: string;
  sourceRadarLabel: string;
  sourceEngineLabel: string;
  sourceUiLabel: string;
  sourceShortcutsLabel: string;
  sourceShortcutsDesc: string;
  errorEmptyFrames: string;
}

export const TRANSLATIONS: Record<Locale, TranslationDict> = {
  en: {
    brandTitle: "ORACLE // FRANCE RADAR",
    brandSubtitle: "HIGH-DEFINITION PRECIPITATION MONITOR · METEOCIEL / METEO-FRANCE",
    statusLive: "LIVE · 5 MIN",
    statusArchive: "ARCHIVE",
    statusSyncing: "SYNCING",
    statusError: "LINK LOST",
    clockParis: "PARIS LOCAL",
    clockUtc: "UTC",
    clockNextSync: "NEXT SYNC",
    tooltipToggleLeft: "Toggle command drawer",
    tooltipToggleRight: "Toggle telemetry drawer",
    tooltipSync: "Refresh radar feed (R)",
    tooltipAudioOn: "Mute interface sound effects",
    tooltipAudioOff: "Enable interface sound effects",
    tooltipCrt: "Toggle CRT scanlines and glow",
    tooltipZoomIn: "Zoom in",
    tooltipZoomOut: "Zoom out",
    tooltipResetView: "Reset France view",
    tooltipPlay: "Play animation (Space)",
    tooltipPause: "Pause animation (Space)",
    tooltipPrevFrame: "Previous frame (Left Arrow)",
    tooltipNextFrame: "Next frame (Right Arrow)",
    tooltipJumpLatest: "Jump to latest frame (End)",
    tooltipScrubber: "Radar timeline scrubber",
    panelTemporal: "TEMPORAL FEED",
    panelPrecipitation: "PRECIPITATION",
    panelLayers: "MAP LAYERS",
    panelSectors: "FRANCE SECTORS",
    panelMagi: "MAGI DIAGNOSTICS",
    panelProbe: "CURSOR PROBE",
    panelAnalysis: "FRANCE ANALYSIS",
    panelDistribution: "INTENSITY DISTRIBUTION",
    panelEvolution: "TEMPORAL EVOLUTION",
    panelSources: "SOURCES & SHORTCUTS",
    modeLive: "LIVE",
    modeArchive: "ARCHIVES",
    labelWindow: "Observation window",
    labelAutoRefresh: "Auto refresh (5 min)",
    labelArchiveDate: "Date (since 2020)",
    labelArchiveHour: "End hour",
    labelQuickHistory: "Quick jump back",
    presetYesterday: "YEST.",
    preset7d: "-7D",
    layerRain: "RAIN HD",
    layerSnow: "RAIN/SNOW",
    layerAccumulation: "ACCUM.",
    labelAccumulationPeriod: "Accumulation window",
    toggleNervDark: "NERV dark mode",
    toggleLightning: "Lightning strikes",
    toggleCities: "Cities overlay",
    toggleRoads: "Major roads",
    toggleRivers: "Rivers",
    toggleRelief: "Topographic relief",
    toggleGrid: "Coordinate grid",
    stateOn: "ON",
    stateOff: "OFF",
    stateNerv: "NERV",
    stateRaw: "RAW",
    magiFeed: "FEED",
    magiRadar: "RADAR",
    magiArchive: "ARCHIVE",
    magiOk: "OK",
    magiSync: "SYNC",
    magiErr: "ERR",
    magiInit: "INIT",
    magiActive: "ACTIVE",
    magiStandby: "STBY",
    probeIntensity: "INTENSITY",
    probeReflectivity: "REFLECTIVITY",
    probeCoordinates: "COORDINATES",
    probeNearestCity: "NEAREST CITY",
    probeHoverPrompt: "HOVER MAP",
    probeOutOfRange: "OUT OF RANGE",
    probeDry: "DRY",
    probeLoading: "LOADING",
    catTrace: "TRACE",
    catDrizzle: "DRIZZLE",
    catLight: "LIGHT",
    catModerate: "MODERATE",
    catHeavy: "HEAVY",
    catStrong: "STRONG",
    catIntense: "INTENSE",
    catExtreme: "EXTREME",
    catRainPrefix: "RAIN",
    catSnowPrefix: "SNOW",
    analysisAlertLabel: "SIGNAL STATUS",
    analysisCoverage: "COVERAGE",
    analysisPeak: "PEAK",
    analysisHeavyCells: "HEAVY CELLS",
    analysisPeakDbz: "PEAK dBZ",
    alertNominal: "NOMINAL",
    alertWatch: "WATCH",
    alertWarning: "WARNING",
    alertCritical: "CRITICAL",
    bandDrizzle: "DRZ",
    bandLight: "LGT",
    bandModerate: "MOD",
    bandHeavy: "HVY",
    bandIntense: "INT",
    bandExtreme: "EXT",
    chartCoverage: "Coverage %",
    chartHeavy: "Heavy %",
    chartFooter: "Percentage of radar dome area",
    chartWaiting: "Analyzing frames...",
    hudLivePrefix: "LIVE // ",
    hudArchivePrefix: "ARCHIVE // ",
    hudTitleRain: "RAIN RADAR HD",
    hudTitleSnow: "RAIN / SNOW",
    hudTitleLame5: "ACCUMULATION 5 MIN",
    hudTitleLame1: "ACCUMULATION 3H",
    hudTitleLame3: "ACCUMULATION 12H",
    hudTitleLame2: "ACCUMULATION 24H",
    hudTitleLame6: "ACCUMULATION 48H",
    hudTitleLame7: "ACCUMULATION 72H",
    hudTitleLame4: "ACCUMULATION SINCE 06Z",
    hudInit: "INITIALIZING...",
    bannerAcquiring: "LOADING TILES",
    bannerErrorPrefix: "FEED ERROR: ",
    legendRainRate: "RATE mm/h",
    legendAccumulation: "ACCUM. mm",
    legendRain: "RAIN mm/h",
    legendSnow: "SNOW mm/h",
    timelineWaiting: "AWAITING FEED",
    timelineLatest: "LATEST",
    timelineEndArchive: "ARCHIVE END",
    sectorFrance: "FRANCE",
    sectorCorsica: "CORSICA",
    sourceRadarLabel: "Radar data",
    sourceEngineLabel: "Timestamp engine",
    sourceUiLabel: "UI system",
    sourceShortcutsLabel: "Shortcuts",
    sourceShortcutsDesc: "Space play/pause · Arrows step · End latest · R sync",
    errorEmptyFrames: "No radar frames available for the selected period.",
  },
  fr: {
    brandTitle: "ORACLE // RADAR FRANCE",
    brandSubtitle: "OBSERVATION PRÉCIPITATIONS HD · METEOCIEL / MÉTÉO-FRANCE",
    statusLive: "DIRECT · 5 MIN",
    statusArchive: "ARCHIVE",
    statusSyncing: "SYNCHRO",
    statusError: "LIAISON PERDUE",
    clockParis: "PARIS LOCAL",
    clockUtc: "UTC",
    clockNextSync: "MAJ DANS",
    tooltipToggleLeft: "Afficher ou masquer les commandes",
    tooltipToggleRight: "Afficher ou masquer la télémétrie",
    tooltipSync: "Actualiser le flux radar (R)",
    tooltipAudioOn: "Couper les effets sonores",
    tooltipAudioOff: "Activer les effets sonores",
    tooltipCrt: "Activer ou désactiver le rendu CRT",
    tooltipZoomIn: "Zoom avant",
    tooltipZoomOut: "Zoom arrière",
    tooltipResetView: "Recentrer sur la France",
    tooltipPlay: "Lancer l'animation (Espace)",
    tooltipPause: "Mettre en pause (Espace)",
    tooltipPrevFrame: "Image précédente (Flèche gauche)",
    tooltipNextFrame: "Image suivante (Flèche droite)",
    tooltipJumpLatest: "Aller à la dernière image (Fin)",
    tooltipScrubber: "Curseur temporel radar",
    panelTemporal: "FLUX TEMPOREL",
    panelPrecipitation: "PRÉCIPITATIONS",
    panelLayers: "CALQUES CARTE",
    panelSectors: "SECTEURS FRANCE",
    panelMagi: "DIAGNOSTIC MAGI",
    panelProbe: "SONDE CURSEUR",
    panelAnalysis: "ANALYSE FRANCE",
    panelDistribution: "RÉPARTITION INTENSITÉ",
    panelEvolution: "ÉVOLUTION TEMPORELLE",
    panelSources: "SOURCES & RACCOURCIS",
    modeLive: "DIRECT",
    modeArchive: "ARCHIVES",
    labelWindow: "Fenêtre d'observation",
    labelAutoRefresh: "Actualisation auto (5 min)",
    labelArchiveDate: "Date (depuis 2020)",
    labelArchiveHour: "Heure de fin",
    labelQuickHistory: "Accès rapide passé",
    presetYesterday: "HIER",
    preset7d: "-7J",
    layerRain: "PLUIE HD",
    layerSnow: "PLUIE/NEIGE",
    layerAccumulation: "CUMULS",
    labelAccumulationPeriod: "Période de cumul",
    toggleNervDark: "Mode sombre NERV",
    toggleLightning: "Impacts foudre",
    toggleCities: "Villes",
    toggleRoads: "Routes principales",
    toggleRivers: "Cours d'eau",
    toggleRelief: "Relief topographique",
    toggleGrid: "Grille coordonnées",
    stateOn: "ON",
    stateOff: "OFF",
    stateNerv: "NERV",
    stateRaw: "BRUT",
    magiFeed: "FLUX",
    magiRadar: "RADAR",
    magiArchive: "ARCHIVE",
    magiOk: "OK",
    magiSync: "SYNC",
    magiErr: "ERR",
    magiInit: "INIT",
    magiActive: "ACTIF",
    magiStandby: "VEILLE",
    probeIntensity: "INTENSITÉ",
    probeReflectivity: "RÉFLECTIVITÉ",
    probeCoordinates: "COORDONNÉES",
    probeNearestCity: "VILLE PROCHE",
    probeHoverPrompt: "SURVOLER",
    probeOutOfRange: "HORS PORTÉE",
    probeDry: "SEC",
    probeLoading: "CHARGEMENT",
    catTrace: "TRACE",
    catDrizzle: "BRUINE",
    catLight: "FAIBLE",
    catModerate: "MODÉRÉ",
    catHeavy: "SOUTENU",
    catStrong: "FORT",
    catIntense: "INTENSE",
    catExtreme: "EXTRÊME",
    catRainPrefix: "PLUIE",
    catSnowPrefix: "NEIGE",
    analysisAlertLabel: "ÉTAT SIGNAL",
    analysisCoverage: "COUVERTURE",
    analysisPeak: "PIC",
    analysisHeavyCells: "CELLULES FORTES",
    analysisPeakDbz: "PIC dBZ",
    alertNominal: "NOMINAL",
    alertWatch: "VIGILANCE",
    alertWarning: "ALERTE",
    alertCritical: "CRITIQUE",
    bandDrizzle: "BRU",
    bandLight: "FAI",
    bandModerate: "MOD",
    bandHeavy: "FOR",
    bandIntense: "INT",
    bandExtreme: "EXT",
    chartCoverage: "Couverture %",
    chartHeavy: "Fortes %",
    chartFooter: "Part de la zone couverte par le radar",
    chartWaiting: "Analyse des images...",
    hudLivePrefix: "DIRECT // ",
    hudArchivePrefix: "ARCHIVE // ",
    hudTitleRain: "RADAR PLUIE HD",
    hudTitleSnow: "PLUIE / NEIGE",
    hudTitleLame5: "LAME 5 MIN",
    hudTitleLame1: "LAME 3H",
    hudTitleLame3: "LAME 12H",
    hudTitleLame2: "LAME 24H",
    hudTitleLame6: "LAME 48H",
    hudTitleLame7: "LAME 72H",
    hudTitleLame4: "LAME DEPUIS 06Z",
    hudInit: "INITIALISATION...",
    bannerAcquiring: "CHARGEMENT TUILES",
    bannerErrorPrefix: "ERREUR FLUX : ",
    legendRainRate: "INT. mm/h",
    legendAccumulation: "CUMUL mm",
    legendRain: "PLUIE mm/h",
    legendSnow: "NEIGE mm/h",
    timelineWaiting: "EN ATTENTE DU FLUX",
    timelineLatest: "DERNIÈRE",
    timelineEndArchive: "FIN ARCHIVE",
    sectorFrance: "FRANCE",
    sectorCorsica: "CORSE",
    sourceRadarLabel: "Données radar",
    sourceEngineLabel: "Moteur horodatage",
    sourceUiLabel: "Système UI",
    sourceShortcutsLabel: "Raccourcis",
    sourceShortcutsDesc: "Espace lecture · Flèches image · Fin dernière · R sync",
    errorEmptyFrames: "Aucune image radar disponible pour cette période.",
  },
};
