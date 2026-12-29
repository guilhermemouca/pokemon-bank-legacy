/**
 * Preenchimento reutilizável (Tarefa 009): lógica PURA compartilhada por Move Dex, HOME Challenges e (futuramente) Ability Dex.
 *
 * Três estados por item, nunca confundidos:
 *  - `registered`: o usuário CONFIRMOU o registro no HOME;
 *  - `pending`: o usuário confirmou que FALTA (registro conferido e ausente);
 *  - `unassessed`: ainda não avaliado (sem registro persistido). Ausência de informação ≠ ausência de registro.
 * O modo (`registered`/`missing`) é só PREFERÊNCIA DE APRESENTAÇÃO: muda o rótulo e o alvo do controle de marcação, nunca o progresso.
 * Itens inelegíveis (não verificados, não registráveis, desconhecidos) NUNCA são alterados por operações em massa.
 */
export type FillStatus = 'registered' | 'pending' | 'unassessed';
export type FillMode = 'registered' | 'missing';
export type FillModuleId = 'move-dex' | 'home-challenges' | 'ability-dex' | 'special-pokemon';
export const FILL_MODULES: readonly FillModuleId[] = ['move-dex', 'home-challenges', 'ability-dex', 'special-pokemon'];

export interface FillItem { key: string; status: FillStatus; eligible: boolean }
export type FillOp = 'mark-registered' | 'mark-pending' | 'toggle';
export interface FillChange { key: string; from: FillStatus; to: FillStatus }
export interface FillPlan { changes: FillChange[]; counts: { change: number; skip: number; ineligible: number }; op: FillOp; scopeSize: number }

/** Rótulo do alvo do controle de marcação por item, conforme o modo. */
export const controlTarget = (mode: FillMode): Exclude<FillStatus, 'unassessed'> => (mode === 'registered' ? 'registered' : 'pending');
export const controlLabel = (mode: FillMode) => (mode === 'registered' ? 'Registrado' : 'Pendente');

/** Próximo estado ao acionar o controle individual: alterna entre o alvo do modo e "não avaliado" (sem inverter o outro estado). */
export function nextStatus(current: FillStatus, mode: FillMode): FillStatus {
  const target = controlTarget(mode);
  return current === target ? 'unassessed' : target;
}
/** O controle aparece marcado quando o item está no estado-alvo do modo. */
export const controlChecked = (status: FillStatus, mode: FillMode) => status === controlTarget(mode);

/**
 * Planeja a operação sobre `scope` (chaves já restritas pelo chamador: selecionados, resultados filtrados ou todos os elegíveis).
 * `toggle`: registered ⇄ pending; não avaliados ficam intocados (não se presume nada sobre eles).
 */
export function planFill(op: FillOp, items: readonly FillItem[], scope: ReadonlySet<string> | null): FillPlan {
  const changes: FillChange[] = [];
  let skip = 0, ineligible = 0, size = 0;
  for (const it of items) {
    if (scope && !scope.has(it.key)) continue;
    size++;
    if (!it.eligible) { ineligible++; continue; }
    const to: FillStatus | null = op === 'mark-registered' ? 'registered' : op === 'mark-pending' ? 'pending'
      : it.status === 'registered' ? 'pending' : it.status === 'pending' ? 'registered' : null;
    if (to === null || to === it.status) { skip++; continue; }
    changes.push({ key: it.key, from: it.status, to });
  }
  return { changes, counts: { change: changes.length, skip, ineligible }, op, scopeSize: size };
}

/**
 * Inicialização da coleção: todos os elegíveis AINDA NÃO AVALIADOS passam a registrados. Pendências confirmadas e registros existentes
 * são preservados. Itens adicionados ao catálogo depois chegam como `unassessed` (nunca registrados automaticamente).
 */
export function planInitializeRegistered(items: readonly FillItem[]): FillPlan {
  const base = planFill('mark-registered', items, null);
  const pendingKept = new Set(items.filter((i) => i.eligible && i.status === 'pending').map((i) => i.key));
  const changes = base.changes.filter((c) => !pendingKept.has(c.key));
  return { ...base, changes, counts: { ...base.counts, change: changes.length, skip: base.counts.skip + (base.changes.length - changes.length) } };
}

/** "Inverter seleção": complemento da seleção dentro das chaves visíveis (resultado atual). */
export function invertSelection(visibleKeys: readonly string[], selected: ReadonlySet<string>): Set<string> {
  return new Set(visibleKeys.filter((k) => !selected.has(k)));
}

export interface FillProgress { registered: number; pending: number; unassessed: number; eligible: number; ineligibleRegistered: number }
/** Denominador = elegíveis. Registros de itens inelegíveis (declarados individualmente) ficam à parte, fora do denominador. */
export function fillProgress(items: readonly FillItem[]): FillProgress {
  const p: FillProgress = { registered: 0, pending: 0, unassessed: 0, eligible: 0, ineligibleRegistered: 0 };
  for (const it of items) {
    if (!it.eligible) { if (it.status === 'registered') p.ineligibleRegistered++; continue; }
    p.eligible++;
    p[it.status]++;
  }
  return p;
}

/** "Exibir somente faltantes": tudo que não está registrado (pendente ou ainda não avaliado). */
export const isMissingStatus = (s: FillStatus) => s !== 'registered';
