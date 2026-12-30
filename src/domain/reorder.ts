/** Onde um item foi solto: na lista `list`, antes ou depois de `near`. Sem `near`, a lista está vazia. */
export interface DropSpot { list: string; near?: string; after: boolean }

/** Coloca `item` ao lado de `near` (ou no fim, se `near` não existe). Vale também para item vindo de outra lista e para listas filtradas. */
export function placeNear<T extends { id: string }>(items: readonly T[], item: T, { near, after }: Pick<DropSpot, 'near' | 'after'>): T[] {
  const rest = items.filter((x) => x.id !== item.id);
  if (near === item.id) return [...items];
  const at = rest.findIndex((x) => x.id === near);
  rest.splice(at < 0 ? rest.length : at + Number(after), 0, item);
  return rest;
}
