import type { GuideCategory } from '../catalog/acquisition-methods';
import { evaluateOrigin, type EquivalenceSettings } from './origin-equivalence';

/**
 * Original Trainer (OT). Nunca presumido: o OT efetivo é declarado pelo usuário.
 * `OtOutcome` descreve só o que um MÉTODO tende a produzir; é uma regra geral (não verificada por jogo/geração específicos)
 * usada para ordenar recomendações, nunca para marcar um exemplar existente.
 */
export type OtKind = 'own' | 'third-party' | 'event-fixed' | 'unknown';
export const OT_KIND_LABEL: Record<OtKind, string> = { own: 'OT próprio', 'third-party': 'OT de terceiros', 'event-fixed': 'OT fixo de evento', unknown: 'OT desconhecido' };

export type OtOutcome = 'own' | 'conditional' | 'third' | 'fixed-possible';
export const OT_OUTCOME_LABEL: Record<OtOutcome, string> = {
  own: 'Compatível com OT próprio', conditional: 'OT próprio depende do caso (não presumido)', third: 'OT de terceiros', 'fixed-possible': 'Pode ter OT fixo do evento',
};
/** Resultado típico por categoria. Captura, reprodução e eclosão pelo próprio jogador usam o OT do jogador; presentes/ovos recebidos NÃO são presumidos. */
export function otOutcomeOf(category: GuideCategory): { outcome: OtOutcome; note: string } {
  switch (category) {
    case 'direct': case 'indirect': return { outcome: 'own', note: 'Captura ou obtenção no próprio jogo: OT do treinador que a realizou. Transferências preservam o OT conforme cada mecânica (conferir se o perfil cobre o jogo de início).' };
    case 'breeding': return { outcome: 'conditional', note: 'OT próprio só no cenário em que você produz, recebe e choca o ovo no mesmo jogo, sem troca; ovo recebido, trocado ou chocado em outro jogo/por outro treinador não é presumido (o OT não é, por padrão, o de quem recebeu o ovo).' };
    case 'trade': return { outcome: 'third', note: 'Troca: o OT é o do treinador original.' };
    case 'distribution': case 'event': case 'historical': return { outcome: 'fixed-possible', note: 'Eventos podem usar OT fixo ou o do jogador, conforme a distribuição (verificar caso a caso).' };
    default: return { outcome: 'conditional', note: 'Presentes, evoluções, fósseis e mudanças de forma dependem da origem do exemplar-base e das regras de cada jogo.' };
  }
}
export const OT_OUTCOME_RANK: Record<OtOutcome, number> = { own: 0, conditional: 1, 'fixed-possible': 2, third: 3 };

export interface ObjectiveInput {
  state: 'pending' | 'planned' | 'obtained' | 'transferred' | 'registration_confirmed';
  desired?: string; obtained?: string; otKind?: OtKind; otAccepted?: boolean;
  /** Origem obtida é presente/distribuição (para equivalências opt-in). */
  obtainedIsGift?: boolean;
}
/**
 * Avaliação INDEPENDENTE por dimensão. `complete` só é verdadeiro quando posse, transferência, origem e OT estão satisfeitos
 * (OT satisfeito = próprio ou exceção aceita). Não altera o estado de progresso do objetivo.
 */
export interface ObjectiveEvaluation {
  possession: boolean;
  transfer: 'done' | 'pending' | 'not-applicable';
  origin: 'satisfied' | 'different' | 'undeclared' | 'unspecified';
  ot: 'own' | 'not-own' | 'unknown';
  exceptionAccepted: boolean;
  complete: boolean;
}
export function evaluateObjective(i: ObjectiveInput, eq: EquivalenceSettings): ObjectiveEvaluation {
  const possession = i.state !== 'pending' && i.state !== 'planned';
  const transfer = !possession ? 'not-applicable' : i.state === 'obtained' ? 'pending' : 'done';
  const origin = possession ? evaluateOrigin(i.desired, i.obtained, eq, i.obtainedIsGift).verdict : 'unspecified';
  const ot = i.otKind === 'own' ? 'own' : i.otKind === undefined || i.otKind === 'unknown' ? 'unknown' : 'not-own';
  const exceptionAccepted = i.otAccepted === true && ot !== 'own';
  const complete = possession && transfer === 'done' && origin === 'satisfied' && (ot === 'own' || exceptionAccepted);
  return { possession, transfer, origin, ot, exceptionAccepted, complete };
}
