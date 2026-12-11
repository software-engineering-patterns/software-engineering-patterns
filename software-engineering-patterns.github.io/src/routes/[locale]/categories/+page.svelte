<script>
  import { page } from '$app/state';
  import { getManifest } from '#lib/manifests.js';
  import { localePrefix } from '#lib/locales.js';
  import { ui } from '#lib/i18n.js';
  import Breadcrumb from '#lib/Breadcrumb.svelte';

  let prefix = $derived(localePrefix(page.params.locale));
  let manifest = $derived(getManifest(page.params.locale));
  let t = $derived(ui(page.params.locale));
</script>

<svelte:head>
  <title>{t.nav.categories} | {t.brand}</title>
</svelte:head>

<Breadcrumb items={[{ label: t.nav.home, href: `${prefix}/` }, { label: t.nav.categories }]} />

<div class="prose"><h1>{t.nav.categories}</h1></div>

<div class="card-grid">
  {#each manifest.categories as category (category.slug)}
    <a class="card" href="{prefix}/categories/{category.slug}/">
      <span class="card-heading">{category.title}</span>
      <span class="card-description">{category.description}</span>
      <span class="card-meta">{category.entries.length} {t.list.entries}</span>
    </a>
  {/each}
</div>
