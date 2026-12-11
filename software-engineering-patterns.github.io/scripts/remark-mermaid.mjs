// Turns ```mermaid fences into <pre class="mermaid"> blocks that
// src/lib/mermaid.js renders in the browser. The diagram source is
// HTML-escaped, and curly braces become entities so the Svelte compiler
// does not read them as expressions; Mermaid reads textContent, which
// decodes them back.
import { visit } from 'unist-util-visit';

const escape = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\{/g, '&#123;').replace(/\}/g, '&#125;');

export function remarkMermaid() {
  return (tree) => {
    visit(tree, 'code', (node, index, parent) => {
      if (node.lang !== 'mermaid' || !parent || index == null) return;
      parent.children[index] = { type: 'html', value: `<pre class="mermaid">${escape(node.value)}</pre>` };
    });
  };
}
