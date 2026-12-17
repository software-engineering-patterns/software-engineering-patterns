# Locales

The site follows the locales approach in
`~/git/sixarm/ai-agents-tips/rules/locales-for-global-sharing-with-svelte/`.

## Files

- [locales.tsv](locales.tsv): every locale: code, picker label, endonym (the
  language's own name), the on-disk name of its patterns directory, and the
  locale it is translated or copied from.
- `<code>/patterns.tsv`: for each en-us slug, the locale's slug and title.
- `<code>/categories.tsv`: category titles and descriptions. Category slugs
  are identifiers shared by every locale (they appear in front matter and in
  `/<locale>/categories/<slug>/` URLs).
- `<code>/headings.tsv`: the required section headings in the locale's
  language, which `bin/validate-locale.mjs` checks.

A locale such as `zh-001` that is a copy of another (`zh-cn`) reuses that
locale's spec files.

## Layout on disk

- `locales/<code>/index.md`, `README.md` symlink, `.locale-peer-id`: the
  locale's home page.
- `locales/<code>/<patterns-dir>/index.md`, `README.md`, `.locale-peer-id`:
  the generated list of entries (`make index`).
- `locales/<code>/<patterns-dir>/<slug>/index.md`, `README.md` symlink,
  `.locale-peer-id`: one entry.

The patterns directory and the slugs are translated into the locale's
language and script (`locales/zh-cn/模式/单例模式/`). The same entry in every
locale has a byte-identical `.locale-peer-id`; that, not the slug, is how
the site finds "this page in another locale".

## Website URLs

`/<code>/patterns/<slug>/`, with the locale's own slug. The route segment
`patterns` is the same in every locale; `scripts/sync-content.mjs` reads
each locale's translated directory. The language picker on an entry page
goes to the peer entry in the chosen locale.

## Translating

Translate serially, by hand, not with subagents.

1. `node bin/translate.mjs source <code> <en-slug>` prints the English
   summary, aliases, and body, with each fenced code block replaced by a
   placeholder line `⟦n⟧`.
2. Write the translated draft: `summary:` and `aliases: [...]` lines, a
   `---` line, then the translated body keeping every placeholder on its own
   line and every `../<en-slug>/` link as it is.
3. `node bin/translate.mjs assemble <code> <en-slug> <draft>` restores the
   code, rewrites the links to the locale's slugs, writes the front matter,
   the README.md symlink, and the .locale-peer-id.
4. `node bin/validate-locale.mjs <code> <en-slug>` checks the result.

Conventions for translated pages:

- Code blocks (TypeScript and Mermaid) stay byte-identical to en-us,
  including comments and diagram labels; the validator enforces this.
- Section headings follow `headings.tsv`; other headings are translated freely.
- References keep the original titles of books, papers, and articles, and
  their URLs; the descriptive notes are translated. Links to Wikipedia keep
  the English article URLs.
- Proper nouns, product names, and API names stay as they are.
- No em-dashes.
- zh-cn: Simplified Chinese, full-width punctuation, “” quotation marks, a
  space between Chinese and Latin text or numbers.
- hi-in: Hindi in Devanagari, “।” as the full stop, “” quotation marks;
  English technical terms may stay in Latin script in running text.
- ar-eg: Modern Standard Arabic, written right to left, “،” as the comma,
  «» quotation marks; English technical terms may follow in Latin script.
- es-mx: Mexican Spanish, addressing the reader as “tú”, “” quotation marks;
  established English technical terms (Proxy, Singleton, Webhook) stay as
  they are. Slugs keep accents and ñ.
- es-es: Spanish as used in Spain, adapted from es-mx: Spain vocabulary
  (ordenador, móvil, vídeo, clave, informe, devolver, ralentizar), «»
  quotation marks, and its own spec files for the few titles that change.

While a locale is only partly translated, the site links an untranslated
entry to its en-us page, so every published link works.

## Locales

| Code | Status |
| --- | --- |
| en-us | Source, complete |
| zh-cn | Complete |
| zh-001 | Copy of zh-cn, complete |
| hi-in | Complete |
| hi-001 | Copy of hi-in, complete |
| ar-eg | Complete |
| ar-001 | Copy of ar-eg, complete |
| es-mx | Complete |
| es-001 | Copy of es-mx, complete |
| es-es | Adapted from es-mx, complete |
