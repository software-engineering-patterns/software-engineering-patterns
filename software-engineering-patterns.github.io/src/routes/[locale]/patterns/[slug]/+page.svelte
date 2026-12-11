<script>
  import { tick } from 'svelte';
  import { page } from '$app/state';
  import { browser } from '$app/env';
  import Breadcrumb from '#lib/Breadcrumb.svelte';
  import Pager from '#lib/Pager.svelte';
  import { localePrefix } from '#lib/locales.js';
  import { ui } from '#lib/i18n.js';
  import { renderMermaid } from '#lib/mermaid.js';
  import { getManifest } from '#lib/manifests.js';

  let { data } = $props();
  let prefix = $derived(localePrefix(page.params.locale));
  let t = $derived(ui(page.params.locale));
  let kind = $derived(t.kinds[/** @type {keyof typeof t.kinds} */ (data.entry.kind)]);
  const REPO = 'https://github.com/software-engineering-patterns/software-engineering-patterns';

  $effect(() => {
    data.entry.slug;
    if (browser) tick().then(renderMermaid);
  });
</script>

<svelte:head>
  <title>{data.entry.title} | {t.brand}</title>
  <meta name="description" content={data.entry.summary} />
  <meta property="og:title" content={data.entry.title} />
  <meta property="og:description" content={data.entry.summary} />
  <meta property="og:type" content="article" />
</svelte:head>

<Breadcrumb
  items={[
    { label: t.nav.home, href: `${prefix}/` },
    { label: data.category?.title ?? data.entry.category, href: `${prefix}/categories/${data.entry.category}/` },
    { label: data.entry.title }
  ]}
/>

<p class="tag-list entry-tags">
  <a class="tag" href="{prefix}/kinds/{data.entry.kind}/">{kind?.one ?? data.entry.kind}</a>
  <a class="tag" href="{prefix}/categories/{data.entry.category}/">{data.category?.title ?? data.entry.category}</a>
</p>

<data.content />

<p class="entry-edit">
  <a href="{REPO}/blob/main/locales/{page.params.locale}/{getManifest(page.params.locale).patternsDir}/{data.entry.slug}/index.md">{t.entry.editOnGitHub}</a>
</p>

<Pager prev={data.prev} next={data.next} label={data.category?.title ?? ''} />
