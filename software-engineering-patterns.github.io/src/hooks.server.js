import { LOCALE_LANG, DEFAULT_LOCALE, RTL_LOCALES } from '../scripts/locales.mjs';

/**
 * Sets <html lang> (and dir for right-to-left locales) to the page's locale while prerendering.
 * @param {{ event: { params: Record<string, string | undefined> }, resolve: (event: any, options?: any) => any }} input
 */
export async function handle({ event, resolve }) {
  const locale = event.params.locale ?? DEFAULT_LOCALE;
  const lang = LOCALE_LANG[locale] ?? LOCALE_LANG[DEFAULT_LOCALE];
  const dir = RTL_LOCALES.includes(locale) ? ' dir="rtl"' : '';
  return resolve(event, {
    transformPageChunk: (/** @type {{ html: string }} */ { html }) => html.replace('<html lang="en-US"', `<html lang="${lang}"${dir}`)
  });
}
