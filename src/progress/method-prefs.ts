import { METHODS, type MethodDef } from '../catalog/acquisition-methods';
import { NO_EQUIVALENCES, type EquivalenceSettings } from '../domain/origin-equivalence';

/**
 * Preferências GLOBAIS de obtenção (reutilizáveis por Move Dex, Ability Dex, HOME Challenges, Special Pokémon e Capture Planner).
 * Guardadas como `settings['pbl-method-prefs']` (classe A: entram nos backups). Desativar um método é só preferência de EXIBIÇÃO:
 * não exclui catálogo, não apaga progresso, não invalida exemplares nem altera a origem efetiva.
 */
export const METHOD_PREFS_KEY = 'method-prefs';
export type GuideSort = 'chance' | 'steps' | 'direct' | 'owned' | 'bank' | 'effort';
export interface MethodPrefs {
  version: 1;
  /** Jogos possuídos (ids `game:`/`version:`). */
  ownedGames: string[];
  /** Acesso pessoal a recursos/métodos (`amethod:*`). Ausente = não informado. */
  access: Record<string, boolean>;
  /** Exibição por método: `false` oculta; ausente = padrão (histórico oculto, demais visíveis). */
  enabled: Record<string, boolean>;
  canTrade: boolean;
  showHistorical: boolean;
  showUnowned: boolean;
  onlyExecutable: boolean;
  prioritizeOwned: boolean;
  /** Priorizar métodos compatíveis com OT próprio no guia (padrão: sim). */
  preferOwnOt: boolean;
  equivalences: EquivalenceSettings;
  sort: GuideSort;
}
export const DEFAULT_METHOD_PREFS: MethodPrefs = {
  version: 1, ownedGames: [], access: {}, enabled: {}, canTrade: true, showHistorical: false, showUnowned: true, onlyExecutable: false, prioritizeOwned: false, preferOwnOt: true,
  equivalences: NO_EQUIVALENCES, sort: 'direct',
};

/** Normaliza o valor lido (backup/IndexedDB antigos ou corrompidos nunca quebram a interface). */
export function normalizeMethodPrefs(raw: unknown): MethodPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<MethodPrefs>;
  const rec = (v: unknown) => Object.fromEntries(Object.entries((v && typeof v === 'object' ? v : {}) as Record<string, unknown>).filter(([, x]) => typeof x === 'boolean')) as Record<string, boolean>;
  const eq = (r.equivalences ?? {}) as Partial<EquivalenceSettings>;
  const SORTS: GuideSort[] = ['chance', 'steps', 'direct', 'owned', 'bank', 'effort'];
  return {
    version: 1,
    ownedGames: Array.isArray(r.ownedGames) ? r.ownedGames.filter((x): x is string => typeof x === 'string') : [],
    access: rec(r.access), enabled: rec(r.enabled),
    canTrade: r.canTrade !== false, showHistorical: r.showHistorical === true, showUnowned: r.showUnowned !== false, onlyExecutable: r.onlyExecutable === true, prioritizeOwned: r.prioritizeOwned === true, preferOwnOt: r.preferOwnOt !== false,
    equivalences: { enabled: Array.isArray(eq.enabled) ? eq.enabled.filter((x): x is string => typeof x === 'string') : [], includeGifts: eq.includeGifts === true },
    sort: SORTS.includes(r.sort as GuideSort) ? (r.sort as GuideSort) : 'direct',
  };
}

/** O método é exibido? (apresentação apenas; compatibilidade e disponibilidade são avaliadas à parte). */
export function isMethodShown(def: MethodDef, p: MethodPrefs): boolean {
  const explicit = p.enabled[def.id];
  if (explicit === false) return false;
  if (def.historical && !p.showHistorical && explicit !== true) return false;
  if (p.onlyExecutable && (def.availability === 'ended')) return false;
  return true;
}
/** Recomendável como executável AGORA: não encerrado e não histórico. */
export const isExecutableNow = (def: MethodDef) => def.availability !== 'ended' && !def.historical;

export function setMany(p: MethodPrefs, ids: readonly string[], value: boolean): MethodPrefs {
  return { ...p, enabled: { ...p.enabled, ...Object.fromEntries(ids.map((i) => [i, value])) } };
}
export const methodsOfGroup = (group: MethodDef['group'], generation?: number | null) => METHODS.filter((m) => m.group === group && (generation === undefined || m.generation === generation));
