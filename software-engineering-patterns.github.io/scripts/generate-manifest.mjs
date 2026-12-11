#!/usr/bin/env node
// Scans src/content/<locale>/patterns/*.md and writes one manifest per
// locale to src/lib/manifest/<locale>.json: every entry's front matter
// (title, category, kind, summary, aliases, tags, related) plus the
// category list and reading order that drive navigation.
// Category titles and order come from ../spec/categories.tsv; entry order
// within a category follows ../spec/patterns.tsv.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { LOCALE_CODES } from './locales.mjs';
import { parseFrontMatter } from '../../bin/front-matter.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const contentDir = path.resolve(root, 'src/content');
const outDir = path.resolve(root, 'src/lib/manifest');

const tsv = (file) =>
  readFileSync(path.resolve(root, '..', file), 'utf8').trim().split('\n').slice(1).map((l) => l.split('\t'));
const categoryRows = tsv('spec/categories.tsv');
const catalogOrder = new Map(tsv('spec/patterns.tsv').map(([slug], i) => [slug, i]));

mkdirSync(outDir, { recursive: true });
for (const locale of LOCALE_CODES) {
  const dir = path.join(contentDir, locale, 'patterns');
  const entries = {};
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const slug = file.replace(/\.md$/, '');
    const { data } = parseFrontMatter(readFileSync(path.join(dir, file), 'utf8'));
    entries[slug] = {
      slug,
      title: data.title ?? slug,
      category: data.category ?? '',
      kind: data.kind ?? 'pattern',
      summary: data.summary ?? '',
      aliases: Array.isArray(data.aliases) ? data.aliases : [],
      related: (Array.isArray(data.related) ? data.related : []).filter((s) => s !== slug)
    };
  }
  const rank = (slug) => catalogOrder.get(slug) ?? Number.MAX_SAFE_INTEGER;
  const categories = categoryRows
    .map(([slug, title, description]) => ({
      slug,
      title,
      description,
      entries: Object.values(entries)
        .filter((e) => e.category === slug)
        .sort((a, b) => rank(a.slug) - rank(b.slug) || a.title.localeCompare(b.title))
        .map((e) => e.slug)
    }))
    .filter((c) => c.entries.length);
  const known = new Set(categories.map((c) => c.slug));
  const orphans = Object.values(entries).filter((e) => !known.has(e.category));
  if (orphans.length) {
    console.error(`Entries with an unknown category: ${orphans.map((e) => `${e.slug} (${e.category})`).join(', ')}`);
    process.exit(1);
  }
  const order = categories.flatMap((c) => c.entries);
  const manifest = { generatedBy: 'scripts/generate-manifest.mjs', locale, categories, order, entries };
  writeFileSync(path.join(outDir, `${locale}.json`), JSON.stringify(manifest) + '\n');
  console.log(`Wrote src/lib/manifest/${locale}.json: ${order.length} entries in ${categories.length} categories.`);
}
