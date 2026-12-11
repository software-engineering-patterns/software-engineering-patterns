<script>
  import { page } from '$app/state';
  import { getManifest, KINDS, entriesOfKind } from '#lib/manifests.js';
  import { localePrefix } from '#lib/locales.js';
  import { ui } from '#lib/i18n.js';
  import Breadcrumb from '#lib/Breadcrumb.svelte';

  let prefix = $derived(localePrefix(page.params.locale));
  let manifest = $derived(getManifest(page.params.locale));
  let t = $derived(ui(page.params.locale));
</script>

<svelte:head>
  <title>{t.nav.kinds} | {t.brand}</title>
</svelte:head>

<Breadcrumb items={[{ label: t.nav.home, href: `${prefix}/` }, { label: t.nav.kinds }]} />

<div class="prose"><h1>{t.home.kinds}</h1></div>

<div class="card-grid">
  {#each KINDS as kind (kind)}
    {@const k = t.kinds[/** @type {keyof typeof t.kinds} */ (kind)]}
    <a class="card" href="{prefix}/kinds/{kind}/">
      <span class="card-heading">{k.many}</span>
      <span class="card-description">{k.text}</span>
      <span class="card-meta">{entriesOfKind(manifest, kind).length} {t.list.entries}</span>
    </a>
  {/each}
</div>
