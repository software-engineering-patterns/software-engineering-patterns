#!/usr/bin/env node
// Writes <dir>/llms.txt (static/ by default, so vite build copies it),
// an index of every entry for AI agents and other
// tools (see https://llmstxt.org/), from the default locale's manifest.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_LOCALE } from './locales.mjs';

const SITE = 'https://software-engineering-patterns.github.io';
const here = path.dirname(fileURLToPath(import.meta.url));
const build = process.argv[2] ?? 'static';
const manifest = JSON.parse(
  readFileSync(path.resolve(here, '..', 'src/lib/manifest', `${DEFAULT_LOCALE}.json`), 'utf8')
);

let out = `# Software Engineering Patterns

> An encyclopedia of ${manifest.order.length} software engineering patterns, principles, anti-patterns, code smells, and refactorings, one page each, with TypeScript examples, guidance on when to use and when to not use each one, and references.

`;
for (const c of manifest.categories) {
  out += `## ${c.title}\n\n`;
  for (const slug of c.entries) {
    const e = manifest.entries[slug];
    out += `- [${e.title}](${SITE}/${DEFAULT_LOCALE}/patterns/${slug}/): ${e.summary}\n`;
  }
  out += '\n';
}
writeFileSync(path.join(build, 'llms.txt'), out);
console.log(`llms.txt: ${manifest.order.length} entries`);
