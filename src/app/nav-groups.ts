import type { RouteDef, RouteId } from './routes';

const GROUPS: [title: string, ids: RouteId[]][] = [
  ['Início', ['overview', 'profile']],
  ['Coleções', ['origin-living-dex', 'home-challenges', 'move-dex', 'ability-dex', 'special-pokemon', 'hall-of-fame', 'go-living-dex']],
  ['Planejar', ['capture-planner']],
  ['Site', ['settings', 'about', 'changelog']],
];
const groupOf = (id: RouteId) => GROUPS.find(([, ids]) => ids.includes(id))![0];

/**
 * Título a mostrar antes de cada tela que abre um grupo. A ordem é da pessoa: se ela misturou os grupos,
 * os títulos somem em vez de se repetirem ou de desfazerem a ordem escolhida.
 */
export function groupTitles(routes: readonly RouteDef[]): ReadonlyMap<RouteId, string> {
  const starts = routes.filter((r, i) => !i || groupOf(routes[i - 1]!.id) !== groupOf(r.id));
  return new Map(starts.length === GROUPS.length ? starts.map((r) => [r.id, groupOf(r.id)]) : []);
}
