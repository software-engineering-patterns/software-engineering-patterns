#!/usr/bin/env node
// Generates locales/en-us/patterns/index.md: every catalog entry grouped by
// category, with its summary, linking to each entry's directory. Run it
// after adding or renaming entries:
//   node bin/generate-index.mjs
import { readFileSync, writeFileSync, existsSync, symlinkSync, lstatSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontMatter } from './front-matter.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const patternsDir = path.join(root, 'locales/en-us/patterns');

const tsv = (file) => readFileSync(path.join(root, file), 'utf8').trim().split('\n').slice(1).map((l) => l.split('\t'));
const categories = tsv('spec/categories.tsv').map(([slug, title, description]) => ({ slug, title, description }));
const rows = tsv('spec/patterns.tsv').map(([slug, title, category, kind]) => ({ slug, title, category, kind }));

const KIND = { pattern: 'pattern', principle: 'principle', 'anti-pattern': 'anti-pattern', 'code-smell': 'code smell', refactoring: 'refactoring' };

let out = `# Patterns

This is the full catalog: ${rows.length} entries in ${categories.length} categories. Each entry is a pattern, a principle, an anti-pattern, a code smell, or a refactoring, and each has its own page with an explanation, a TypeScript example, guidance on when to use it and when to not use it, and references.

## Categories

`;
for (const c of categories) out += `- [${c.title}](#${c.slug}) (${rows.filter((r) => r.category === c.slug).length})\n`;
for (const c of categories) {
  out += `\n## ${c.title}\n\n${c.description}\n\n`;
  for (const r of rows.filter((r) => r.category === c.slug)) {
    const file = path.join(patternsDir, r.slug, 'index.md');
    const summary = existsSync(file) ? parseFrontMatter(readFileSync(file, 'utf8')).data.summary : '';
    const kind = r.kind === 'pattern' ? '' : ` (${KIND[r.kind] ?? r.kind})`;
    out += `- [${r.title}](${r.slug}/)${kind}${summary ? `: ${summary}` : ''}\n`;
  }
}
writeFileSync(path.join(patternsDir, 'index.md'), out);
const readme = path.join(patternsDir, 'README.md');
try { lstatSync(readme); } catch { symlinkSync('index.md', readme); }
console.log(`Wrote locales/en-us/patterns/index.md: ${rows.length} entries in ${categories.length} categories.`);
