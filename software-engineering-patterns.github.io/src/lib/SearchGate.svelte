<script lang="ts">
	import { page } from '$app/state';
	import { targetFromSearch, search, type IndexEntry, type SearchResult } from '#lib/search.js';
	import type { Snippet } from 'svelte';
	import { ui, fill } from '#lib/i18n.js';
	import { LOCALE_CODES, DEFAULT_LOCALE } from '#lib/locales.js';

	let { children }: { children?: Snippet } = $props();

	let target = $state('');
	let results = $state<SearchResult[] | null>(null);
	let failed = $state(false);
	let indexPromise: Promise<IndexEntry[]> | null = null;

	const onHome = $derived(page.url.pathname === '/');
	// Search lives at /?q=; the language comes from the browser, and results
	// in that locale are listed first.
	let locale = $state(DEFAULT_LOCALE);
	$effect(() => {
		const langs = (navigator.languages ?? [navigator.language]).map((l) => l.toLowerCase());
		locale = LOCALE_CODES.find((c) => langs.some((l) => l === c || (l.startsWith(c.split('-')[0]) && c !== DEFAULT_LOCALE))) ?? DEFAULT_LOCALE;
	});
	let t = $derived(ui(locale));
	const inLocale = (url: string) => url.startsWith(`/${locale}/`);

	// Client-only: the home page is prerendered, so the query is read here.
	$effect(() => {
		target = onHome ? targetFromSearch(page.url.search) : '';
	});

	$effect(() => {
		const q = target;
		if (!q) {
			results = null;
			return;
		}
		failed = false;
		indexPromise ??= fetch('/search-index.json').then((r) => {
			if (!r.ok) throw new Error(String(r.status));
			return r.json() as Promise<IndexEntry[]>;
		});
		indexPromise.then(
			(index) => {
				if (q === target) results = search(index, q).sort((a, b) => Number(inLocale(b.url)) - Number(inLocale(a.url)));
			},
			() => {
				indexPromise = null;
				failed = true;
			}
		);
	});

</script>

{#if target}
	<section class="site-search-results" aria-live="polite" aria-label={t.search.ariaLabel}>
		<h1>{fill(t.search.heading, { query: target })}</h1>
		{#if failed}
			<p>{t.search.failed}</p>
		{:else if results === null}
			<p>{t.search.searching}</p>
		{:else if results.length === 0}
			<p>{fill(t.search.none, { query: target })} <a href="/">{t.search.back}</a></p>
		{:else}
			<p>{fill(results.length === 1 ? t.search.one : t.search.many, { count: `${results.length}${results.length === 50 ? '+' : ''}` })}</p>
			<ol>
				{#each results as r (r.url)}
					<li>
						<a href={r.url}>{r.title}</a>
						<div class="site-search-url">{r.url}</div>
						<p>{@html r.snippet}</p>
					</li>
				{/each}
			</ol>
		{/if}
	</section>
{:else}
	{@render children?.()}
{/if}