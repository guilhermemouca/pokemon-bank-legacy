import type { Catalog } from '../catalog/schema';
import { catalogIds } from '../catalog/ids';
import { GOAL_STATES, type Goal, type GoalState, type Progress, type Specimen } from './schema';

void GOAL_STATES;

export type TransitionResult = { ok: true; goal: Goal } | { ok: false; errors: string[] };

/**
 * Estado é por objetivo e muda só por ação explícita. Transições não precisam ser lineares.
 * `transferred` exige jogo/rota de transferência informados (DATA_SCHEMA §5).
 */
export function transitionGoal(goal: Goal, next: GoalState, now: string, patch: Partial<Pick<Goal, 'transferGameId' | 'transferRouteRuleIds' | 'obtainedOriginId' | 'obtainedOriginSource'>> = {}): TransitionResult {
  const merged: Goal = { ...goal, ...patch, state: next, updatedAt: now };
  const errors: string[] = [];
  if (next === 'transferred' && !merged.transferGameId && !(merged.transferRouteRuleIds?.length)) {
    errors.push('transferred exige transferGameId ou rota de transferência');
  }
  return errors.length ? { ok: false, errors } : { ok: true, goal: merged };
}

/** Alterar a origem desejada não toca estado, origem obtida nem o sujeito (RF-OLD-10). */
export function setDesiredOrigin(goal: Goal, gameId: string | undefined, now: string): Goal {
  const { desiredOriginId: _old, ...rest } = goal;
  return { ...rest, ...(gameId ? { desiredOriginId: gameId } : {}), updatedAt: now };
}

export const originDiverges = (g: Goal): boolean =>
  g.desiredOriginId !== undefined && g.obtainedOriginId !== undefined && g.desiredOriginId !== g.obtainedOriginId;

/** Vincula uma obtenção a um objetivo. Idempotente; não altera o estado de nenhum objetivo. */
export function linkSpecimen(p: Progress, specimenId: string, goalId: string, now: string): Progress {
  if (!p.specimens.some((s) => s.id === specimenId)) throw new Error(`exemplar inexistente: ${specimenId}`);
  if (!p.goals.some((g) => g.id === goalId)) throw new Error(`objetivo inexistente: ${goalId}`);
  if (p.goalLinks.some((l) => l.specimenId === specimenId && l.goalId === goalId)) return p;
  return { ...p, goalLinks: [...p.goalLinks, { specimenId, goalId, linkedAt: now }] };
}

export interface GoalCandidate { goal: Goal; origin: 'match' | 'differs' | 'unspecified'; linked: boolean }

/** RF-TR-06: objetivos a que uma obtenção poderia servir (sinaliza; não conclui nada). */
export function goalsServedBy(p: Progress, specimen: Specimen): GoalCandidate[] {
  return p.goals
    .filter((g) => g.subjectId === specimen.subjectId)
    .map((goal) => ({
      goal,
      linked: p.goalLinks.some((l) => l.specimenId === specimen.id && l.goalId === goal.id),
      origin: !goal.desiredOriginId || !specimen.recordedOriginGameId
        ? 'unspecified' as const
        : goal.desiredOriginId === specimen.recordedOriginGameId ? 'match' as const : 'differs' as const,
    }));
}

export interface Orphan { store: string; recordId: string; field: string; ref: string }

const REF_FIELDS: Record<string, string[]> = {
  goals: ['subjectId', 'desiredOriginId', 'obtainedOriginId', 'transferGameId'],
  specimens: ['subjectId', 'captureGameId', 'methodId', 'recordedOriginGameId'],
  registrations: ['subjectId', 'originGameId', 'viaServiceId', 'ruleId'],
  personalActions: ['actionId'],
  ownedGames: ['gameId'],
};

/**
 * Atualização de catálogo nunca reescreve progresso: devolve o MESMO objeto e relata referências órfãs
 * (ids removidos do catálogo). Reconciliação é decisão explícita do usuário.
 */
export function reconcileWithCatalog(p: Progress, c: Catalog): { progress: Progress; orphans: Orphan[] } {
  const ids = catalogIds(c);
  const orphans: Orphan[] = [];
  for (const [store, fields] of Object.entries(REF_FIELDS)) {
    for (const rec of (p as unknown as Record<string, Record<string, unknown>[]>)[store] ?? []) {
      for (const field of fields) {
        const ref = rec[field];
        if (typeof ref === 'string' && !ids.has(ref)) {
          orphans.push({ store, recordId: String(rec.id ?? rec.gameId), field, ref });
        }
      }
    }
  }
  return { progress: p, orphans };
}
