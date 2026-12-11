<script>
  import { page } from '$app/state';
  import { localePrefix } from '#lib/locales.js';
  import { ui } from '#lib/i18n.js';
  import Breadcrumb from '#lib/Breadcrumb.svelte';
  import EntryList from '#lib/EntryList.svelte';

  let { data } = $props();
  let prefix = $derived(localePrefix(page.params.locale));
  let t = $derived(ui(page.params.locale));
</script>

<svelte:head>
  <title>{data.category.title} | {t.brand}</title>
  <meta name="description" content={data.category.description} />
</svelte:head>

<Breadcrumb
  items={[
    { label: t.nav.home, href: `${prefix}/` },
    { label: t.nav.categories, href: `${prefix}/categories/` },
    { label: data.category.title }
  ]}
/>

<div class="prose">
  <h1>{data.category.title}</h1>
  <p>{data.category.description}</p>
</div>

<EntryList entries={data.entries} />
