/**
 * Categorias ativas do Special Pokémon (Tarefa 011): `settings['special-prefs']`, classe A (entra nos backups). Só apresentação:
 * desativar uma categoria a oculta e a tira do denominador, sem apagar progresso. Módulo mínimo para não pesar no JS inicial.
 */
export const SPECIAL_PREFS_KEY = 'special-prefs';
export interface SpecialPrefs { version: 1; disabledCategories: string[] }
export const DEFAULT_SPECIAL_PREFS: SpecialPrefs = { version: 1, disabledCategories: [] };
export function normalizeSpecialPrefs(raw: unknown): SpecialPrefs {
  const d = raw && typeof raw === 'object' ? (raw as { disabledCategories?: unknown }).disabledCategories : undefined;
  return { version: 1, disabledCategories: Array.isArray(d) ? [...new Set(d.filter((x): x is string => typeof x === 'string'))].sort() : [] };
}
export const toggleCategory = (p: SpecialPrefs, id: string, on: boolean): SpecialPrefs =>
  ({ version: 1, disabledCategories: (on ? p.disabledCategories.filter((x) => x !== id) : [...new Set([...p.disabledCategories, id])]).sort() });
