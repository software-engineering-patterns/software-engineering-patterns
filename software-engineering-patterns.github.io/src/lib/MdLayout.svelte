<!--
  Default mdsvex layout applied to every compiled Markdown file (see
  vite.config.ts). It supplies only the .prose typography wrapper; page
  chrome (breadcrumb, tags, pager) lives in the route +page.svelte files.
-->
<div class="prose">
  <slot />
</div>
