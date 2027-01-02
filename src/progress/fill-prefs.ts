import { FILL_MODULES, type FillMode, type FillModuleId } from '../domain/fill';

/**
 * Preferências de preenchimento POR MÓDULO (Tarefa 009): `settings['fill-prefs']`, classe A (entra nos backups).
 * Só apresentação: nunca altera o progresso. Valores corrompidos ou ausentes voltam ao padrão.
 */
export const FILL_PREFS_KEY = 'fill-prefs';
export interface ModuleFillPrefs { mode: FillMode; onlyMissing: boolean; /** Recorte "Só Bank"; ausente = desligado. */ onlyBank?: boolean }
export interface FillPrefs { version: 1; modules: Record<FillModuleId, ModuleFillPrefs> }
export const DEFAULT_MODULE_FILL: ModuleFillPrefs = { mode: 'registered', onlyMissing: false };
export const DEFAULT_FILL_PREFS: FillPrefs = { version: 1, modules: { 'move-dex': DEFAULT_MODULE_FILL, 'home-challenges': DEFAULT_MODULE_FILL, 'ability-dex': DEFAULT_MODULE_FILL, 'special-pokemon': DEFAULT_MODULE_FILL } };

export function normalizeFillPrefs(raw: unknown): FillPrefs {
  const mods = ((raw && typeof raw === 'object' ? (raw as { modules?: unknown }).modules : undefined) ?? {}) as Record<string, Partial<ModuleFillPrefs> | undefined>;
  const one = (m: Partial<ModuleFillPrefs> | undefined): ModuleFillPrefs => ({
    mode: m?.mode === 'missing' ? 'missing' : 'registered', onlyMissing: m?.onlyMissing === true, ...(m?.onlyBank === true ? { onlyBank: true } : {}),
  });
  return { version: 1, modules: Object.fromEntries(FILL_MODULES.map((id) => [id, one(mods[id])])) as Record<FillModuleId, ModuleFillPrefs> };
}
export const setModuleFill = (p: FillPrefs, id: FillModuleId, patch: Partial<ModuleFillPrefs>): FillPrefs =>
  ({ ...p, modules: { ...p.modules, [id]: { ...p.modules[id], ...patch } } });
