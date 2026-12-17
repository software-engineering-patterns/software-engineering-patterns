// Builds build/search-index/<locale>.json, one file per locale, from the
// generated HTML, so the browser downloads only the locale it searches.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';

const BUILD = process.argv[2] ?? 'build';
// Kept small: each locale's index holds every entry page in that locale, and
// the browser downloads it whole on the first search.
const MAX_TEXT = 4000;
const DEFAULTS = ['en-gb', 'en-001', 'en-us', 'en'];
const LOCALE = /^[a-z]{2,3}(-[a-z0-9]{2,8})+$/i;

function walk(dir, out = []) {
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, e.name);
		if (e.isDirectory()) walk(p, out);
		else if (e.name.endsWith('.html')) out.push(p);
	}
	return out;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
const decode = (s) =>
	s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, g) => {
		if (g[0] === '#') {
			const n = g[1].toLowerCase() === 'x' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10);
			return Number.isFinite(n) ? String.fromCodePoint(n) : m;
		}
		return ENTITIES[g.toLowerCase()] ?? m;
	});
const strip = (html) =>
	decode(
		html
			.replace(/<(script|style|svg|nav|template)\b[\s\S]*?<\/\1>/gi, ' ')
			.replace(/<!--[\s\S]*?-->/g, ' ')
			.replace(/<[^>]+>/g, ' ')
	)
		.replace(/\s+/g, ' ')
		.trim();

function urlFor(file) {
	const rel = file.slice(BUILD.length).split(sep).join('/');
	if (rel.endsWith('/index.html')) return rel.slice(0, -'index.html'.length);
	return rel.slice(0, -'.html'.length);
}

function localeOf(url) {
	const seg = url.split('/').filter(Boolean);
	if (seg[0] === 'locales' && seg[1] && LOCALE.test(seg[1])) return seg[1].toLowerCase();
	if (seg[0] && LOCALE.test(seg[0])) return seg[0].toLowerCase();
	return null;
}

const pages = [];
for (const file of walk(BUILD)) {
	const url = urlFor(file);
	if (url === '/404' || url.startsWith('/search-index')) continue;
	const html = readFileSync(file, 'utf8');
	if (/<meta[^>]+http-equiv=["']refresh/i.test(html)) continue;
	if (/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html)) continue;
	const title = strip((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ?? [])[1] ?? '');
	const main = (html.match(/<main\b[\s\S]*?<\/main>/i) ?? html.match(/<body\b[\s\S]*<\/body>/i) ?? [''])[0];
	const headings = [...main.matchAll(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/gi)].map((m) => strip(m[1])).filter(Boolean);
	if (/^Redirecting to\b/.test(strip(main))) continue;
	pages.push({ url, locale: localeOf(url), title, headings, text: strip(main).slice(0, MAX_TEXT) });
}

const locales = new Set(pages.map((p) => p.locale).filter(Boolean));
// argv[3]: a locale slug to index, 'all' for every locale, or 'none' when the unprefixed pages are the default locale.
const defaultLocale =
	process.argv[3] === 'none' ? null : (process.argv[3] ?? DEFAULTS.find((l) => locales.has(l)) ?? null);
const entries = pages
	.filter((p) => process.argv[3] === 'all' || !p.locale || p.locale === defaultLocale)
	.filter((p) => p.title || p.text)
	.sort((a, b) => (a.url < b.url ? -1 : 1));

// Pages without a locale prefix go in the default locale's file.
const byLocale = new Map();
for (const p of entries) {
	const key = p.locale ?? defaultLocale ?? DEFAULTS[2];
	if (!byLocale.has(key)) byLocale.set(key, []);
	byLocale.get(key).push({ u: p.url, t: p.title, h: p.headings.join(' | '), x: p.text });
}

const OUT = join(BUILD, 'search-index');
rmSync(join(BUILD, 'search-index.json'), { force: true });
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [locale, list] of byLocale) writeFileSync(join(OUT, `${locale}.json`), JSON.stringify(list));
console.log(`search index: ${entries.length} pages in ${byLocale.size} locale files (${process.argv[3] === 'all' ? `all ${locales.size} locales` : `default locale: ${defaultLocale ?? 'none'}`})`);
