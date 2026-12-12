// Gives every h2 and h3 a stable id (a GitHub-style slug of its text), so
// sections can be linked to, for example #when-to-use.
import { visit } from 'unist-util-visit';

/** @param {any} node */
const textOf = (node) =>
  node.type === 'text' || node.type === 'inlineCode' ? node.value : (node.children ?? []).map(textOf).join('');

export function remarkHeadingIds() {
  return (tree) => {
    const seen = new Map();
    visit(tree, 'heading', (node) => {
      if (node.depth < 2 || node.depth > 3) return;
      let id = textOf(node)
        .toLowerCase()
        .replace(/&[a-z#0-9]+;/g, '')
        .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '')
        .trim()
        .replace(/\s+/g, '-');
      const n = seen.get(id) ?? 0;
      seen.set(id, n + 1);
      if (n) id = `${id}-${n}`;
      node.data = { ...(node.data ?? {}), hProperties: { ...(node.data?.hProperties ?? {}), id } };
    });
  };
}
