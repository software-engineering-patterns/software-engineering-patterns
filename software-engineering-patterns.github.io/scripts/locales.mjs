// The site's locale set, mirroring ../locales/*/ at the repository root.
// Single source of truth for the build scripts and the runtime UI
// ($lib/locales.js re-exports this). Every served code must have a
// ../locales/<code>/ directory with real content; the on-disk name of each
// locale's patterns directory is in ../spec/locale/locales.tsv.
/** @type {Record<string, string>} */
export const LOCALE_LABELS = {
  'en-us': 'English (US)',
  'zh-cn': '中文（中国）',
  'zh-001': '中文（全球）',
  'hi-in': 'हिन्दी (भारत)',
  'hi-001': 'हिन्दी (विश्व)',
  'ar-eg': 'العربية (مصر)',
  'ar-001': 'العربية (العالم)',
  'es-mx': 'Español (México)',
  'es-001': 'Español (internacional)',
  'es-es': 'Español (España)'
};

/** Each locale's name for its own language, for the "Translations" line. @type {Record<string, string>} */
export const LOCALE_ENDONYMS = {
  'en-us': 'English',
  'zh-cn': '中文',
  'zh-001': '中文',
  'hi-in': 'हिन्दी',
  'hi-001': 'हिन्दी',
  'ar-eg': 'العربية',
  'ar-001': 'العربية',
  'es-mx': 'Español',
  'es-001': 'Español',
  'es-es': 'Español'
};

/** The HTML lang attribute for each locale. @type {Record<string, string>} */
export const LOCALE_LANG = {
  'en-us': 'en-US',
  'zh-cn': 'zh-CN',
  'zh-001': 'zh',
  'hi-in': 'hi-IN',
  'hi-001': 'hi',
  'ar-eg': 'ar-EG',
  'ar-001': 'ar',
  'es-mx': 'es-MX',
  'es-001': 'es',
  'es-es': 'es-ES'
};

/** Right-to-left locales, which get <html dir="rtl">. */
export const RTL_LOCALES = ['ar-eg', 'ar-001'];

/** @param {string} code */
export function localeLabel(code) {
  return LOCALE_LABELS[code] ?? code;
}

const SERVED_LOCALE_CODES = ['en-us', 'zh-cn', 'zh-001', 'hi-in', 'hi-001', 'ar-eg', 'ar-001', 'es-mx', 'es-001', 'es-es'];

export const LOCALES = SERVED_LOCALE_CODES.map((code) => ({ code, label: localeLabel(code) }));
export const DEFAULT_LOCALE = 'en-us';
export const LOCALE_CODES = LOCALES.map((l) => l.code);

/**
 * One link per language for the home page's "Translations" line: the
 * world (-001) variant when a language has one, otherwise its first locale.
 * @returns {{ code: string, endonym: string }[]}
 */
export function translationLinks() {
  /** @type {Map<string, string>} */
  const byName = new Map();
  for (const code of LOCALE_CODES) {
    const name = LOCALE_ENDONYMS[code] ?? code;
    const current = byName.get(name);
    if (!current || code.endsWith('-001')) byName.set(name, code);
  }
  return [...byName].map(([endonym, code]) => ({ code, endonym })).sort((a, b) => a.endonym.localeCompare(b.endonym));
}

/** @param {string | undefined | null} locale */
export function isLocale(locale) {
  return !!locale && LOCALE_CODES.includes(locale);
}

/** @param {string | undefined | null} locale */
export function localePrefix(locale) {
  return locale ? `/${locale}` : '';
}
