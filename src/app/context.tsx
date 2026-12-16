import { createContext, useContext } from 'react';
import type { ProgressDb } from '../progress/db';
import type { ProgressStore } from '../progress/store';

export type ThemePref = 'auto' | 'light' | 'dark';
export type ViewPref = 'grid' | 'list';
export interface Prefs { theme: ThemePref; view: ViewPref; navCollapsed: boolean | null; panelOpen: boolean }
export const DEFAULT_PREFS: Prefs = { theme: 'auto', view: 'grid', navCollapsed: null, panelOpen: true };

export interface AppCtx {
  store: ProgressStore;
  db: ProgressDb | null;
  /** Mensagem quando o IndexedDB não está disponível (progresso só em memória). */
  dbProblem: string | null;
  prefs: Prefs;
  setPref: <K extends keyof Prefs>(k: K, v: Prefs[K]) => void;
}
export const AppContext = createContext<AppCtx | null>(null);
export const useApp = () => {
  const c = useContext(AppContext);
  if (!c) throw new Error('AppContext ausente');
  return c;
};
