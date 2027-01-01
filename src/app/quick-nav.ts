import { fold } from '../domain/text';
import { ROUTES, type RouteDef, type RouteId } from './routes';

export const shortName: Record<RouteId, string> = {
  overview: 'Início', profile: 'Perfil', 'origin-living-dex': 'Dex', 'capture-planner': 'Plano',
  'ability-dex': 'Hab.', 'move-dex': 'Moves', 'home-challenges': 'HOME', 'special-pokemon': 'Esp.', 'hall-of-fame': 'Hall',
  'go-living-dex': 'GO', settings: 'Ajustes', about: 'Ajuda', changelog: 'Versões',
};
/** Nome no menu, curto o bastante para uma linha. O nome completo continua no título e para leitores de tela. */
export const menuName = (r: RouteDef) => r.id === 'go-living-dex' ? 'GO Living Dex' : r.title;
const aliases: Partial<Record<RouteId, string>> = {
  'origin-living-dex': 'coleção caixas famílias áreas', 'capture-planner': 'capturas tarefas lista planejamento',
  'home-challenges': 'desafios', 'ability-dex': 'habilidades', 'move-dex': 'movimentos ataques',
  settings: 'dicas auxiliares brigette willow google backup restaurar exportar tema claro escuro aparência drive sincronização atalhos densidade compacto interface navegação armazenamento espaço persistência offline instalação instalar baixar download métodos de obtenção teclado sobre versão', profile: 'treinador avatar ot',
  about: 'ajuda dúvidas perguntas como usar privacidade créditos fontes licença contato termos glossário', changelog: 'novidades atualizações', overview: 'painel resumo', 'special-pokemon': 'eventos', 'hall-of-fame': 'saves equipe campeões pk arquivos',
};
export function findModules(routes: RouteDef[], query: string) {
  const terms = fold(query).split(/\s+/);
  return routes.filter(({id, title}) => {
    const label = fold([title, shortName[id], aliases[id]].join(' '));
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
const RECENT = 'pbl-recent-pages';
/** Últimas telas abertas neste aparelho; não entram nos backups. */
export function readRecent(): RouteId[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(RECENT) ?? '[]');
    return Array.isArray(saved) ? ROUTES.filter(r => saved.includes(r.id)).map(r => r.id).sort((a, b) => saved.indexOf(a) - saved.indexOf(b)).slice(0, 4) : [];
  } catch { return []; }
}
export function rememberPage(previous: RouteId[], current: RouteId) {
  const next = [current, ...previous.filter(id => id !== current)].slice(0, 4);
  try { localStorage.setItem(RECENT, JSON.stringify(next)); } catch { /* vale só nesta visita */ }
  return next;
}

const destinations = [
  ['backup', 'Backup', 'restaurar exportar'],
  ['drive', 'Google Drive', 'sincronização'],
  ['storage', 'Armazenamento', 'espaço persistência'],
  ['offline', 'Uso offline e instalação', 'instalar baixar download'],
  ['methods', 'Métodos de obtenção', ''],
  ['keyboard', 'Atalhos de teclado', 'teclado'],
  ['navigation', 'Interface e navegação', 'aparencia tema claro escuro atalhos compacto densidade dicas auxiliares brigette willow'],
  ['about', 'Sobre', 'versão'],
] as const;

export function settingDestination(query: string) {
  const term = fold(query).replace(/^configuracoes\s+/, '');
  if (term.length < 3) return;
  const found = destinations.find(([,label,extra]) => term === fold(label) ||
    fold(extra).split(' ').includes(term) || fold(label).split(' ').includes(term) && term !== 'atalhos');
  return found && { id: found[0], label: found[1], href: '#/settings?section=' + found[0] };
}
export function settingSection(hash: string) {
  const id = new URLSearchParams(hash.split('?')[1] ?? '').get('section');
  return destinations.find(([key]) => key === id)?.[0];
}
