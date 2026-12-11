# AGENTS

Software Engineering Patterns: a website that explains hundreds of software
engineering patterns one by one, published at
<https://software-engineering-patterns.github.io>.

## Specification driven

Read every file in [spec/](spec/index.md) before working. The spec wins.

## Layout

- `locales/en-us/patterns/<slug>/index.md` + `README.md` symlink + `.locale-peer-id`: one entry each.
- `locales/en-us/index.md`: the locale home page.
- `spec/patterns.tsv`: the catalog.
- `software-engineering-patterns.github.io/`: the SvelteKit site; content is copied in from `locales/`.
- `bin/publish` and `make publish`: build and publish the site.

## Golden rules

1. Follow [spec/conventions.md](spec/conventions.md) section order per kind.
2. TypeScript examples.
3. Real references only; link Wikipedia on first mention.
4. No em-dashes. American English in `en-us`.
