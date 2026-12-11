// Minimal YAML front matter parser for the entry files. It handles the
// subset the entries use: scalars, quoted scalars, folded or literal block
// scalars, flow lists ([a, b]), and block lists ("- item").
export function parseFrontMatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!m) return { data: {}, body: text };
  const lines = m[1].split('\n');
  const data = {};
  const unquote = (s) => {
    s = s.trim();
    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
      const inner = s.slice(1, -1);
      return s[0] === "'" ? inner.replaceAll("''", "'") : inner.replace(/\\"/g, '"');
    }
    return s;
  };
  for (let i = 0; i < lines.length; i++) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(lines[i]);
    if (!kv) continue;
    const [, key, rest] = kv;
    if (rest === '' ) {
      const items = [];
      while (i + 1 < lines.length && /^\s+-\s/.test(lines[i + 1])) items.push(unquote(lines[++i].replace(/^\s+-\s/, '')));
      data[key] = items;
    } else if (/^[>|]-?$/.test(rest)) {
      const parts = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) parts.push(lines[++i].trim());
      data[key] = rest.startsWith('>') ? parts.join(' ') : parts.join('\n');
    } else if (rest.startsWith('[')) {
      const inner = rest.replace(/^\[|\]$/g, '').trim();
      data[key] = inner ? inner.split(',').map(unquote) : [];
    } else {
      data[key] = unquote(rest);
    }
  }
  return { data, body: text.slice(m[0].length) };
}
