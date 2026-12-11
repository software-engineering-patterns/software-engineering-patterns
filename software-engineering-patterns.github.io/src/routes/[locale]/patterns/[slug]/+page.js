import { error } from '@sveltejs/kit';
import { getManifest } from '#lib/manifests.js';
import { LOCALE_CODES } from '#lib/locales.js';

export const prerender = true;

export function entries() {
  return LOCALE_CODES.flatMap((locale) => getManifest(locale).order.map((slug) => ({ locale, slug })));
}

/** Every entry's compiled Markdown, loaded on demand. */
const modules = import.meta.glob('/src/content/*/patterns/*.md');

export async function load({ params }) {
  const manifest = getManifest(params.locale);
  const entry = manifest.entries[params.slug];
  if (!entry) error(404, 'Entry not found');
  const category = manifest.categories.find((c) => c.slug === entry.category);
  const siblings = category?.entries ?? [];
  const index = siblings.indexOf(entry.slug);
  const prev = index > 0 ? manifest.entries[siblings[index - 1]] : null;
  const next = index >= 0 && index < siblings.length - 1 ? manifest.entries[siblings[index + 1]] : null;

  // A universal load may return a component, because it re-runs in the
  // browser on client-side navigation.
  const loader = modules[`/src/content/${params.locale}/patterns/${params.slug}.md`];
  if (!loader) error(404, 'Entry not found');
  const mod = /** @type {{ default: import('svelte').Component }} */ (await loader());
  return { entry, category, prev, next, content: mod.default };
}
