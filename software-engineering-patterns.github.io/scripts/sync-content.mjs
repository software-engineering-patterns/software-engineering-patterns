#!/usr/bin/env node
// Copies the Markdown source from ../locales at the repository root into
// src/content/<locale>/ here:
//   ../locales/<locale>/index.md                       -> src/content/<locale>/index.md
//   ../locales/<locale>/<patterns-dir>/<slug>/index.md -> src/content/<locale>/patterns/<slug>.md
// <patterns-dir> is translated per locale on disk (patterns, 模式, ...; see
// ../spec/locale/locales.tsv), while the site's URLs always use /patterns/.
// Links in a locale's home page to its patterns directory are rewritten to
// the canonical name. Slugs are per locale and kept as they are.
// src/content/ is generated and git-ignored. Never edit it by hand; edit
// ../locales/ and re-run `pnpm run content` (the build runs it too).
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { LOCALE_CODES } from './locales.mjs';
import { localeInfo, slugMap, SOURCE_LOCALE } from '../../bin/locales.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const sourceLocales = path.resolve(root, '../locales');
const targetContent = path.resolve(root, 'src/content');

if (!existsSync(sourceLocales)) {
  console.error(`Source locales directory not found: ${sourceLocales}`);
  process.exit(1);
}

for (const locale of LOCALE_CODES) {
  const from = path.join(sourceLocales, locale);
  const to = path.join(targetContent, locale);
  if (!existsSync(from)) {
    console.error(`Missing locale in source: ${locale} (${from})`);
    process.exit(1);
  }
  const dirName = localeInfo(locale).patternsDir;
  rmSync(to, { recursive: true, force: true });
  mkdirSync(path.join(to, 'patterns'), { recursive: true });
  // While a locale is partly translated, a link to an entry it does not have
  // yet goes to the en-us page instead, so the site never links to a 404.
  const toSource = new Map();
  if (locale !== SOURCE_LOCALE) {
    for (const [en, { slug }] of slugMap(locale)) {
      if (!existsSync(path.join(from, dirName, slug, 'index.md'))) toSource.set(slug, en);
    }
  }
  const fallback = (text) =>
    toSource.size
      ? text.replace(/\]\(\.\.\/([^/)]+)\/\)/g, (m, slug) => (toSource.has(slug) ? `](/${SOURCE_LOCALE}/patterns/${toSource.get(slug)}/)` : m))
      : text;
  let count = 0;
  for (const entry of readdirSync(path.join(from, dirName), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(from, dirName, entry.name, 'index.md');
    if (!existsSync(file)) continue;
    writeFileSync(path.join(to, 'patterns', `${entry.name}.md`), fallback(readFileSync(file, 'utf8')));
    count++;
  }
  const home = path.join(from, 'index.md');
  if (existsSync(home)) {
    let text = readFileSync(home, 'utf8');
    if (dirName !== 'patterns') text = text.replaceAll(`](${dirName}/`, '](patterns/');
    text = text.replace(/\]\(patterns\/([^/)]+)\/\)/g, (m, slug) => (toSource.has(slug) ? `](/${SOURCE_LOCALE}/patterns/${toSource.get(slug)}/)` : m));
    writeFileSync(path.join(to, 'index.md'), text);
  }
  console.log(`Synced ${count} entries into src/content/${locale}/patterns/`);
}
