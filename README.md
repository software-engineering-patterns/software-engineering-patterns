# Software Engineering Patterns

An encyclopedia of software engineering patterns, principles, anti-patterns, code smells, and refactorings, explained one per page, published at <https://software-engineering-patterns.github.io>.

Start with the [home page](locales/en-us/index.md) or the [list of all patterns](locales/en-us/patterns/index.md).

## What is here

- 831 entries in 24 categories, from object-oriented design to distributed systems, resilience, cloud, microservices, concurrency, functional programming, data, domain-driven design, security, testing, user interfaces, API design, DevOps, team organization, and AI and machine learning.
- Every entry has a summary, an explanation, a TypeScript example, "When to use" and "When to not use" sections, related entries, and references.

## Layout

- `locales/en-us/patterns/<slug>/index.md`: one entry per directory, with a `README.md` symlink and a `.locale-peer-id` that links translations of the same entry.
- `spec/`: the catalog (`patterns.tsv`), categories (`categories.tsv`), and the writing conventions every entry follows.
- `locales/zh-cn/`: the Simplified Chinese translation (in progress), with Chinese directory names and slugs. See [spec/locale/index.md](spec/locale/index.md).
- `bin/`: the validators, the index generator, the translation helper, and the publish script.
- `software-engineering-patterns.github.io/`: the website, built with SvelteKit, mdsvex, and the Lily Design System. It copies the content from `locales/` when it builds.

## Tasks

Run `make help` for the full list. The main ones:

```sh
make validate   # check every entry against the spec
make install    # install the website dependencies (needs Node.js and pnpm)
make dev        # run the website locally
make build      # validate, then build the static website
make publish    # build and publish to GitHub Pages
```
