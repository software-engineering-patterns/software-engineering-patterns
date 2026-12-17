#!/usr/bin/env node
// Generates locales/<locale>/<patterns-dir>/index.md for every locale in
// spec/locale/locales.tsv (or the locales named on the command line): every
// entry grouped by category, with its summary, linking to each entry's
// directory. A translated locale lists only the entries translated so far.
// Run it after adding, renaming, or translating entries:
//   node bin/generate-index.mjs [locale ...]
import { readFileSync, writeFileSync, existsSync, symlinkSync, lstatSync, mkdirSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { parseFrontMatter } from './front-matter.mjs';
import { readLocales, patternsPath, slugMap, sourceCatalog, categories, specLocale, SOURCE_LOCALE, localeInfo, root } from './locales.mjs';

// GitHub's heading anchor: lowercase, punctuation removed, spaces to hyphens.
const anchor = (title) => title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

const STRINGS = {
  'en-us': {
    title: 'Patterns',
    intro: (n, c) => `This is the full catalog: ${n} entries in ${c} categories. Each entry is a pattern, a principle, an anti-pattern, a code smell, or a refactoring, and each has its own page with an explanation, a TypeScript example, guidance on when to use it and when to not use it, and references.`,
    categories: 'Categories',
    kind: { 'anti-pattern': 'anti-pattern', 'code-smell': 'code smell', principle: 'principle', refactoring: 'refactoring' },
    wrap: (k) => ` (${k})`,
    sep: ': '
  },
  zh: {
    title: '模式',
    intro: (n, c) => `这是完整的目录：${c} 个类别，共 ${n} 个条目。每个条目是一种模式、原则、反模式、代码异味或重构手法，各有独立页面，包含讲解、TypeScript 示例、何时使用与何时不使用的指导，以及参考文献。`,
    categories: '类别',
    kind: { 'anti-pattern': '反模式', 'code-smell': '代码异味', principle: '原则', refactoring: '重构' },
    wrap: (k) => `（${k}）`,
    sep: '：'
  },
  hi: {
    title: 'पैटर्न',
    intro: (n, c) => `यह पूरा कैटलॉग है: ${c} श्रेणियों में ${n} प्रविष्टियाँ। हर प्रविष्टि एक पैटर्न, सिद्धांत, एंटी-पैटर्न, कोड स्मेल या रीफ़ैक्टरिंग है, और हर एक का अपना पृष्ठ है, जिसमें व्याख्या, एक TypeScript उदाहरण, यह मार्गदर्शन कि इसका उपयोग कब करें और कब न करें, और संदर्भ हैं।`,
    categories: 'श्रेणियाँ',
    kind: { 'anti-pattern': 'एंटी-पैटर्न', 'code-smell': 'कोड स्मेल', principle: 'सिद्धांत', refactoring: 'रीफ़ैक्टरिंग' },
    wrap: (k) => ` (${k})`,
    sep: ': '
  },
  ar: {
    title: 'أنماط',
    intro: (n, c) => `هذا هو الفهرس الكامل: ${n} مدخلًا في ${c} فئة. كل مدخل نمط أو مبدأ أو نمط مضاد أو رائحة شيفرة أو عملية إعادة هيكلة، ولكل منها صفحة خاصة بها فيها شرح، ومثال بلغة TypeScript، وإرشادات حول متى تستخدمه ومتى لا تستخدمه، ومراجع.`,
    categories: 'الفئات',
    kind: { 'anti-pattern': 'نمط مضاد', 'code-smell': 'رائحة شيفرة', principle: 'مبدأ', refactoring: 'إعادة هيكلة' },
    wrap: (k) => ` (${k})`,
    sep: ': '
  },
  es: {
    title: 'Patrones',
    intro: (n, c) => `Este es el catálogo completo: ${n} entradas en ${c} categorías. Cada entrada es un patrón, un principio, un antipatrón, un olor de código o una refactorización, y cada una tiene su propia página con una explicación, un ejemplo en TypeScript, orientación sobre cuándo usarla y cuándo no usarla, y referencias.`,
    categories: 'Categorías',
    kind: { 'anti-pattern': 'antipatrón', 'code-smell': 'olor de código', principle: 'principio', refactoring: 'refactorización' },
    wrap: (k) => ` (${k})`,
    sep: ': '
  }
};

const locales = process.argv.slice(2).length ? process.argv.slice(2) : readLocales().map((l) => l.code);
for (const locale of locales) {
  if (!existsSync(path.join(root, 'locales', locale))) continue;
  const s = STRINGS[specLocale(locale)] ?? STRINGS[specLocale(locale).split('-')[0]] ?? STRINGS[SOURCE_LOCALE];
  const dir = patternsPath(locale);
  mkdirSync(dir, { recursive: true });
  const peer = path.join(dir, '.locale-peer-id');
  if (!existsSync(peer)) copyFileSync(path.join(patternsPath(SOURCE_LOCALE), '.locale-peer-id'), peer);
  const map = slugMap(locale);
  const cats = categories(locale);
  const rows = sourceCatalog()
    .map((r) => ({ ...r, ...map.get(r.slug) }))
    .filter((r) => existsSync(path.join(dir, r.slug, 'index.md')));
  const used = cats.filter((c) => rows.some((r) => r.category === c.slug));
  let out = `# ${s.title}\n\n${s.intro(rows.length, used.length)}\n\n## ${s.categories}\n\n`;
  for (const c of used) out += `- [${c.title}](#${anchor(c.title)}) (${rows.filter((r) => r.category === c.slug).length})\n`;
  for (const c of used) {
    out += `\n## ${c.title}\n\n${c.description}\n\n`;
    for (const r of rows.filter((r) => r.category === c.slug)) {
      const summary = parseFrontMatter(readFileSync(path.join(dir, r.slug, 'index.md'), 'utf8')).data.summary;
      const kind = s.kind[r.kind] ? s.wrap(s.kind[r.kind]) : '';
      out += `- [${r.title}](${r.slug}/)${kind}${summary ? `${s.sep}${summary}` : ''}\n`;
    }
  }
  writeFileSync(path.join(dir, 'index.md'), out);
  const readme = path.join(dir, 'README.md');
  try { lstatSync(readme); } catch { symlinkSync('index.md', readme); }
  console.log(`Wrote locales/${locale}/${localeInfo(locale).patternsDir}/index.md: ${rows.length} entries in ${used.length} categories.`);
}
