#!/usr/bin/env node
// Validate pattern entries against spec/conventions.md and spec/patterns.tsv.
// Usage: node bin/validate.mjs [slug ...]
import { readFileSync, readdirSync, existsSync, lstatSync, readlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'locales/en-us/patterns');
const rows = readFileSync(path.join(root, 'spec/patterns.tsv'), 'utf-8').trim().split('\n').slice(1).map(l => l.split('\t'));
const catalog = new Map(rows.map(([slug, title, category, kind]) => [slug, { title, category, kind }]));

const REQUIRED = {
  pattern: ['Summary', 'Intent', 'Problem', 'Context and forces', 'Solution', 'Structure', 'Example', 'When to use', 'When to not use', 'Trade-offs', 'Related patterns', 'References and further reading'],
  principle: ['Summary', 'Statement', 'Origin', 'Explanation', 'Example', 'When to use', 'When to not use', 'Applying the principle', 'Misapplication and limits', 'Trade-offs', 'Related patterns', 'References and further reading'],
  'anti-pattern': ['Summary', 'Symptoms', 'Causes', 'Consequences', 'Example', 'Refactored solution', 'When to use', 'When to not use', 'Related patterns', 'References and further reading'],
  'code-smell': ['Summary', 'Symptoms', 'Why it hurts', 'Causes', 'Example', 'Refactorings that help', 'When to use', 'When to not use', 'Related patterns', 'References and further reading'],
  refactoring: ['Summary', 'Motivation', 'Mechanics', 'Example', 'When to use', 'When to not use', 'Related patterns', 'References and further reading'],
};
const EM_DASH = String.fromCharCode(0x2014);
const BANNED = [new RegExp(EM_DASH), /not only\b[^.]*\bbut also/i, /\bbut also\b/i, /load-bearing/i, /it's important to note/i, /fast-paced world/i, /\bdelve/i];
const BRITISH = /\b(organis(e|es|ed|ing|ation|ations)|behaviours?|colours?|centres?|licence|analogue|programmes?|favour|honour|optimis(e|es|ed|ing|ation)|initialis(e|es|ed|ing|ation)|serialis(e|es|ed|ing|ation)|modell(ed|ing)|labell(ed|ing)|cancelled|catalogue)\b/i;

const slugs = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(dir).filter(d => lstatSync(path.join(dir, d)).isDirectory());
const peerIds = new Map();
let errors = 0;
const fail = (slug, msg) => { errors++; console.log(`${slug}: ${msg}`); };

for (const slug of slugs) {
  const d = path.join(dir, slug);
  const meta = catalog.get(slug);
  if (!meta) { fail(slug, 'not in spec/patterns.tsv'); continue; }
  const indexPath = path.join(d, 'index.md');
  if (!existsSync(indexPath)) { fail(slug, 'missing index.md'); continue; }
  const readme = path.join(d, 'README.md');
  if (!existsSync(readme) || !lstatSync(readme).isSymbolicLink() || readlinkSync(readme) !== 'index.md') fail(slug, 'README.md must be a symlink to index.md');
  const peerPath = path.join(d, '.locale-peer-id');
  if (!existsSync(peerPath)) fail(slug, 'missing .locale-peer-id');
  else {
    const id = readFileSync(peerPath, 'utf-8');
    if (!/^[0-9a-f]{32}\n$/.test(id)) fail(slug, '.locale-peer-id must be 32 lowercase hex chars then newline');
    if (peerIds.has(id)) fail(slug, `duplicate .locale-peer-id with ${peerIds.get(id)}`);
    peerIds.set(id, slug);
  }
  const text = readFileSync(indexPath, 'utf-8');
  const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) { fail(slug, 'missing front matter'); continue; }
  const field = k => (fm[1].match(new RegExp(`^${k}: *(.*)$`, 'm')) || [])[1]?.trim();
  if (field('title') !== meta.title) fail(slug, `title "${field('title')}" != catalog "${meta.title}"`);
  if (field('slug') !== slug) fail(slug, 'slug mismatch');
  if (field('category') !== meta.category) fail(slug, `category != ${meta.category}`);
  if (field('kind') !== meta.kind) fail(slug, `kind != ${meta.kind}`);
  if (!field('summary')) fail(slug, 'missing summary');
  const rel = fm[1].match(/^related:\n((?: +- .*\n?)+)/m);
  for (const r of rel ? rel[1].trim().split('\n').map(s => s.replace(/^ *- */, '').trim()) : []) if (!catalog.has(r)) fail(slug, `related slug not in catalog: ${r}`);
  const body = text.slice(fm[0].length).replace(/^\n+/, '');
  if (!body.startsWith(`# ${meta.title}\n`)) fail(slug, 'first heading must be "# <Title>"');
  const prose = body.replace(/```[\s\S]*?```/g, '');
  const headings = [...prose.matchAll(/^## (.+)$/gm)].map(m => m[1].trim());
  let pos = -1;
  for (const h of REQUIRED[meta.kind]) {
    const i = headings.indexOf(h);
    if (i < 0) fail(slug, `missing section "## ${h}"`);
    else if (i < pos) fail(slug, `section "## ${h}" out of order`);
    else pos = i;
  }
  for (const re of BANNED) if (re.test(text)) fail(slug, `banned text ${re}`);
  const brit = prose.split('## References and further reading')[0].replace(/\]\([^)]*\)|<[^>]*>|\*[^*]+\*|`[^`]*`/g, '').match(BRITISH);
  if (brit) fail(slug, `possible British spelling: ${brit[0]}`);
  for (const m of body.matchAll(/\]\(\.\.\/([^/)]+)\/\)/g)) if (!catalog.has(m[1])) fail(slug, `link to unknown slug ../${m[1]}/`);
  if (meta.kind !== 'principle' && !/```(typescript|ts|tsx)\n/.test(body)) fail(slug, 'no TypeScript example');
  const words = prose.split(/\s+/).filter(Boolean).length;
  if (words < 1200) fail(slug, `only ${words} prose words`);
}
console.log(`${slugs.length} entries checked, ${errors} problems`);
process.exit(errors ? 1 : 0);
