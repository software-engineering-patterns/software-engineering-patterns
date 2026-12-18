<script>
  import SearchGate from '#lib/SearchGate.svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import PickerBar from '@lilydesignsystem/svelte-picker-bar';
  // The picker menus' option lists are left empty while prerendering, to
  // keep every prerendered page small.
  import { browser } from '$app/env';
  import Sidebar from '#lib/Sidebar.svelte';
  import { getManifest, peerSlug } from '#lib/manifests.js';
  import { LOCALE_CODES, LOCALE_LABELS, LOCALE_LANG, RTL_LOCALES, DEFAULT_LOCALE, localePrefix } from '#lib/locales.js';
  import { THEMES, THEME_LABELS } from '#lib/themes.js';
  import { ui } from '#lib/i18n.js';

  let { children } = $props();

  let currentLocale = $derived(page.params.locale ?? DEFAULT_LOCALE);
  let prefix = $derived(localePrefix(currentLocale));
  let t = $derived(ui(page.params.locale));
  let manifest = $derived(getManifest(currentLocale));

  // Keep <html lang> and dir in step with the locale after client-side
  // navigation; hooks.server.js sets them for the prerendered page.
  $effect(() => {
    const root = document.documentElement;
    root.lang = LOCALE_LANG[currentLocale] ?? LOCALE_LANG[DEFAULT_LOCALE];
    if (RTL_LOCALES.includes(currentLocale)) root.dir = 'rtl';
    else root.removeAttribute('dir');
  });

  /** @param {string} nextLocale */
  function onLocaleChange(nextLocale) {
    if (nextLocale === currentLocale) return;
    if (page.url.pathname === '/' && page.url.search) return;
    // On an entry page, go to the same entry in the other locale (matched by
    // .locale-peer-id, since slugs differ per locale), or to its list.
    if (currentSlug) {
      const slug = peerSlug(currentLocale, currentSlug, nextLocale);
      goto(slug ? `${localePrefix(nextLocale)}/patterns/${slug}/` : `${localePrefix(nextLocale)}/patterns/`);
      return;
    }
    const currentPrefix = localePrefix(currentLocale);
    const remainder =
      currentPrefix && page.url.pathname.startsWith(currentPrefix)
        ? page.url.pathname.slice(currentPrefix.length) || '/'
        : page.url.pathname;
    goto(`${localePrefix(nextLocale)}${remainder}`);
  }

  const REPO = 'https://github.com/software-engineering-patterns/software-engineering-patterns';
  let pickerLinks = $derived([
    { label: t.pickerLinks.home, href: `${prefix}/`, current: page.url.pathname === `${prefix}/` },
    { label: t.pickerLinks.source, href: REPO, newTab: true },
    { label: t.pickerLinks.issues, href: `${REPO}/issues`, newTab: true },
    { label: t.pickerLinks.llms, href: '/llms.txt', newTab: true },
    { label: t.pickerLinks.designPatterns, href: 'https://en.wikipedia.org/wiki/Software_design_pattern', newTab: true },
    { label: t.pickerLinks.architecturalPatterns, href: 'https://en.wikipedia.org/wiki/Architectural_pattern', newTab: true },
    { label: t.pickerLinks.antiPatterns, href: 'https://en.wikipedia.org/wiki/Anti-pattern', newTab: true }
  ]);

  let navLinks = $derived([
    { href: `${prefix}/`, label: t.nav.home },
    { href: `${prefix}/patterns/`, label: t.nav.patterns },
    { href: `${prefix}/categories/`, label: t.nav.categories },
    { href: `${prefix}/kinds/`, label: t.nav.kinds }
  ]);

  // Decoded, because slugs may be in any script (中文, العربية, ...).
  let pathname = $derived(decodeURI(page.url.pathname));
  let pathAfterLocale = $derived(prefix && pathname.startsWith(prefix) ? pathname.slice(prefix.length) || '/' : pathname);
  let currentSlug = $derived(
    /^\/patterns\/[^/]+\/$/.test(pathAfterLocale) ? pathAfterLocale.split('/').filter(Boolean).pop() ?? null : null
  );
  let currentCategory = $derived(currentSlug ? manifest.entries[currentSlug]?.category ?? null : null);
  let showSidebar = $derived(!!currentCategory);
</script>

<a class="skip-link" href="#main">{t.skipToContent}</a>

<header class="site-header">
  <div class="site-header-inner">
    <a class="site-brand" href="{prefix}/" aria-label={t.brandAria}>
      <img class="site-brand-mark" src="/assets/favicon.svg" alt="" aria-hidden="true" />
      <span>{t.brand}</span>
    </a>
    <nav class="site-nav" aria-label={t.nav.ariaLabel}>
      {#each navLinks as link (link.href)}
        <a href={link.href} aria-current={pathname === link.href ? 'page' : undefined}>{link.label}</a>
      {/each}
      <a href={REPO}>{t.nav.github}</a>
    </nav>
    <PickerBar
      labels={{
        link: t.pickerBar.link,
        search: t.pickerBar.search,
        searchInput: t.pickerBar.searchInput,
        searchSubmit: t.pickerBar.searchSubmit,
        theme: t.pickerBar.theme,
        locale: t.pickerBar.locale,
        textSize: t.pickerBar.textSize,
        share: t.pickerBar.share
      }}
      links={pickerLinks}
      linkProps={{ navigate: goto }}
      searchProps={{ navigate: goto }}
      themesUrl="/assets/themes/"
      themes={browser ? THEMES : []}
      themeProps={{ storageKey: 'lily-theme', detectFromSystem: true, themeLabels: THEME_LABELS }}
      locales={browser ? LOCALE_CODES : []}
      localeProps={{ value: currentLocale, onChange: onLocaleChange, localeLabels: LOCALE_LABELS }}
      textSizeProps={{ storageKey: 'lily-text-size', defaultValue: 'normal' }}
      shareTargets={[
        { id: 'email', label: 'Email', href: (/** @type {string} */ url, /** @type {string} */ title) => `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}` },
        { id: 'mastodon', label: 'Mastodon', href: (/** @type {string} */ url, /** @type {string} */ title) => `https://mastodon.social/share?text=${encodeURIComponent(title)}%20${encodeURIComponent(url)}` }
      ]}
      shareProps={{ url: `https://software-engineering-patterns.github.io${page.url.pathname}`, copyLabel: t.pickerBar.copyLink, copiedLabel: t.pickerBar.copied }}
    />
  </div>
</header>

<main id="main" class="site-main" class:has-sidebar={showSidebar}>
  {#if showSidebar}
    <Sidebar {currentSlug} {currentCategory} />
  {/if}
  <div class="site-content">
    <SearchGate {children} />
  </div>
</main>

<footer class="site-footer">
  <div class="site-footer-inner">
    <p>
      {t.footer.byline.split('{author}')[0]}<a href="https://linkedin.com/in/joelparkerhenderson">{t.footer.authorLabel}</a>{t.footer.byline.split('{author}')[1]}
    </p>
    <p>
      {t.footer.about.split('{org}')[0]}<a href="https://github.com/software-engineering-patterns">{t.footer.orgLinkLabel}</a>{t.footer.about.split('{org}')[1]}
    </p>
    <div class="site-footer-links">
      <a href={REPO}>{t.footer.sourceLabel}</a>
      <a href="{prefix}/patterns/">{t.footer.patternsLabel}</a>
      <a href="/llms.txt">{t.footer.llmsLabel}</a>
    </div>
  </div>
</footer>
