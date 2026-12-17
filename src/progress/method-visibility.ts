import { METHODS, type MethodDef } from '../catalog/acquisition-methods';
import type { MethodPrefs } from './method-prefs';

/** Visibilidade de métodos (separada de `method-prefs` para o catálogo de métodos não entrar no JS inicial; Tarefa 009). */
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
