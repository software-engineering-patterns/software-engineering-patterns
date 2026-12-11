// The site's locale set, mirroring ../locales/*/ at the repository root.
// Single source of truth for the build scripts and the runtime UI
// ($lib/locales.js re-exports this). Every code here must have a
// ../locales/<code>/patterns/ directory with real content.
/** @type {Record<string, string>} */
export const LOCALE_LABELS = {
  'en-us': 'English (US)'
};

/** @param {string} code */
export function localeLabel(code) {
  return LOCALE_LABELS[code] ?? code;
}

const SERVED_LOCALE_CODES = ['en-us'];

export const LOCALES = SERVED_LOCALE_CODES.map((code) => ({ code, label: localeLabel(code) }));
export const DEFAULT_LOCALE = 'en-us';
export const LOCALE_CODES = LOCALES.map((l) => l.code);

/** @param {string | undefined | null} locale */
export function isLocale(locale) {
  return !!locale && LOCALE_CODES.includes(locale);
}

/** @param {string | undefined | null} locale */
export function localePrefix(locale) {
  return locale ? `/${locale}` : '';
}
