<script>
  import { page } from '$app/state';
  import { getManifest, KINDS, entriesOfKind } from '#lib/manifests.js';
  import { localePrefix, translationLinks } from '#lib/locales.js';
  import { ui, fill } from '#lib/i18n.js';

  let { data } = $props();
  let prefix = $derived(localePrefix(page.params.locale));
  let manifest = $derived(getManifest(page.params.locale));
  let t = $derived(ui(page.params.locale));
</script>

<svelte:head>
  <title>{t.home.headline}</title>
  <meta name="description" content={t.home.intro} />
</svelte:head>

<section class="hero">
  <p class="hero-eyebrow">{fill(t.home.eyebrow, { count: manifest.order.length, categories: manifest.categories.length })}</p>
  <h1>{t.home.headline}</h1>
  <p class="hero-tagline">{t.home.intro}</p>
  <p class="hero-translations">
    {t.home.translations}{#each translationLinks() as link, i (link.code)}{i ? ', ' : ''}<a href="/{link.code}/" hreflang={link.code}>{link.endonym}</a>{/each}
  </p>
  <div class="button-row">
    <a class="button button-primary" href="{prefix}/patterns/">{t.home.browse}</a>
    <a class="button button-secondary" href="{prefix}/categories/">{t.nav.categories}</a>
    <a class="button button-secondary" href="{prefix}/kinds/">{t.nav.kinds}</a>
  </div>
</section>

<section class="section" aria-labelledby="home-kinds">
  <h2 id="home-kinds" class="section-heading">{t.home.kinds}</h2>
  <ul class="page-tiles">
    {#each KINDS as kind (kind)}
      {@const k = t.kinds[/** @type {keyof typeof t.kinds} */ (kind)]}
      <li class="page-tile">
        <h3>{k.many}</h3>
        <p>{k.text}</p>
        <p class="page-tile-link"><a href="{prefix}/kinds/{kind}/">{entriesOfKind(manifest, kind).length} {k.many.toLowerCase()}</a></p>
      </li>
    {/each}
  </ul>
</section>

<section class="section" aria-labelledby="home-categories">
  <h2 id="home-categories" class="section-heading">{t.home.categories}</h2>
  <div class="card-grid">
    {#each manifest.categories as category (category.slug)}
      <a class="card" href="{prefix}/categories/{category.slug}/">
        <span class="card-heading">{category.title}</span>
        <span class="card-description">{category.description}</span>
        <span class="card-meta">{category.entries.length} {t.list.entries}</span>
      </a>
    {/each}
  </div>
</section>

{#if data.content}
  <section class="section" aria-label={t.home.about}>
    <data.content />
  </section>
{/if}
