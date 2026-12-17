#!/usr/bin/env node
// Validate a translated locale against its en-us source.
// Usage: node bin/validate-locale.mjs <locale> [en-slug ...] [--complete]
// Checks each translated entry for: index.md, README.md symlink, the same
// .locale-peer-id as its en-us peer, front matter (title, slug, category,
// kind, summary, related), the "# Title" heading, the required sections in
// the locale's language and order, code blocks identical to en-us, links
// that resolve to the locale's slugs, no em-dashes, and no paragraph left in
// English. Entries not yet translated are counted, not reported, unless
// --complete is given or slugs are named.
import { readFileSync, existsSync, lstatSync, readlinkSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { parseFrontMatter } from './front-matter.mjs';
import { SOURCE_LOCALE, patternsPath, slugMap, sourceCatalog, headings } from './locales.mjs';
import { extractCode } from './translate.mjs';

const args = process.argv.slice(2);
const complete = args.includes('--complete');
const [locale, ...only] = args.filter((a) => !a.startsWith('--'));
if (!locale || locale === SOURCE_LOCALE) { console.error('usage: validate-locale.mjs <locale> [en-slug ...] [--complete]'); process.exit(2); }

const REQUIRED = {
  pattern: ['Summary', 'Intent', 'Problem', 'Context and forces', 'Solution', 'Structure', 'Example', 'When to use', 'When to not use', 'Trade-offs', 'Related patterns', 'References and further reading'],
  principle: ['Summary', 'Statement', 'Origin', 'Explanation', 'Example', 'When to use', 'When to not use', 'Applying the principle', 'Misapplication and limits', 'Trade-offs', 'Related patterns', 'References and further reading'],
  'anti-pattern': ['Summary', 'Symptoms', 'Causes', 'Consequences', 'Example', 'Refactored solution', 'When to use', 'When to not use', 'Related patterns', 'References and further reading'],
  'code-smell': ['Summary', 'Symptoms', 'Why it hurts', 'Causes', 'Example', 'Refactorings that help', 'When to use', 'When to not use', 'Related patterns', 'References and further reading'],
  refactoring: ['Summary', 'Motivation', 'Mechanics', 'Example', 'When to use', 'When to not use', 'Related patterns', 'References and further reading'],
};
const EM_DASH = String.fromCharCode(0x2014);
// The script each language is written in, and how much of it a translated
// paragraph needs: Han is counted per character, other scripts per word.
const SCRIPTS = { zh: { re: /\p{Script=Han}/gu, per: 'char' }, hi: { re: /[\p{Script=Devanagari}]+/gu, per: 'word' }, ar: { re: /[\p{Script=Arabic}]+/gu, per: 'word' },
  // Spanish shares the Latin script with English, so count Spanish function
  // words instead and compare them with English function words.
  es: { re: /(?<!\p{L})(?:el|la|los|las|de|del|que|y|en|un|una|por|para|con|es|se|su|sus|al|lo|como|más|cuando|cada|pero|sin|sobre|entre|este|esta|esto|también)(?!\p{L})/giu, per: 'lang' } };
const EN_WORDS = /(?<!\p{L})(?:the|and|of|to|is|that|this|with|for|it|when|which|are|be|an|by|from|on|its|or|you|your)(?!\p{L})/giu;
const script = SCRIPTS[locale.split('-')[0]] ?? SCRIPTS.zh;
const hasCjk = (s) => (s.match(script.re) ?? []).length > 0;
const countCjk = (s) => (s.match(script.re) ?? []).length;

const map = slugMap(locale);
const heads = headings(locale);
const bySlug = new Map([...map].map(([en, v]) => [v.slug, en]));
const catalog = sourceCatalog();
const dir = patternsPath(locale);
const enDir = patternsPath(SOURCE_LOCALE);
let errors = 0, checked = 0, missing = 0;
const fail = (slug, msg) => { errors++; console.log(`${slug}: ${msg}`); };

if (existsSync(dir)) for (const d of readdirSync(dir)) {
  if (lstatSync(path.join(dir, d)).isDirectory() && !bySlug.has(d)) fail(d, 'directory is not a known slug for this locale');
}

for (const row of catalog.filter((r) => !only.length || only.includes(r.slug))) {
  const t = map.get(row.slug);
  if (!t) { fail(row.slug, 'no translated slug in spec'); continue; }
  const d = path.join(dir, t.slug);
  const indexPath = path.join(d, 'index.md');
  if (!existsSync(indexPath)) { missing++; if (complete || only.length) fail(t.slug, 'not translated yet'); continue; }
  checked++;
  const readme = path.join(d, 'README.md');
  if (!existsSync(readme) || !lstatSync(readme).isSymbolicLink() || readlinkSync(readme) !== 'index.md') fail(t.slug, 'README.md must be a symlink to index.md');
  const peer = path.join(d, '.locale-peer-id');
  if (!existsSync(peer) || readFileSync(peer, 'utf8') !== readFileSync(path.join(enDir, row.slug, '.locale-peer-id'), 'utf8')) fail(t.slug, '.locale-peer-id differs from en-us');
  const text = readFileSync(indexPath, 'utf8');
  const { data } = parseFrontMatter(text);
  if (data.title !== t.title) fail(t.slug, `title "${data.title}" != "${t.title}"`);
  if (data.slug !== t.slug) fail(t.slug, 'slug mismatch');
  if (data.category !== row.category) fail(t.slug, `category != ${row.category}`);
  if (data.kind !== row.kind) fail(t.slug, `kind != ${row.kind}`);
  if (!data.summary || !hasCjk(data.summary)) fail(t.slug, 'summary missing or not translated');
  for (const r of Array.isArray(data.related) ? data.related : []) if (!bySlug.has(r)) fail(t.slug, `related slug unknown: ${r}`);
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/^\n+/, '');
  if (!body.startsWith(`# ${t.title}\n`)) fail(t.slug, 'first heading must be "# <Title>"');
  const { text: prose, blocks } = extractCode(body);
  const enBlocks = extractCode(readFileSync(path.join(enDir, row.slug, 'index.md'), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '')).blocks;
  if (blocks.length !== enBlocks.length || blocks.some((b, i) => b !== enBlocks[i])) fail(t.slug, 'code blocks differ from en-us');
  const found = [...prose.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
  let pos = -1;
  for (const h of REQUIRED[row.kind].map((h) => heads.get(h) ?? h)) {
    const i = found.indexOf(h);
    if (i < 0) fail(t.slug, `missing section "## ${h}"`);
    else if (i < pos) fail(t.slug, `section "## ${h}" out of order`);
    else pos = i;
  }
  if (text.includes(EM_DASH)) fail(t.slug, 'em-dash');
  for (const m of body.matchAll(/\]\(\.\.\/([^/)]+)\/[^)]*\)/g)) if (!bySlug.has(m[1])) fail(t.slug, `link to unknown slug ../${m[1]}/`);
  // Untranslated prose: a paragraph or list item with many English words and
  // little CJK, outside the references section, headings, and code.
  const refs = heads.get('References and further reading') ?? 'References and further reading';
  const main = prose.split(`## ${refs}`)[0];
  for (const para of main.split(/\n\s*\n|\n(?=\s*[-*] |\s*\d+\. |\|)/)) {
    if (/^\s*(#|⟦|<)/.test(para)) continue;
    const plain = para.replace(/`[^`]*`/g, '').replace(/\]\([^)]*\)/g, ']').replace(/<[^>]*>/g, '').replace(/\*[^*]+\*/g, '');
    const words = (plain.match(/[A-Za-z]{2,}/g) ?? []).length;
    if (words >= 12 && (script.per === 'lang' ? countCjk(plain) < (plain.match(EN_WORDS) ?? []).length : countCjk(plain) < (script.per === 'char' ? words / 2 : words))) fail(t.slug, `untranslated text: "${para.trim().slice(0, 80)}"`);
  }
}
console.log(`${locale}: ${checked} entries checked, ${missing} not translated yet, ${errors} problems`);
process.exit(errors ? 1 : 0);
