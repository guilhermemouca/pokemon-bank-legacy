import { useCallback, useEffect, useState } from 'react';

export type RouteId = 'overview' | 'profile' | 'origin-living-dex' | 'home-challenges' | 'move-dex' | 'ability-dex' | 'special-pokemon' | 'go-living-dex' | 'capture-planner' | 'settings' | 'changelog';

export interface RouteDef { id: RouteId; path: string; title: string; implemented: boolean }

export const ROUTES: RouteDef[] = [
  { id: 'overview', path: '/', title: 'Visão geral', implemented: true },
  { id: 'profile', path: '/profile', title: 'Perfil', implemented: true },
  { id: 'origin-living-dex', path: '/origin-living-dex', title: 'Origin Living Dex', implemented: true },
  { id: 'home-challenges', path: '/home-challenges', title: 'HOME Challenges', implemented: true },
  { id: 'move-dex', path: '/move-dex', title: 'Move Dex', implemented: true },
  { id: 'ability-dex', path: '/ability-dex', title: 'Ability Dex', implemented: true },
  { id: 'special-pokemon', path: '/special-pokemon', title: 'Special Pokémon', implemented: true },
  { id: 'go-living-dex', path: '/go-living-dex', title: 'Pokémon GO Living Dex', implemented: true },
  { id: 'capture-planner', path: '/capture-planner', title: 'Capture Planner', implemented: true },
  { id: 'settings', path: '/settings', title: 'Configurações', implemented: true },
  { id: 'changelog', path: '/changelog', title: 'Histórico de versões', implemented: true },
];

/** Roteamento por hash (D-010): não depende de fallback 404 nem do caminho base do GitHub Pages. */
export const hrefFor = (r: RouteDef) => `#${r.path}`;
export const PLANNER_TASKS_HREF = '#/capture-planner?tab=list';
export const originEntryHref = (key: string) => `#/origin-living-dex?open=${encodeURIComponent(key)}`;
export const originTaskDraftHref = (key: string, title: string) => `${PLANNER_TASKS_HREF}&add=${encodeURIComponent(key)}&title=${encodeURIComponent(title)}`;

export function parseHash(hash: string): RouteDef {
  const path = hash.replace(/^#/, '').split('?')[0] || '/';
  const norm = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return ROUTES.find((r) => r.path === norm) ?? ROUTES[0]!;
}

export function useHashRoute(): [RouteDef, (r: RouteDef) => void] {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((r: RouteDef) => { window.location.hash = r.path; }, []);
  return [route, go];
}

export function useMediaQuery(query: string): boolean {
  const [m, setM] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    on();
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
}
