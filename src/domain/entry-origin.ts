import { evaluateOrigin, groupOf, type EquivalenceSettings, type OriginEvaluation } from './origin-equivalence';
import { markStatus, type MarkId, type MarkStatus } from './origin-marks';

/**
 * Origem de um objetivo para exibição/filtro: desejada (escolhida ou preferencial), preferencial, obtida e as marcas de cada uma.
 * As três são independentes; mudar a desejada nunca desloca o Pokémon nem altera a obtida. Formas não herdam a origem preferencial
 * da espécie (dado específico ausente ⇒ marca desconhecida).
 */
export interface EntryOrigin {
  desired: string | null;
  desiredSource: 'chosen' | 'preferred' | 'none';
  desiredGroup: string | null;
  desiredMark: MarkId;
  obtained: string | null;
  obtainedMark: MarkId | null;
  evaluation: OriginEvaluation;
  markStatus: MarkStatus;
}
export interface GoalOrigins { desiredOriginId?: string; obtainedOriginId?: string }

export function entryOrigin(goal: GoalOrigins | undefined, preferred: string | null, eq: EquivalenceSettings): EntryOrigin {
  const chosen = goal?.desiredOriginId ?? null;
  const desired = chosen ?? preferred;
  const obtained = goal?.obtainedOriginId ?? null;
  const desiredMark: MarkId = desired ? groupOf(desired).mark : 'unknown';
  const obtainedMark = obtained ? groupOf(obtained).mark : null;
  return {
    desired, desiredSource: chosen ? 'chosen' : preferred ? 'preferred' : 'none', desiredGroup: desired ? groupOf(desired).id : null, desiredMark, obtained, obtainedMark,
    evaluation: evaluateOrigin(desired ?? undefined, obtained ?? undefined, eq), markStatus: markStatus(desiredMark, obtainedMark),
  };
}
