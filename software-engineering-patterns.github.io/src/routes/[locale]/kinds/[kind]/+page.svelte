<script>
  import { page } from '$app/state';
  import { localePrefix } from '#lib/locales.js';
  import { ui, fill } from '#lib/i18n.js';
  import Breadcrumb from '#lib/Breadcrumb.svelte';
  import EntryList from '#lib/EntryList.svelte';

  let { data } = $props();
  let prefix = $derived(localePrefix(page.params.locale));
  let t = $derived(ui(page.params.locale));
  let k = $derived(t.kinds[/** @type {keyof typeof t.kinds} */ (data.kind)]);
</script>

<svelte:head>
  <title>{k.many} | {t.brand}</title>
  <meta name="description" content={k.text} />
</svelte:head>

<Breadcrumb
  items={[{ label: t.nav.home, href: `${prefix}/` }, { label: t.nav.kinds, href: `${prefix}/kinds/` }, { label: k.many }]}
/>

<div class="prose">
  <h1>{k.many}</h1>
  <p>{k.text} {fill(t.kindPage.count, { count: data.count })}</p>
</div>

{#each data.groups as group (group.category.slug)}
  <section class="list-group" aria-labelledby="cat-{group.category.slug}">
    <h2 id="cat-{group.category.slug}">
      <a href="{prefix}/categories/{group.category.slug}/">{group.category.title}</a>
      <span class="count">{group.entries.length}</span>
    </h2>
    <EntryList entries={group.entries} showKind={false} />
  </section>
{/each}
