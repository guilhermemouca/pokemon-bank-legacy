import { evaluateOrigin, groupOf } from './origin-equivalence';
import type { Goal, GoalState } from '../progress/schema';
import type { OtKind } from './ot';

/**
 * Edição em massa: planejamento PURO e por item. Nada é aplicado aqui; a aplicação é uma única ação reversível no store.
 * Cada item é: 'change' (será alterado), 'skip' (já está no valor ou nada a fazer) ou 'incompatible' (não deve receber o valor).
 * Metadados existentes não são sobrescritos silenciosamente: divergentes ficam 'incompatible' (conflito) salvo `overwrite`.
 */
export type BulkOp =
  | { kind: 'state'; state: Exclude<GoalState, 'transferred'> }
  | { kind: 'transfer'; gameId: string }
  | { kind: 'desired'; group: string | null }
  | { kind: 'obtained-origin'; origin: string }
  | { kind: 'ot'; otKind: OtKind; otName?: string };
export interface BulkTarget { key: string; goal: Goal | undefined; /** Grupos de origem com candidato para a espécie; `null` = sem dados (desconhecido). */ candidateGroups?: ReadonlySet<string> | null }
export type BulkStatus = 'change' | 'skip' | 'incompatible';
export interface BulkItem { key: string; status: BulkStatus; reason?: string }
export interface BulkPlan { items: BulkItem[]; counts: Record<BulkStatus, number> }
export interface BulkOptions { overwrite?: boolean; includeIncompatible?: boolean }

const OBTAINED: GoalState[] = ['obtained', 'transferred', 'registration_confirmed'];

export function planBulk(op: BulkOp, targets: readonly BulkTarget[], opts: BulkOptions = {}): BulkPlan {
  const items = targets.map((t): BulkItem => {
    const g = t.goal, state = g?.state ?? 'pending';
    switch (op.kind) {
      case 'state':
        if (state === op.state || (op.state === 'obtained' && OBTAINED.includes(state))) return { key: t.key, status: 'skip', reason: 'já está neste estado (ou além)' };
        return { key: t.key, status: 'change' };
      case 'transfer': {
        if (state === 'transferred' && g?.transferGameId === op.gameId) return { key: t.key, status: 'skip', reason: 'transferência já registrada' };
        if (state === 'pending' || state === 'planned') return { key: t.key, status: 'incompatible', reason: 'ainda não obtido' };
        if (g?.obtainedOriginId && groupOf(g.obtainedOriginId).id !== groupOf(op.gameId).id) return { key: t.key, status: 'incompatible', reason: 'jogo de transferência difere do jogo de origem obtido' };
        return { key: t.key, status: 'change' };
      }
      case 'desired': {
        const cur = g?.desiredOriginId ? groupOf(g.desiredOriginId).id : null;
        if ((op.group ?? null) === cur) return { key: t.key, status: 'skip', reason: 'já definida' };
        if (op.group && t.candidateGroups !== undefined && !(t.candidateGroups?.has(op.group))) return { key: t.key, status: 'incompatible', reason: t.candidateGroups === null ? 'sem dados de obtenção para validar' : 'sem caminho de obtenção para este grupo' };
        return { key: t.key, status: 'change' };
      }
      case 'obtained-origin': {
        if (!OBTAINED.includes(state)) return { key: t.key, status: 'incompatible', reason: 'sem exemplar (não obtido)' };
        if (g?.obtainedOriginId && groupOf(g.obtainedOriginId).id === groupOf(op.origin).id && g.obtainedOriginId === op.origin) return { key: t.key, status: 'skip', reason: 'já declarada' };
        if (g?.obtainedOriginId && g.obtainedOriginSource === 'declared' && !opts.overwrite && evaluateOrigin(g.obtainedOriginId, op.origin).verdict !== 'satisfied') return { key: t.key, status: 'incompatible', reason: 'origem declarada diferente (preservada)' };
        return { key: t.key, status: 'change' };
      }
      case 'ot': {
        if (!OBTAINED.includes(state)) return { key: t.key, status: 'incompatible', reason: 'sem exemplar (não obtido)' };
        if (g?.otKind === op.otKind && (g.otName ?? '') === (op.otName ?? g.otName ?? '')) return { key: t.key, status: 'skip', reason: 'já registrado' };
        if (g?.otKind && g.otKind !== 'unknown' && !opts.overwrite) return { key: t.key, status: 'incompatible', reason: 'OT já registrado (preservado)' };
        return { key: t.key, status: 'change' };
      }
    }
  });
  const counts = { change: 0, skip: 0, incompatible: 0 };
  for (const i of items) counts[i.status]++;
  return { items, counts };
}
/** Chaves a aplicar: 'change' + (opcionalmente) incompatíveis quando o usuário os inclui explicitamente. */
export const keysToApply = (plan: BulkPlan, opts: BulkOptions = {}) => plan.items.filter((i) => i.status === 'change' || (opts.includeIncompatible && i.status === 'incompatible')).map((i) => i.key);
