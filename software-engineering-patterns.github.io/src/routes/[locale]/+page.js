import { LOCALE_CODES } from '#lib/locales.js';

export const prerender = true;

export function entries() {
  return LOCALE_CODES.map((locale) => ({ locale }));
}

/** Each locale's home page renders ../locales/<locale>/index.md below the hero. */
const homes = import.meta.glob('/src/content/*/index.md');

export async function load({ params }) {
  const loader = homes[`/src/content/${params.locale}/index.md`];
  const mod = loader ? /** @type {{ default: import('svelte').Component }} */ (await loader()) : null;
  return { content: mod?.default ?? null };
}
