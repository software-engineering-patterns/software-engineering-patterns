#!/usr/bin/env node
// Copies the Markdown source from ../locales at the repository root into
// src/content/<locale>/ here:
//   ../locales/<locale>/index.md                 -> src/content/<locale>/index.md
//   ../locales/<locale>/patterns/<slug>/index.md -> src/content/<locale>/patterns/<slug>.md
// src/content/ is generated and git-ignored. Never edit it by hand; edit
// ../locales/ and re-run `pnpm run content` (the build runs it too).
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { LOCALE_CODES } from './locales.mjs';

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
  rmSync(to, { recursive: true, force: true });
  mkdirSync(path.join(to, 'patterns'), { recursive: true });
  if (existsSync(path.join(from, 'index.md'))) copyFileSync(path.join(from, 'index.md'), path.join(to, 'index.md'));
  let count = 0;
  for (const entry of readdirSync(path.join(from, 'patterns'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(from, 'patterns', entry.name, 'index.md');
    if (!existsSync(file)) continue;
    copyFileSync(file, path.join(to, 'patterns', `${entry.name}.md`));
    count++;
  }
  console.log(`Synced ${count} entries into src/content/${locale}/patterns/`);
}
