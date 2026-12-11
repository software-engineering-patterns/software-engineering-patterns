import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { mdsvex } from 'mdsvex';
import { fileURLToPath } from 'node:url';
import { remarkMermaid } from './scripts/remark-mermaid.mjs';
import { remarkSvelteSafe } from './scripts/remark-svelte-safe.mjs';
import { remarkHeadingIds } from './scripts/remark-heading-ids.mjs';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// mdsvex resolves a relative layout path against each Markdown file's own
// directory, so use an absolute path.
const mdLayoutPath = fileURLToPath(new URL('./src/lib/MdLayout.svelte', import.meta.url));

/** @type {import('mdsvex').MdsvexOptions} */ const mdsvexOptions = {
  extensions: ['.md'],
  // Order matters: Mermaid fences become raw HTML first, then everything
  // else that the Svelte compiler would misread gets escaped.
  remarkPlugins: [remarkMermaid, remarkSvelteSafe, remarkHeadingIds],
  layout: { _: mdLayoutPath }
};

export default defineConfig({
  plugins: [
    sveltekit({
      extensions: ['.svelte', '.md'],
      preprocess: [vitePreprocess(), mdsvex(mdsvexOptions)],
      adapter: adapter({ pages: 'build', assets: 'build', fallback: '404.html', strict: true }),
      // PRERENDER_LENIENT=1 reports broken links as warnings instead of failing,
      // for previewing a locale that is only partly translated.
      prerender: { handleHttpError: process.env.PRERENDER_LENIENT ? 'warn' : 'fail', handleMissingId: 'ignore' }
    })
  ]
});
