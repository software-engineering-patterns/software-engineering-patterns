// Static lookup across every locale's manifest (written by
// scripts/generate-manifest.mjs). Eager imports, so adapter-static can
// prerender every locale without a server.
import { DEFAULT_LOCALE } from './locales.js';

/**
 * @typedef {object} Entry
 * @property {string} slug
 * @property {string} peer
 * @property {string} title
 * @property {string} category
 * @property {string} kind
 * @property {string} summary
 * @property {string[]} aliases
 * @property {string[]} related
 */
/**
 * @typedef {object} Category
 * @property {string} slug
 * @property {string} title
 * @property {string} description
 * @property {string[]} entries
 */
/**
 * @typedef {object} Manifest
 * @property {string} locale
 * @property {string} patternsDir
 * @property {Category[]} categories
 * @property {string[]} order
 * @property {Record<string, Entry>} entries
 */

/** @type {Record<string, Manifest>} */
const files = import.meta.glob('./manifest/*.json', { eager: true, import: 'default' });

/** @type {Record<string, Manifest>} */
const MANIFESTS = {};
for (const [file, manifest] of Object.entries(files)) {
  MANIFESTS[file.replace('./manifest/', '').replace('.json', '')] = manifest;
}

/**
 * @param {string | undefined | null} locale
 * @returns {Manifest}
 */
export function getManifest(locale) {
  return MANIFESTS[locale ?? DEFAULT_LOCALE] ?? MANIFESTS[DEFAULT_LOCALE];
}

export const KINDS = ['pattern', 'principle', 'anti-pattern', 'code-smell', 'refactoring'];

/** @param {Manifest} manifest @param {string} kind */
export function entriesOfKind(manifest, kind) {
  return manifest.order.map((slug) => manifest.entries[slug]).filter((e) => e.kind === kind);
}

/** @param {Manifest} manifest @param {string} slug */
export function categoryOf(manifest, slug) {
  return manifest.categories.find((c) => c.slug === slug);
}

/**
 * The slug of the same entry in another locale, matched by .locale-peer-id.
 * @param {string} fromLocale @param {string} slug @param {string} toLocale
 * @returns {string | null}
 */
export function peerSlug(fromLocale, slug, toLocale) {
  const peer = getManifest(fromLocale).entries[slug]?.peer;
  if (!peer) return null;
  const target = getManifest(toLocale);
  return target.order.find((s) => target.entries[s].peer === peer) ?? null;
}
