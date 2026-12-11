// UI chrome strings (not page content): header, footer, navigation, and
// aria labels. Page content is Markdown per locale under ../locales/. A
// translated locale adds a partial override to OVERRIDES; ui() deep-merges
// it onto en, so a missing key never renders as undefined.
const en = {
  skipToContent: 'Skip to main content',
  brand: 'Software Engineering Patterns',
  brandAria: 'Software Engineering Patterns home',
  nav: {
    home: 'Home',
    patterns: 'Patterns',
    categories: 'Categories',
    kinds: 'Kinds',
    github: 'GitHub',
    ariaLabel: 'Main'
  },
  home: {
    eyebrow: '{count} entries in {categories} categories',
    headline: 'Software Engineering Patterns',
    intro:
      'Patterns, principles, anti-patterns, code smells, and refactorings, explained one per page, with TypeScript examples, guidance on when to use each one and when to not use it, and references.',
    browse: 'Browse all patterns',
    categories: 'Categories',
    kinds: 'Kinds of entry',
    about: 'About this site'
  },
  kinds: {
    pattern: { one: 'Pattern', many: 'Patterns', text: 'Named solutions to recurring problems in a context.' },
    principle: { one: 'Principle', many: 'Principles', text: 'Broad guidelines that apply across many designs.' },
    'anti-pattern': { one: 'Anti-pattern', many: 'Anti-patterns', text: 'Tempting responses to a problem that backfire.' },
    'code-smell': { one: 'Code smell', many: 'Code smells', text: 'Surface symptoms that hint at a deeper design problem.' },
    refactoring: { one: 'Refactoring', many: 'Refactorings', text: 'Small, behavior-preserving improvements to existing code.' }
  },
  list: {
    title: 'All patterns',
    intro: 'Every entry in the catalog, grouped by category. Type to filter by name, alias, or summary.',
    filterPlaceholder: 'Filter entries…',
    filterAriaLabel: 'Filter entries',
    allKinds: 'All kinds',
    noMatches: 'No entries match this filter.',
    entries: 'entries'
  },
  entry: {
    category: 'Category',
    kind: 'Kind',
    alsoKnownAs: 'Also known as',
    editOnGitHub: 'Edit this page on GitHub'
  },
  sidebar: {
    ariaLabel: 'Categories',
    filterPlaceholder: 'Filter this category…',
    filterAriaLabel: 'Filter entries in this category'
  },
  pager: { ariaLabel: 'Entry navigation' },
  breadcrumb: { ariaLabel: 'Breadcrumb' },
  pickerBar: {
    link: 'Links',
    search: 'Search',
    searchInput: 'Search the site',
    searchSubmit: 'Search',
    theme: 'Theme',
    locale: 'Language',
    textSize: 'Text size',
    share: 'Share',
    copyLink: 'Copy link',
    copied: 'Copied'
  },
  pickerLinks: {
    home: 'Home',
    source: 'Source on GitHub',
    issues: 'Report an issue',
    llms: 'Index for AI agents (llms.txt)',
    designPatterns: 'Software design pattern (Wikipedia)',
    architecturalPatterns: 'Architectural pattern (Wikipedia)',
    antiPatterns: 'Anti-pattern (Wikipedia)'
  },
  footer: {
    byline: 'Led by {author}.',
    authorLabel: 'Joel Parker Henderson',
    about: 'An encyclopedia of software engineering patterns, published under the {org} organization.',
    orgLinkLabel: 'software-engineering-patterns',
    sourceLabel: 'Source',
    patternsLabel: 'All patterns',
    llmsLabel: 'llms.txt'
  }
};

/** @type {Record<string, object>} */
const OVERRIDES = {};

/** @param {any} base @param {any} override */
function deepMerge(base, override) {
  if (!override) return base;
  /** @type {any} */
  const result = { ...base };
  for (const key of Object.keys(override)) {
    const value = override[key];
    result[key] = value && typeof value === 'object' && !Array.isArray(value) ? deepMerge(base[key], value) : value;
  }
  return result;
}

/** @param {string | undefined | null} locale @returns {typeof en} */
export function ui(locale) {
  if (locale && OVERRIDES[locale]) return deepMerge(en, OVERRIDES[locale]);
  return en;
}

/** @param {string} template @param {Record<string, string | number>} values */
export function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (m, key) => (key in values ? String(values[key]) : m));
}
