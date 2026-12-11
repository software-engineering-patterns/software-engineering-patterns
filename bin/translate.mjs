#!/usr/bin/env node
// Helpers for translating an en-us entry into another locale by hand.
//
//   node bin/translate.mjs source <locale> <en-slug>
//     Prints the English summary, aliases, and body, with every fenced code
//     block replaced by a placeholder line such as ⟦3⟧. Code (TypeScript and
//     Mermaid) is kept verbatim in every locale, so only prose is translated.
//
//   node bin/translate.mjs assemble <locale> <en-slug> <draft-file>
//     Reads a draft (summary: and aliases: lines, a --- line, then the
//     translated body with the placeholders), puts the code blocks back,
//     rewrites ../<en-slug>/ links to the locale's slugs, and writes
//     locales/<locale>/<patterns-dir>/<slug>/ with index.md, the README.md
//     symlink, and the en-us .locale-peer-id.
//
//   node bin/translate.mjs copy <from-locale> <to-locale>
//     Copies a translated locale to a sibling (zh-cn to zh-001).
import { readFileSync, writeFileSync, mkdirSync, existsSync, lstatSync, symlinkSync, copyFileSync, readdirSync, rmSync, cpSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseFrontMatter } from './front-matter.mjs';
import { root, SOURCE_LOCALE, patternsPath, slugMap, localeInfo } from './locales.mjs';

/** Split a Markdown body into text with placeholders and the list of code blocks. */
export function extractCode(body) {
  const lines = body.split('\n');
  const out = [];
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const open = lines[i].match(/^(\s*)(`{3,}|~{3,})(.*)$/);
    if (!open) { out.push(lines[i]); continue; }
    const [, indent, fence] = open;
    let j = i + 1;
    while (j < lines.length && !(lines[j].startsWith(indent + fence) && lines[j].trim() === fence)) j++;
    blocks.push(lines.slice(i, j + 1).join('\n'));
    out.push(`${indent}⟦${blocks.length}⟧`);
    i = j;
  }
  return { text: out.join('\n'), blocks };
}

const splitFront = (text) => {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error('missing front matter');
  return { front: m[1], body: text.slice(m[0].length) };
};

const yamlScalar = (s) => (/^[\[\]{}>|*&!%@`'"#,?-]|: | #|^\s|\s$/.test(s) ? JSON.stringify(s) : s);

function source(locale, enSlug) {
  const text = readFileSync(path.join(patternsPath(SOURCE_LOCALE), enSlug, 'index.md'), 'utf8');
  const { front, body } = splitFront(text);
  const { data } = parseFrontMatter(text);
  const { text: prose, blocks } = extractCode(body);
  const aliases = Array.isArray(data.aliases) ? data.aliases : [];
  return `summary: ${data.summary}\naliases: [${aliases.join(', ')}]\ncode-blocks: ${blocks.length}\n---\n${prose}`;
}

function assemble(locale, enSlug, draftFile) {
  const map = slugMap(locale);
  const target = map.get(enSlug);
  if (!target) throw new Error(`${enSlug} has no ${locale} slug`);
  const enDir = path.join(patternsPath(SOURCE_LOCALE), enSlug);
  const enText = readFileSync(path.join(enDir, 'index.md'), 'utf8');
  const en = parseFrontMatter(enText).data;
  const { blocks } = extractCode(splitFront(enText).body);

  const draft = readFileSync(draftFile, 'utf8').replace(/\r\n/g, '\n');
  const sep = draft.indexOf('\n---\n');
  if (sep < 0) throw new Error('draft needs summary:/aliases: lines, then ---, then the body');
  const head = draft.slice(0, sep);
  let body = draft.slice(sep + 5).replace(/^\n+/, '');
  const summary = (head.match(/^summary: *(.+)$/m) ?? [])[1]?.trim();
  if (!summary) throw new Error('draft has no summary: line');
  const aliasLine = (head.match(/^aliases: *\[(.*)\]$/m) ?? [])[1] ?? '';
  const aliases = aliasLine.split(/[,，]/).map((s) => s.trim()).filter(Boolean);

  const used = new Set();
  body = body.replace(/^[ \t]*⟦(\d+)⟧[ \t]*$/gm, (m, n) => {
    const block = blocks[Number(n) - 1];
    if (block === undefined) throw new Error(`placeholder ⟦${n}⟧ has no code block`);
    if (used.has(n)) throw new Error(`placeholder ⟦${n}⟧ used twice`);
    used.add(n);
    return block;
  });
  if (/⟦\d+⟧/.test(body)) throw new Error('a placeholder is not on a line of its own');
  if (used.size !== blocks.length) throw new Error(`used ${used.size} of ${blocks.length} code blocks`);

  const unknown = [];
  body = body.replace(/\]\(\.\.\/([a-z0-9-]+)\/(#[^)]*)?\)/g, (m, slug) => {
    const to = map.get(slug);
    if (!to) { unknown.push(slug); return m; }
    return `](../${to.slug}/)`;
  });
  if (unknown.length) throw new Error(`links to unknown slugs: ${unknown.join(', ')}`);

  const tags = Array.isArray(en.tags) ? en.tags : [];
  const related = (Array.isArray(en.related) ? en.related : []).map((s) => map.get(s)?.slug).filter(Boolean);
  const list = (key, items) => (items.length ? `${key}:\n${items.map((i) => `  - ${yamlScalar(i)}`).join('\n')}` : `${key}: []`);
  const front = [
    '---',
    `title: ${yamlScalar(target.title)}`,
    `slug: ${target.slug}`,
    `category: ${en.category}`,
    `kind: ${en.kind}`,
    `summary: ${yamlScalar(summary)}`,
    list('aliases', aliases),
    list('tags', tags),
    list('related', related),
    '---',
    ''
  ].join('\n');

  const dir = path.join(patternsPath(locale), target.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'index.md'), front + body.replace(/\n*$/, '\n'));
  const readme = path.join(dir, 'README.md');
  if (!existsSync(readme)) symlinkSync('index.md', readme);
  copyFileSync(path.join(enDir, '.locale-peer-id'), path.join(dir, '.locale-peer-id'));
  console.log(`Wrote locales/${locale}/${localeInfo(locale).patternsDir}/${target.slug}/index.md`);
}

function copy(from, to) {
  const src = path.join(root, 'locales', from);
  const dst = path.join(root, 'locales', to);
  rmSync(dst, { recursive: true, force: true });
  cpSync(src, dst, { recursive: true, verbatimSymlinks: true });
  for (const f of ['sitemap.xml']) rmSync(path.join(dst, f), { force: true });
  console.log(`Copied locales/${from} to locales/${to}`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
const [cmd, ...args] = isMain ? process.argv.slice(2) : [];
if (!isMain) { /* imported as a library */ }
else if (cmd === 'source') process.stdout.write(source(args[0], args[1]) + '\n');
else if (cmd === 'assemble') assemble(args[0], args[1], args[2]);
else if (cmd === 'copy') copy(args[0], args[1]);
else { console.error('usage: translate.mjs source|assemble|copy ...'); process.exit(2); }
