import { ROUTES, type RouteDef, type RouteId } from './routes';

export const shortName: Record<RouteId, string> = {
  overview: 'Início', profile: 'Perfil', 'origin-living-dex': 'Dex', 'capture-planner': 'Plano',
  'ability-dex': 'Hab.', 'move-dex': 'Golpes', 'home-challenges': 'HOME', 'special-pokemon': 'Esp.',
  'go-living-dex': 'GO', settings: 'Ajustes', changelog: 'Versões',
};
const aliases: Partial<Record<RouteId, string>> = {
  'origin-living-dex': 'coleção caixas famílias áreas', 'capture-planner': 'capturas tarefas lista planejamento',
  'home-challenges': 'desafios', 'ability-dex': 'habilidades', 'move-dex': 'movimentos ataques',
  settings: 'backup tema aparência drive sincronização atalhos densidade', profile: 'treinador avatar ot',
  changelog: 'novidades atualizações', overview: 'painel resumo', 'special-pokemon': 'eventos',
};
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function findModules(routes: RouteDef[], query: string) {
  const terms = normalize(query).split(/\s+/);
  return routes.filter(({id, title}) => {
    const label = normalize([title, shortName[id], aliases[id]].join(' '));
    return terms.every(term => label.includes(term));
  });
}
export const choices = ROUTES.filter(r => r.id !== 'overview' && r.id !== 'profile');
export function quickIds(saved: unknown): RouteId[] {
  const ids = new Set<RouteId>();
  for (const key of [...(Array.isArray(saved) ? saved : []), 'origin-living-dex', 'capture-planner']) {
    const route = choices.find(r => r.id === key);
    if (route) ids.add(route.id);
    if (ids.size === 2) break;
  }
  return [...ids];
}
export function rememberPage(previous: RouteId[], current: RouteId) {
  return [current, ...previous.filter(id => id !== current)].slice(0, 4);
}
