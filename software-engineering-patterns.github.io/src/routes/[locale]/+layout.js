import { error } from '@sveltejs/kit';
import { LOCALE_CODES } from '#lib/locales.js';

export const prerender = true;

// A locale segment is valid only when it is exactly a served locale code.
// Pages under [locale]/ are reached by [locale]/+page.js's entries() and the
// prerender crawler, plus each [slug] route's own entries().
export function load({ params }) {
  if (!LOCALE_CODES.includes(params.locale)) {
    error(404, 'Locale not found');
  }
  return { locale: params.locale };
}
