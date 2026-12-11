import { error } from '@sveltejs/kit';
import { getManifest, KINDS, entriesOfKind } from '#lib/manifests.js';
import { LOCALE_CODES } from '#lib/locales.js';

export const prerender = true;

export function entries() {
  return LOCALE_CODES.flatMap((locale) => KINDS.map((kind) => ({ locale, kind })));
}

export function load({ params }) {
  if (!KINDS.includes(params.kind)) error(404, 'Kind not found');
  const manifest = getManifest(params.locale);
  const groups = manifest.categories
    .map((c) => ({ category: c, entries: c.entries.map((s) => manifest.entries[s]).filter((e) => e.kind === params.kind) }))
    .filter((g) => g.entries.length);
  return { kind: params.kind, groups, count: entriesOfKind(manifest, params.kind).length };
}
