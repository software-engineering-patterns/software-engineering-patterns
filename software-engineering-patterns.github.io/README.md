# software-engineering-patterns.github.io

The website for [Software Engineering Patterns](https://software-engineering-patterns.github.io), built with SvelteKit 3, mdsvex, adapter-static, and the Lily Design System.

The content is not stored here. `scripts/sync-content.mjs` copies it from `../locales/` into `src/content/` (git-ignored) at the start of every build, and `scripts/generate-manifest.mjs` builds the navigation manifests from each entry's front matter.

```sh
pnpm install
pnpm run dev       # local development
pnpm run build     # static site in build/, plus per-locale search indexes, sitemaps, and llms.txt
pnpm run check     # svelte-check
```

To publish, run `make publish` (or `bin/publish`) from the repository root.
