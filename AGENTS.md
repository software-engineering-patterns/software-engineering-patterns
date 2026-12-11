# AGENTS

Software Engineering Patterns: a website that explains hundreds of software
engineering patterns one by one, published at
<https://software-engineering-patterns.github.io>.

## Specification driven

Read every file in [spec/](spec/index.md) before working. The spec wins.

## Layout

- `locales/en-us/patterns/<slug>/index.md` + `README.md` symlink + `.locale-peer-id`: one entry each.
- `locales/en-us/index.md`: the locale home page.
- `locales/en-us/patterns/index.md`: generated list of every entry; run `make index` (`bin/generate-index.mjs`) after adding or renaming entries.
- `spec/patterns.tsv`: the catalog. `spec/categories.tsv`: category titles, descriptions, and order.
- `software-engineering-patterns.github.io/`: the SvelteKit site; content is copied in from `locales/`.
- `bin/validate.mjs` (`make validate`): checks every entry against the spec.
- `locales/zh-cn/模式/<slug>/`: the Chinese translation, with translated slugs; see [spec/locale/index.md](spec/locale/index.md). `bin/translate.mjs` and `bin/validate-locale.mjs` support translating. Translate serially, not with subagents.
- `bin/publish` and `make publish`: validate, build, and push the static site to the `software-engineering-patterns.github.io` repository. Publishing is outward-facing: only run it when asked.

## Website

- `make install`, then `make dev` to work on the site, `make build` to build it into `software-engineering-patterns.github.io/build/`.
- `scripts/sync-content.mjs` copies `locales/<locale>/patterns/<slug>/index.md` to `src/content/<locale>/patterns/<slug>.md` (git-ignored). Never edit `src/content/`.
- `scripts/generate-manifest.mjs` reads front matter into `src/lib/manifest/<locale>.json` (git-ignored), which drives navigation, lists, and prerendering.
- Markdown goes through mdsvex. The remark plugins in `scripts/` turn Mermaid fences into diagrams rendered in the browser, escape `<`, `>`, `{`, and `}` in prose so Svelte does not parse them, and add heading ids.
- Links between entries are relative (`../slug/`), so they work both on GitHub and on the site.

## Golden rules

1. Follow [spec/conventions.md](spec/conventions.md) section order per kind.
2. TypeScript examples.
3. Real references only; link Wikipedia on first mention.
4. No em-dashes. American English in `en-us`.
5. Translations keep code blocks byte-identical to en-us; pages correspond by `.locale-peer-id`, not slug.
