import { error } from '@sveltejs/kit';
import { getManifest } from '#lib/manifests.js';
import { LOCALE_CODES } from '#lib/locales.js';

export const prerender = true;

export function entries() {
  return LOCALE_CODES.flatMap((locale) => getManifest(locale).categories.map((c) => ({ locale, category: c.slug })));
}

export function load({ params }) {
  const manifest = getManifest(params.locale);
  const category = manifest.categories.find((c) => c.slug === params.category);
  if (!category) error(404, 'Category not found');
  return { category, entries: category.entries.map((slug) => manifest.entries[slug]) };
}
