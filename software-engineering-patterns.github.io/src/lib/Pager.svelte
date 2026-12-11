<script>
  import { page } from '$app/state';
  import { localePrefix } from '#lib/locales.js';
  import { ui } from '#lib/i18n.js';

  /** @type {{ prev: null | { slug: string, title: string }, next: null | { slug: string, title: string }, label?: string }} */
  let { prev = null, next = null, label = '' } = $props();

  let prefix = $derived(localePrefix(page.params.locale));
  let t = $derived(ui(page.params.locale));
</script>

{#if prev || next}
  <nav class="chapter-pager" aria-label={t.pager.ariaLabel}>
    {#if prev}
      <a class="chapter-pager-link prev" href="{prefix}/patterns/{prev.slug}/">
        <span class="chapter-pager-label">← {label}</span>
        <span class="chapter-pager-title">{prev.title}</span>
      </a>
    {:else}
      <span></span>
    {/if}
    {#if next}
      <a class="chapter-pager-link next" href="{prefix}/patterns/{next.slug}/">
        <span class="chapter-pager-label">{label} →</span>
        <span class="chapter-pager-title">{next.title}</span>
      </a>
    {:else}
      <span></span>
    {/if}
  </nav>
{/if}
