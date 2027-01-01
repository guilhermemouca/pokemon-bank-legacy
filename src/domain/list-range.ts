/** Itens entre dois ids, inclusive, na ordem exibida. Sem âncora visível, só o item tocado. */
export function rangeOf(ids: readonly string[], anchor: string | null, to: string): string[] {
  const a = anchor === null ? -1 : ids.indexOf(anchor), b = ids.indexOf(to);
  if (b < 0) return [];
  return a < 0 ? [to] : ids.slice(Math.min(a, b), Math.max(a, b) + 1);
}
const plain = (c: string) => c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Divide o nome no trecho que casou com a busca, sem diferenciar acentos nem maiúsculas. */
export function matchParts(name: string, query: string): [before: string, match: string, after: string] | null {
  const q = plain(query.trim());
  if (!q) return null;
  const chars = [...name].map(plain);
  for (let i = 0; i < chars.length; i++) {
    let text = '', n = i;
    while (n < chars.length && text.length < q.length) text += chars[n++];
    if (text === q) { const all = [...name]; return [all.slice(0, i).join(''), all.slice(i, n).join(''), all.slice(n).join('')]; }
  }
  return null;
}
