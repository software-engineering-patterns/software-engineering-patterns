// mdsvex hands its HTML output to the Svelte compiler, which reads "{" as
// the start of an expression and "<" as the start of a tag or component.
// Prose about code mentions both (generic types such as Promise<T>, object
// literals such as { id }), so escape them in text nodes. Raw HTML nodes
// that are not a small set of known-safe tags (for example "<T>" in prose,
// which CommonMark parses as inline HTML) are turned back into text first.
// Code blocks and inline code are escaped by mdsvex itself.
import { visit } from 'unist-util-visit';

const SAFE_HTML = /^<\/?(a|abbr|br|code|dd|del|details|div|dl|dt|em|figcaption|figure|hr|img|ins|kbd|mark|p|pre|q|s|samp|small|span|strong|sub|summary|sup|table|tbody|td|th|thead|tr|u|var)(\s[^<>]*)?\/?>$/i;

export function remarkSvelteSafe() {
  return (tree) => {
    visit(tree, 'html', (node) => {
      const value = node.value.trim();
      if (value.startsWith('<pre class="mermaid">')) return;
      if (value.startsWith('<!--')) return;
      if (SAFE_HTML.test(value) && !/[{}]/.test(value)) return;
      node.type = 'text';
    });
    visit(tree, 'text', (node) => {
      if (/[<>{}]/.test(node.value)) {
        node.value = node.value
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\{/g, '&#123;')
          .replace(/\}/g, '&#125;');
      }
    });
  };
}
