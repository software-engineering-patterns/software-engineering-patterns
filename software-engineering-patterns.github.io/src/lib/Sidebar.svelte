<script>
  import { page } from '$app/state';
  import { getManifest } from '#lib/manifests.js';
  import { localePrefix } from '#lib/locales.js';
  import { ui } from '#lib/i18n.js';

  /** @type {{ currentSlug?: string | null, currentCategory?: string | null }} */
  let { currentSlug = null, currentCategory = null } = $props();

  let prefix = $derived(localePrefix(page.params.locale));
  let manifest = $derived(getManifest(page.params.locale));
  let t = $derived(ui(page.params.locale));
  let query = $state('');
</script>

<!-- Only the current category lists its entries; the others link to their
     category page. Listing all entries on every page would multiply the
     size of the prerendered site by the number of entries. -->
<nav class="sidebar" aria-label={t.sidebar.ariaLabel}>
  <input
    class="sidebar-search"
    type="search"
    placeholder={t.sidebar.filterPlaceholder}
    aria-label={t.sidebar.filterAriaLabel}
    bind:value={query}
  />
  {#each manifest.categories as category (category.slug)}
    {#if category.slug === currentCategory}
      {@const q = query.trim().toLowerCase()}
      <details class="sidebar-part" open data-current="true">
        <summary><a href="{prefix}/categories/{category.slug}/">{category.title}</a></summary>
        <ul class="sidebar-chapter-list">
          {#each category.entries.map((s) => manifest.entries[s]).filter((e) => !q || e.title.toLowerCase().includes(q)) as entry (entry.slug)}
            <li>
              <a href="{prefix}/patterns/{entry.slug}/" aria-current={entry.slug === currentSlug ? 'page' : undefined}>{entry.title}</a>
            </li>
          {/each}
        </ul>
      </details>
    {:else}
      <p class="sidebar-category"><a href="{prefix}/categories/{category.slug}/">{category.title}</a> <span class="count">{category.entries.length}</span></p>
    {/if}
  {/each}
</nav>
