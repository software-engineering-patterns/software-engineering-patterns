<script>
  import { page } from '$app/state';
  import { localePrefix } from '#lib/locales.js';
  import { ui } from '#lib/i18n.js';

  /** @type {{ entries: import('#lib/manifests.js').Entry[], showKind?: boolean }} */
  let { entries, showKind = true } = $props();

  let prefix = $derived(localePrefix(page.params.locale));
  let t = $derived(ui(page.params.locale));
</script>

<ul class="entry-list">
  {#each entries as entry (entry.slug)}
    <li>
      <a class="entry-title" href="{prefix}/patterns/{entry.slug}/">{entry.title}</a>
      {#if showKind && entry.kind !== 'pattern'}
        <span class="tag">{t.kinds[/** @type {keyof typeof t.kinds} */ (entry.kind)]?.one ?? entry.kind}</span>
      {/if}
      {#if entry.summary}<span class="entry-summary">{entry.summary}</span>{/if}
    </li>
  {/each}
</ul>
