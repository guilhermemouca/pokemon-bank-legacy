import { fold } from './text';

/** Busca global (Ctrl K): Pokémon, movimentos e habilidades pelo nome ou, no caso das espécies, também pelo número. */
export interface FinderItem { key: string; name: string; /** Número da Pokédex; só espécies. */ dex?: number }

/** Quem começa com o texto vem antes de quem só o contém; empates seguem a ordem do catálogo. */
export function findItems(items: readonly FinderItem[], query: string, limit: number): FinderItem[] {
  const q = fold(query).replace(/^#/, '');
  if (!q) return [];
  if (/^\d+$/.test(q)) return items.filter((i) => i.dex === Number(q)).slice(0, limit);
  if (q.length < 2) return [];
  const starts: FinderItem[] = [], words: FinderItem[] = [], inside: FinderItem[] = [];
  for (const item of items) {
    const name = fold(item.name);
    if (name.startsWith(q)) starts.push(item);
    else if (name.includes(` ${q}`)) words.push(item);
    else if (q.length > 2 && name.includes(q)) inside.push(item);
  }
  return [...starts, ...words, ...inside].slice(0, limit);
}
