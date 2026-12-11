// Renders <pre class="mermaid"> blocks (made by scripts/remark-mermaid.mjs)
// in the browser. Mermaid is large, so it is loaded only on pages that
// have a diagram, and only once.
/** @type {Promise<any> | null} */
let loading = null;

export async function renderMermaid() {
  const nodes = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('pre.mermaid:not([data-processed])')]);
  if (!nodes.length) return;
  loading ??= import('mermaid').then((m) => m.default);
  const mermaid = await loading;
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  mermaid.initialize({ startOnLoad: false, theme: dark ? 'dark' : 'default', securityLevel: 'strict' });
  try {
    await mermaid.run({ nodes });
  } catch (error) {
    console.warn('Mermaid could not render a diagram', error);
  }
}
