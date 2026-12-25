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
  panelProbe: string;
  panelPinned: string;
  panelAnalysis: string;
  panelDistribution: string;
  panelEvolution: string;
  panelVisibleGauges: string;
  panelSources: string;
  viewportAreaLabel: string;
  analysisMeanWet: string;
  gaugesWetLabel: string;
  gaugesMaxLabel: string;
  gaugesMeanWetLabel: string;
  gaugesTopLabel: string;
  gaugesNoneVisible: string;
  tooltipUnpin: string;
  pinnedWindowPeak: string;
  pinnedEstAccum: string;
  pinnedHint: string;
  pinnedLoading: string;
  pinnedHdTag: string;
  pinnedLocalChart: string;
  probeGroundGauge: string;
  probeBorderInterpolated: string;
  toggleStations: string;
  labelStationPeriod: string;
  labelStationNetwork: string;
  networkOfficial: string;
  networkAll: string;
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
  toggleRelief: string;
  toggleGrid: string;
  labelBasemap: string;
  basemapOpenTopo: string;
  basemapIgn: string;
  basemapOrtho: string;
  basemapRadar: string;
  creditOpenTopo: string;
  creditIgn: string;
  creditOrtho: string;
  stateOn: string;
  stateOff: string;
  stateNerv: string;
  stateRaw: string;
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
    panelProbe: "CURSOR PROBE",
    panelPinned: "PINNED POINT HD",
    panelAnalysis: "VIEWPORT ANALYSIS",
    panelDistribution: "INTENSITY DISTRIBUTION",
    panelEvolution: "VIEWPORT EVOLUTION",
    panelVisibleGauges: "VISIBLE GAUGES",
    panelSources: "SOURCES & SHORTCUTS",
    viewportAreaLabel: "AREA",
    analysisMeanWet: "MEAN WET",
    gaugesWetLabel: "WET / TOTAL",
    gaugesMaxLabel: "MAX GAUGE",
    gaugesMeanWetLabel: "MEAN WET",
    gaugesTopLabel: "TOP VISIBLE STATIONS",
    gaugesNoneVisible: "No gauges inside current map extent.",
    tooltipUnpin: "Unpin HD point",
    pinnedWindowPeak: "WINDOW PEAK",
    pinnedEstAccum: "EST. ACCUM.",
    pinnedHint: "Click map to pin an HD (z4) point with local timeline.",
    pinnedLoading: "Sampling HD z4 tiles...",
    pinnedHdTag: "HD Z4",
    pinnedLocalChart: "Local HD curve",
    probeGroundGauge: "NEAREST GAUGE",
    probeBorderInterpolated: "Border interpolated",
    toggleStations: "Rain gauges",
    labelStationPeriod: "Gauge window",
    labelStationNetwork: "Gauge network",
    networkOfficial: "OFFICIAL",
    networkAll: "ALL",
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
    toggleRelief: "Topographic relief",
    toggleGrid: "Coordinate grid",
    labelBasemap: "Base map",
    basemapOpenTopo: "OPENTOPO",
    basemapIgn: "PLAN IGN",
    basemapOrtho: "SATELLITE",
    basemapRadar: "RADAR",
    creditOpenTopo: "© OpenTopoMap · OSM",
    creditIgn: "© IGN · Plan IGN v2",
    creditOrtho: "© IGN · Orthophotos HD",
    stateOn: "ON",
    stateOff: "OFF",
    stateNerv: "NERV",
    stateRaw: "RAW",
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
    chartFooter: "Percentage of current visible radar area",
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
    panelProbe: "SONDE CURSEUR",
    panelPinned: "POINT ÉPINGLÉ HD",
    panelAnalysis: "ANALYSE EMPRISE",
    panelDistribution: "RÉPARTITION INTENSITÉ",
    panelEvolution: "ÉVOLUTION EMPRISE",
    panelVisibleGauges: "PLUVIOMÈTRES EMPRISE",
    panelSources: "SOURCES & RACCOURCIS",
    viewportAreaLabel: "SURFACE",
    analysisMeanWet: "MOY. PLUIE",
    gaugesWetLabel: "ACTIVES / TOTAL",
    gaugesMaxLabel: "MAX RELEVÉ",
    gaugesMeanWetLabel: "MOY. PLUIE",
    gaugesTopLabel: "MAX STATIONS VISIBLES",
    gaugesNoneVisible: "Aucune station dans l'emprise affichée.",
    tooltipUnpin: "Désépingler le point HD",
    pinnedWindowPeak: "PIC FENÊTRE",
    pinnedEstAccum: "CUMUL EST.",
    pinnedHint: "Cliquer sur la carte pour épingler un point HD (z4).",
    pinnedLoading: "Échantillonnage tuiles HD z4...",
    pinnedHdTag: "HD Z4",
    pinnedLocalChart: "Courbe locale HD",
    probeGroundGauge: "PLUVIO. PROCHE",
    probeBorderInterpolated: "Interpolé hors bordure",
    toggleStations: "Pluviomètres sol",
    labelStationPeriod: "Période relevé",
    labelStationNetwork: "Réseau stations",
    networkOfficial: "OFFICIEL",
    networkAll: "TOUTES",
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
    toggleRelief: "Relief topographique",
    toggleGrid: "Grille coordonnées",
    labelBasemap: "Fond de carte",
    basemapOpenTopo: "OPENTOPO",
    basemapIgn: "PLAN IGN",
    basemapOrtho: "SATELLITE",
    basemapRadar: "RADAR",
    creditOpenTopo: "© OpenTopoMap · OSM",
    creditIgn: "© IGN · Plan IGN v2",
    creditOrtho: "© IGN · Orthophotos HD",
    stateOn: "ON",
    stateOff: "OFF",
    stateNerv: "NERV",
    stateRaw: "BRUT",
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
    chartFooter: "Part de la zone radar actuellement affichée",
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
