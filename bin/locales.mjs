// Shared locale helpers for the repository tools (validate, generate-index,
// translate). The locale list lives in spec/locale/locales.tsv; per-locale
// titles, slugs, categories, and section headings live in spec/locale/<code>/.
// en-us is the source locale; every other locale maps each en-us slug to its
// own slug, and pages correspond through byte-identical .locale-peer-id files.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCE_LOCALE = 'en-us';

const tsv = (file) =>
  readFileSync(path.join(root, file), 'utf8').trim().split('\n').slice(1).filter(Boolean).map((l) => l.split('\t'));

/** @returns {{code: string, label: string, endonym: string, patternsDir: string, source: string}[]} */
export function readLocales() {
  return tsv('spec/locale/locales.tsv').map(([code, label, endonym, patternsDir, source]) => ({ code, label, endonym, patternsDir, source: source ?? '' }));
}

export function localeInfo(code) {
  const info = readLocales().find((l) => l.code === code);
  if (!info) throw new Error(`Unknown locale: ${code} (see spec/locale/locales.tsv)`);
  return info;
}

/** The locale whose spec files (titles, slugs, headings) this locale reuses: zh-001 reuses zh-cn. */
export function specLocale(code) {
  let info = localeInfo(code);
  while (info.source && info.source !== SOURCE_LOCALE && !existsSync(path.join(root, 'spec/locale', info.code, 'patterns.tsv'))) info = localeInfo(info.source);
  return info.code;
}

export function patternsPath(code) {
  return path.join(root, 'locales', code, localeInfo(code).patternsDir);
}

/** The en-us catalog: rows of {slug, title, category, kind}. */
export function sourceCatalog() {
  return tsv('spec/patterns.tsv').map(([slug, title, category, kind]) => ({ slug, title, category, kind }));
}

/** Map of en-us slug to {slug, title} in the given locale. */
export function slugMap(code) {
  if (code === SOURCE_LOCALE) return new Map(sourceCatalog().map((r) => [r.slug, { slug: r.slug, title: r.title }]));
  return new Map(tsv(`spec/locale/${specLocale(code)}/patterns.tsv`).map(([en, slug, title]) => [en, { slug, title }]));
}

/** Categories in catalog order: {slug, title, description}. Category slugs are identifiers shared by every locale. */
export function categories(code) {
  const file = code === SOURCE_LOCALE ? 'spec/categories.tsv' : `spec/locale/${specLocale(code)}/categories.tsv`;
  return tsv(file).map(([slug, title, description]) => ({ slug, title, description }));
}

/** Map of English section heading to this locale's heading. */
export function headings(code) {
  if (code === SOURCE_LOCALE) return new Map();
  return new Map(tsv(`spec/locale/${specLocale(code)}/headings.tsv`));
}
