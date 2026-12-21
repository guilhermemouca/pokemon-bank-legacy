import { ROUTES, type RouteDef, type RouteId } from './routes';

export const shortName: Record<RouteId, string> = {
  overview: 'Início', profile: 'Perfil', 'origin-living-dex': 'Dex', 'capture-planner': 'Plano',
  'ability-dex': 'Hab.', 'move-dex': 'Golpes', 'home-challenges': 'HOME', 'special-pokemon': 'Esp.',
  'go-living-dex': 'GO', settings: 'Ajustes', changelog: 'Versões',
};
const aliases: Partial<Record<RouteId, string>> = {
  'origin-living-dex': 'coleção caixas famílias áreas', 'capture-planner': 'capturas tarefas lista planejamento',
  'home-challenges': 'desafios', 'ability-dex': 'habilidades', 'move-dex': 'movimentos ataques',
  settings: 'google backup restaurar exportar tema aparência drive sincronização atalhos densidade compacto interface navegação armazenamento espaço persistência offline instalação instalar métodos de obtenção teclado sobre versão', profile: 'treinador avatar ot',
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

const destinations = [
  ['backup', 'Backup', 'restaurar exportar'],
  ['drive', 'Google Drive', 'sincronização'],
  ['storage', 'Armazenamento', 'espaço persistência'],
  ['offline', 'Uso offline e instalação', 'instalar'],
  ['methods', 'Métodos de obtenção', ''],
  ['keyboard', 'Atalhos de teclado', 'teclado'],
  ['navigation', 'Interface e navegação', 'atalhos compacto densidade'],
  ['about', 'Sobre', 'versão'],
] as const;

export function settingDestination(query: string) {
  const term = normalize(query).replace(/^configuracoes\s+/, '');
  if (term.length < 3) return;
  const found = destinations.find(([,label,extra]) => term === normalize(label) ||
    normalize(extra).split(' ').includes(term) || normalize(label).split(' ').includes(term) && term !== 'atalhos');
  return found && { id: found[0], label: found[1], href: '#/settings?section=' + found[0] };
}
export function settingSection(hash: string) {
  const id = new URLSearchParams(hash.split('?')[1] ?? '').get('section');
  return destinations.find(([key]) => key === id)?.[0];
}
