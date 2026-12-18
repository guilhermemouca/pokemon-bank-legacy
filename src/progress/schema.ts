import { arr, bool, lit, num, obj, opt, str, type Infer } from '../schema/core';
import { GOAL_KINDS, id, isoInstant } from '../catalog/schema';

/**
 * Progresso pessoal (IndexedDB `pbl-progress`). Referencia IDs do catálogo e nunca copia seus dados.
 * Separa: exemplar (posse) · registro · conquista (via objetivo) · ação pessoal.
 */
export const GOAL_STATES = lit('pending', 'planned', 'obtained', 'transferred', 'registration_confirmed');
export type GoalState = Infer<typeof GOAL_STATES>;

/**
 * Origem referenciável pelo progresso: jogo do catálogo complementar (`game:`) ou versão importada sem jogo
 * complementar (`version:`; D-020). Nenhuma das duas implica regra de transferência conhecida.
 */
export const originRef = str({ pattern: /^(?:game|version|group):[a-z0-9]+(?:[-:][a-z0-9]+)*$/ });

export const MODULES = lit('origin-living-dex', 'home-challenges', 'move-dex', 'ability-dex', 'special-pokemon');

export const goalSchema = obj({
  id: id('goal'),
  module: MODULES,
  kind: GOAL_KINDS,
  subjectId: id(),
  /** Origem desejada (escolha do usuário) — independente da obtida e da geração de introdução. */
  desiredOriginId: opt(originRef),
  shiny: opt(bool()),
  /** Origem efetivamente obtida/registrada (declarada pelo usuário ou derivada do exemplar). */
  obtainedOriginId: opt(originRef),
  state: GOAL_STATES,
  gigantamax: opt(bool()),
  /** Como `obtainedOriginId` foi definida: 'auto' = preenchida pelo aplicativo ao marcar obtido; 'declared' = declarada pelo usuário. Ausente = dado legado (indistinguível, preservado). */
  obtainedOriginSource: opt(lit('auto', 'declared')),
  /** Origin Mark declarada do exemplar (id de MarkId); ausente = derivada da origem obtida. */
  obtainedMarkId: opt(str()),
  /** Data conhecida do exemplar (AAAA-MM-DD); declaração pessoal. */
  obtainedDate: opt(str({ pattern: /^\d{4}-\d{2}-\d{2}$/ })),
  /** Texto livre: método/evento (ex.: Mystery Gift). Declaração pessoal, não legalidade verificada. */
  obtainedNote: opt(str()),
  /** Original Trainer efetivo (nunca presumido). `otAccepted` = exceção aceita pelo usuário, sem alterar os metadados. */
  otKind: opt(lit('own', 'third-party', 'event-fixed', 'unknown')),
  otName: opt(str()),
  otProfileId: opt(str()),
  otAccepted: opt(bool()),
  /** HOME Challenges (Tarefa 008): nível confirmado (1..n) do desafio `subjectId`; ausente nos demais módulos. */
  tier: opt(num({ int: true, min: 1 })),
  /** Informado quando state = transferred. */
  transferGameId: opt(id('game')),
  transferRouteRuleIds: opt(arr(id('rule'))),
  updatedAt: isoInstant,
});
export type Goal = Infer<typeof goalSchema>;

export const specimenSchema = obj({
  id: id('specimen'),
  subjectId: id(),
  captureGameId: opt(id('game')),
  shiny: opt(bool()),
  methodId: opt(id('method')),
  /** Rota de transferência efetivamente usada (saltos em ordem). */
  routeRuleIds: opt(arr(id('rule'))),
  recordedOriginGameId: opt(id('game')),
  originMark: opt(str()),
  recordedRegion: opt(str()),
  currentLocation: opt(str()),
  notes: opt(str()),
  createdAt: isoInstant,
});
export type Specimen = Infer<typeof specimenSchema>;

/** Uma obtenção pode servir a vários objetivos; cada objetivo só muda por ação explícita. */
export const goalLinkSchema = obj({
  specimenId: id('specimen'),
  goalId: id('goal'),
  linkedAt: isoInstant,
});
export type GoalLink = Infer<typeof goalLinkSchema>;

/** Registro declarado pelo usuário. `specimenId` ausente = registro sem posse efetiva. */
export const registrationSchema = obj({
  id: id('registration'),
  kind: lit('dex', 'origin', 'move', 'ability', 'shiny-registration'),
  subjectId: id(),
  originGameId: opt(id('game')),
  viaServiceId: opt(id('service')),
  specimenId: opt(id('specimen')),
  ruleId: opt(id('regrule')),
  declaredAt: isoInstant,
  notes: opt(str()),
});
export type Registration = Infer<typeof registrationSchema>;

export const personalActionSchema = obj({
  id: id('personalaction'),
  actionId: id('action'),
  doneAt: isoInstant,
  notes: opt(str()),
});
export type PersonalAction = Infer<typeof personalActionSchema>;

export const ownedGameSchema = obj({
  gameId: id('game'),
  owned: bool(),
  notes: opt(str()),
});

export const progressSchema = obj({
  meta: obj({ schemaVersion: num({ int: true, min: 1 }), catalogVersion: str({ min: 1 }) }),
  ownedGames: arr(ownedGameSchema),
  goals: arr(goalSchema),
  specimens: arr(specimenSchema),
  goalLinks: arr(goalLinkSchema),
  registrations: arr(registrationSchema),
  personalActions: arr(personalActionSchema),
});
export type Progress = Infer<typeof progressSchema>;
