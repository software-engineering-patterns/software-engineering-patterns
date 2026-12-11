<script>
  import { page } from '$app/state';
  import { getManifest, KINDS } from '#lib/manifests.js';
  import { localePrefix } from '#lib/locales.js';
  import { ui } from '#lib/i18n.js';
  import Breadcrumb from '#lib/Breadcrumb.svelte';
  import EntryList from '#lib/EntryList.svelte';

  let prefix = $derived(localePrefix(page.params.locale));
  let manifest = $derived(getManifest(page.params.locale));
  let t = $derived(ui(page.params.locale));
  let query = $state('');
  let kind = $state('');

  /** @param {import('#lib/manifests.js').Entry} e @param {string} q */
  const matches = (e, q) =>
    (!kind || e.kind === kind) &&
    (!q ||
      e.title.toLowerCase().includes(q) ||
      e.summary.toLowerCase().includes(q) ||
      e.aliases.some((a) => a.toLowerCase().includes(q)));

  let groups = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return manifest.categories
      .map((c) => ({ category: c, entries: c.entries.map((s) => manifest.entries[s]).filter((e) => matches(e, q)) }))
      .filter((g) => g.entries.length);
  });
</script>

<svelte:head>
  <title>{t.list.title} | {t.brand}</title>
  <meta name="description" content={t.list.intro} />
</svelte:head>

<Breadcrumb items={[{ label: t.nav.home, href: `${prefix}/` }, { label: t.list.title }]} />

<div class="prose">
  <h1>{t.list.title}</h1>
  <p>{t.list.intro}</p>
</div>

<div class="list-controls">
  <input class="toc-search" type="search" placeholder={t.list.filterPlaceholder} aria-label={t.list.filterAriaLabel} bind:value={query} />
  <div class="kind-filter" role="group" aria-label={t.nav.kinds}>
    <button type="button" aria-pressed={kind === ''} onclick={() => (kind = '')}>{t.list.allKinds}</button>
    {#each KINDS as k (k)}
      <button type="button" aria-pressed={kind === k} onclick={() => (kind = kind === k ? '' : k)}>
        {t.kinds[/** @type {keyof typeof t.kinds} */ (k)].many}
      </button>
    {/each}
  </div>
</div>

{#each groups as group (group.category.slug)}
  <section class="list-group" aria-labelledby="cat-{group.category.slug}">
    <h2 id="cat-{group.category.slug}">
      <a href="{prefix}/categories/{group.category.slug}/">{group.category.title}</a>
      <span class="count">{group.entries.length}</span>
    </h2>
    <EntryList entries={group.entries} />
  </section>
{:else}
  <p>{t.list.noMatches}</p>
{/each}
