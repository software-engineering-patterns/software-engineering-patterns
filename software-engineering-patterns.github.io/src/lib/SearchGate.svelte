<script lang="ts">
	import { page } from '$app/state';
	import { targetFromSearch, search, type IndexEntry, type SearchResult } from '#lib/search.js';
	import type { Snippet } from 'svelte';
	import { ui, fill } from '#lib/i18n.js';
	import { LOCALE_CODES, DEFAULT_LOCALE } from '#lib/locales.js';
	import { pickLocale } from '#lib/detect-locale.js';

	let { children }: { children?: Snippet } = $props();

	let target = $state('');
	let results = $state<SearchResult[] | null>(null);
	let failed = $state(false);
	// One index file per locale; each is fetched once, on its first search.
	const indexes = new Map<string, Promise<IndexEntry[]>>();

	const onHome = $derived(page.url.pathname === '/');
	// Search lives at /?q=; the language comes from the browser, and only that
	// locale's index is downloaded and searched.
	let locale = $state(DEFAULT_LOCALE);
	$effect(() => {
		locale = pickLocale(LOCALE_CODES, DEFAULT_LOCALE);
	});
	let t = $derived(ui(locale));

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
		const loc = locale;
		failed = false;
		if (!indexes.has(loc))
			indexes.set(
				loc,
				fetch(`/search-index/${loc}.json`).then((r) => {
					if (!r.ok) throw new Error(String(r.status));
					return r.json() as Promise<IndexEntry[]>;
				})
			);
		indexes.get(loc)!.then(
			(index) => {
				if (q === target && loc === locale) results = search(index, q);
			},
			() => {
				indexes.delete(loc);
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