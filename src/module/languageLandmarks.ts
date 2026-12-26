export type LandmarkKey =
  | "zh"
  | "zh-hant"
  | "ja"
  | "en"
  | "ko"
  | "fr"
  | "de"
  | "es"
  | "pt"
  | "tr"
  | "ru"
  | "ar"
  | "it"
  | "default";

const DEFAULT_LANDMARK_BASE = "/themes/theme-sakura/assets/images/landmarks";

const EXACT_LOCALE_LANDMARK_MAP: Readonly<Record<string, LandmarkKey>> = {
  "zh-cn": "zh",
  "zh-sg": "zh",
  "zh-hans": "zh",
  "zh-hans-cn": "zh",
  "zh-hans-sg": "zh",
  "zh-tw": "zh-hant",
  "zh-hk": "zh-hant",
  "zh-mo": "zh-hant",
  "zh-hant": "zh-hant",
  "zh-hant-tw": "zh-hant",
  "zh-hant-hk": "zh-hant",
  "zh-hant-mo": "zh-hant",
};

const PRIMARY_LOCALE_LANDMARK_MAP: Readonly<Record<string, LandmarkKey>> = {
  zh: "zh",
  ja: "ja",
  en: "en",
  ko: "ko",
  fr: "fr",
  de: "de",
  es: "es",
  pt: "pt",
  tr: "tr",
  ru: "ru",
  ar: "ar",
  it: "it",
};

export function resolveLandmarkKey(locale: string): LandmarkKey {
  const normalized = locale.trim().toLowerCase().replace(/_/g, "-");
  if (!normalized) {
    return "default";
  }

  const exactMatch = EXACT_LOCALE_LANDMARK_MAP[normalized];
  if (exactMatch) {
    return exactMatch;
  }

  const primaryTag = normalized.split("-")[0];
  const primaryMatch = PRIMARY_LOCALE_LANDMARK_MAP[primaryTag];
  if (primaryMatch) {
    return primaryMatch;
  }

  return "default";
}

export function getLandmarkAssetUrl(baseUrl: string | undefined, locale: string): string {
  const key = resolveLandmarkKey(locale);
  const rawBase = baseUrl && baseUrl.trim() ? baseUrl.trim() : DEFAULT_LANDMARK_BASE;
  const queryIndex = rawBase.indexOf("?");
  const basePath = (queryIndex >= 0 ? rawBase.slice(0, queryIndex) : rawBase).replace(/\/+$/, "");
  const querySuffix = queryIndex >= 0 ? rawBase.slice(queryIndex) : "";
  return `${basePath}/${key}.svg${querySuffix}`;
}
