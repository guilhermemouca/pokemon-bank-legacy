import { createContext, useContext } from 'react';
import type { ProgressDb } from '../progress/db';
import type { ProgressStore } from '../progress/store';
import type { ChallengeStore } from '../progress/challenge-store';
import type { MethodPrefs } from '../progress/method-prefs';
import type { TrainerProfiles } from '../progress/trainer-profiles';
import type { FillPrefs } from '../progress/fill-prefs';
import type { RegistryStore } from '../progress/registry-store';
import type { SpecialLinks } from '../progress/special-links';
import type { SpecialPrefs } from '../progress/special-prefs';
import type { CrossLinks } from '../progress/cross-links';

export type ThemePref = 'auto' | 'light' | 'dark';
export type ViewPref = 'boxes' | 'families' | 'grid' | 'list' | 'areas';
/** Filtros persistidos da Origin Living Dex (a busca textual não persiste). */
export interface DexFilters { speciesOnly?: boolean; generation: number | null; region: string | null; state: string | null; onlyMissing: boolean; desiredMark: string | null; obtainedMark: string | null; desiredGroup?: string | null; /** Recorte pronto (`FocusId`). */ focus?: string | null }
export interface Prefs {
  navOrder?: string[];
  quickModules?: string[];
  compactLayout?: boolean;
  /** Boas-vindas dispensadas neste dispositivo. */
  welcomed?: boolean;
  /** `false` esconde as dicas da Brigette e do Willow. */
  assistant?: boolean;
  widgets?: string[];
  /** Cartões novos já apresentados a quem tinha uma escolha salva. */
  widgetsSeen?: string[];
  theme: ThemePref; view: ViewPref; familyCounters?:boolean; navCollapsed: boolean | null;
  /** Último índice de caixa visto (global e estável) e quantas caixas mostrar lado a lado. */
  /** Seções e tamanho da grade; legenda das caixas aberta. */
  gridGroup?: 'none' | 'origin' | 'box'; gridSize?: 'S' | 'M' | 'L'; legend?: boolean;
  /** Teclas de uma letra na Origin Living Dex (WCAG 2.1.4: podem ser desligadas). */
  letterKeys?: boolean;
  box: number; boxCount: 0 | 1 | 2 | 3 | 4 | 5 | 6; /* 0 = automático: ocupa toda a largura */ filters: DexFilters;
}
export const DEFAULT_FILTERS: DexFilters = { generation: null, region: null, state: null, onlyMissing: false, desiredMark: null, obtainedMark: null, desiredGroup: null, focus: null };
export const DEFAULT_PREFS: Prefs = { theme: 'auto', view: 'boxes', navCollapsed: null, box: 0, boxCount: 0, filters: DEFAULT_FILTERS };

export interface AppCtx {
  store: ProgressStore;
  /** Conclusões confirmadas de HOME Challenges e ações pessoais (Tarefa 008). */
  challenges: ChallengeStore;
  /** Registros confirmados da Move Dex (Tarefa 009). */
  moveDex: RegistryStore;
  /** Registros confirmados da Ability Dex (Tarefa 010). */
  abilityDex: RegistryStore;
  /** Objetivos do Special Pokémon (Tarefa 011), exemplares associados e categorias ativas. */
  special: RegistryStore;
  specialLinks: SpecialLinks;
  /** Sugestões "a confirmar" entre módulos. */
  crossLinks: CrossLinks;
  specialPrefs: SpecialPrefs;
  setSpecialPrefs: (update: (p: SpecialPrefs) => SpecialPrefs) => void;
  /** Preferências de preenchimento por módulo (só apresentação; entram nos backups). */
  fillPrefs: FillPrefs;
  setFillPrefs: (update: (p: FillPrefs) => FillPrefs) => void;
  db: ProgressDb | null;
  /** Mensagem quando o IndexedDB não está disponível (progresso só em memória). */
  dbProblem: string | null;
  prefs: Prefs;
  setPref: <K extends keyof Prefs>(k: K, v: Prefs[K]) => void;
  /** Preferências globais de obtenção (D-023); persistidas em `settings` e incluídas nos backups. */
  methodPrefs: MethodPrefs;
  setMethodPrefs: (update: (p: MethodPrefs) => MethodPrefs) => void;
  profiles: TrainerProfiles;
  setProfiles: (update: (p: TrainerProfiles) => TrainerProfiles) => void;
}
export const MobileToolbar = createContext<HTMLElement | null>(null);
export const AppContext = createContext<AppCtx | null>(null);
export const useApp = () => {
  const c = useContext(AppContext);
  if (!c) throw new Error('AppContext ausente');
  return c;
};
