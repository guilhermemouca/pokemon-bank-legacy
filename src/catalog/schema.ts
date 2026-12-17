import {
  arr, bool, lazy, lit, nullable, num, obj, opt, refine, str, tagged,
  type Infer, type Issue, type Schema,
} from '../schema/core';

/** IDs estáveis e legíveis: `<tipo>:<slug>[:<slug>...]`. Nunca reutilizados nem renomeados (ver DATA_SCHEMA §1). */
export const ID_PATTERN = /^[a-z][a-z0-9]*:[a-z0-9]+(?:[-:][a-z0-9]+)*$/;
export const id = (prefix?: string): Schema<string> =>
  str({ pattern: prefix ? new RegExp(`^${prefix}:[a-z0-9]+(?:[-:][a-z0-9]+)*$`) : ID_PATTERN });

export const isoDate = str({ pattern: /^\d{4}-\d{2}-\d{2}$/ });
export const isoInstant = str({ pattern: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/ });

// ---------------------------------------------------------------- Fontes e evidência

export const SOURCE_KINDS = lit('official', 'specialized', 'community', 'open-data', 'press');
export const sourceSchema = obj({
  id: id('src'),
  title: str({ min: 1 }),
  url: str({ pattern: /^https:\/\// }),
  publisher: str({ min: 1 }),
  kind: SOURCE_KINDS,
  consultedAt: isoDate,
  license: opt(str()),
  note: opt(str()),
});
export type Source = Infer<typeof sourceSchema>;

/**
 * Qualidade da evidência — independente de disponibilidade e de impacto do Bank.
 * official: fonte oficial · corroborated: ≥2 fontes independentes · documented: 1 fonte secundária/comunitária
 * inferred: dedução explícita · unverified: sem verificação · conflicting: fontes divergem.
 */
export const EVIDENCE_GRADES = lit('official', 'corroborated', 'documented', 'inferred', 'unverified', 'conflicting');
export type EvidenceGrade = Infer<typeof EVIDENCE_GRADES>;

export const evidenceSchema = refine(
  obj({
    grade: EVIDENCE_GRADES,
    sources: arr(id('src')),
    verifiedAt: opt(isoDate),
    conflicts: opt(arr(obj({ sourceId: id('src'), claim: str({ min: 1 }) }))),
    note: opt(str()),
  }),
  (e, path, out: Issue[]) => {
    const need = (code: string, message: string) => out.push({ path, code, message });
    if (['official', 'corroborated', 'documented'].includes(e.grade)) {
      if (e.sources.length < 1) need('evidence-sources', `${e.grade} exige ao menos 1 fonte`);
      if (!e.verifiedAt) need('evidence-verified-at', `${e.grade} exige verifiedAt`);
    }
    if (e.grade === 'corroborated' && new Set(e.sources).size < 2) {
      need('evidence-corroboration', 'corroborated exige ao menos 2 fontes distintas');
    }
    if (e.grade === 'conflicting' && (e.conflicts?.length ?? 0) < 1) {
      need('evidence-conflicts', 'conflicting exige conflicts[]');
    }
    if (e.grade === 'inferred' && !e.note) need('evidence-note', 'inferred exige note com a base da dedução');
  },
);
export type Evidence = Infer<typeof evidenceSchema>;

/** Dado ausente é explícito: nunca preenchido por inferência. */
export type Missing = { missing: true; note?: string };
export type Claimed<T> = { value: T; evidence: Evidence } | Missing;
const missingSchema = obj({ missing: lit(true), note: opt(str()) });
export function claimed<T>(inner: Schema<T>): Schema<Claimed<T>> {
  const known = obj({ value: inner, evidence: evidenceSchema });
  return {
    check(v, path, out) {
      if (typeof v === 'object' && v !== null && 'missing' in v) missingSchema.check(v, path, out);
      else known.check(v, path, out);
    },
  };
}

/** Disponibilidade atual de uma rota/obtenção, na data `asOf`. */
export const AVAILABILITY = lit('executable', 'conditional', 'event-ended', 'announced-alternative', 'impossible', 'unknown');
export type Availability = Infer<typeof AVAILABILITY>;
export const availabilitySchema = obj({ status: AVAILABILITY, asOf: isoDate, note: opt(str()) });

/** Dependência do Pokémon Bank (calculada ao longo da rota). */
export const BANK_DEPENDENCY = lit('none', 'required', 'optional', 'unknown');
export type BankDependency = Infer<typeof BANK_DEPENDENCY>;

// ---------------------------------------------------------------- Jogos e serviços

export const gameSchema = obj({
  id: id('game'),
  /** Agrupa variantes do mesmo título (ex.: `crystal` para cartucho e VC). */
  titleFamily: str({ min: 1 }),
  title: str({ min: 1 }),
  /** Ausente para itens fora da numeração principal (ex.: Pokémon GO). */
  generation: opt(num({ int: true, min: 1 })),
  edition: lit('original', 'remake', 'virtual-console', 'relaunch', 'demo'),
  platform: str({ min: 1 }),
  variantOf: opt(id('game')),
  originMark: claimed(nullable(str())),
  evidence: evidenceSchema,
});
export type Game = Infer<typeof gameSchema>;

export const serviceSchema = obj({
  id: id('service'),
  kind: lit('bank', 'transporter', 'home', 'time-capsule', 'go-link', 'pal-park', 'poke-transfer', 'link-cable'),
  name: str({ min: 1 }),
  evidence: evidenceSchema,
});
export type Service = Infer<typeof serviceSchema>;

// ---------------------------------------------------------------- Espécies, formas, movimentos, habilidades

export const pokeApiRefSchema = obj({
  resource: lit('pokemon-species', 'pokemon', 'ability', 'move'),
  id: num({ int: true, min: 1 }),
  name: str({ min: 1 }),
});
export type PokeApiRef = Infer<typeof pokeApiRefSchema>;

export const speciesSchema = obj({
  id: id('species'),
  dexNumber: num({ int: true, min: 1 }),
  name: str({ min: 1 }),
  pokeapi: opt(pokeApiRefSchema),
  introGeneration: num({ int: true, min: 1 }),
  introRegion: str({ min: 1 }),
  evidence: evidenceSchema,
});
export type Species = Infer<typeof speciesSchema>;

export const formSchema = obj({
  id: id('form'),
  speciesId: id('species'),
  kind: lit('special', 'mega', 'regional', 'cosmetic', 'ability-bound'),
  label: str({ min: 1 }),
  pokeapi: opt(pokeApiRefSchema),
  relevantForLivingDex: claimed(bool()),
  evidence: evidenceSchema,
});
export type Form = Infer<typeof formSchema>;

export const abilitySchema = obj({
  id: id('ability'),
  name: str({ min: 1 }),
  pokeapi: opt(pokeApiRefSchema),
  /** existência ≠ aprendizagem ≠ registro (PRODUCT RF-MV-03) */
  registrable: claimed(bool()),
  evidence: evidenceSchema,
});
export type Ability = Infer<typeof abilitySchema>;

export const moveSchema = obj({
  id: id('move'),
  name: str({ min: 1 }),
  pokeapi: opt(pokeApiRefSchema),
  generation: num({ int: true, min: 1 }),
  registrable: claimed(bool()),
  /** Candidato a depender do Bank: lista de trabalho, não afirmação de exclusividade. */
  bankCandidate: claimed(bool()),
  note: opt(str()),
});
export type Move = Infer<typeof moveSchema>;

// ---------------------------------------------------------------- Obtenção, transferência, rotas

export const methodSchema = obj({
  id: id('method'),
  subjectId: id(),
  gameId: id('game'),
  kind: lit('wild', 'static', 'evolution', 'breeding', 'gift', 'trade', 'fossil', 'event', 'transfer-assigned', 'other'),
  location: opt(claimed(str())),
  level: opt(num({ int: true, min: 1, max: 100 })),
  conditions: arr(str()),
  evidence: evidenceSchema,
});
export type AcquisitionMethod = Infer<typeof methodSchema>;

const conditionSchema = tagged('kind', [
  obj({ kind: lit('species-only'), speciesIds: arr(id('species'), { min: 1 }) }),
  obj({ kind: lit('species-blocked'), speciesIds: arr(id('species'), { min: 1 }), reason: str({ min: 1 }) }),
  obj({ kind: lit('fact'), key: str({ min: 1 }), equals: bool(), reason: str({ min: 1 }), appliesTo: opt(arr(id('species'), { min: 1 })) }),
  /** Geração de introdução da espécie (dado importado). Ausente no exemplar ⇒ resultado desconhecido. */
  obj({ kind: lit('intro-generation'), min: opt(num({ int: true, min: 1 })), max: opt(num({ int: true, min: 1 })), reason: str({ min: 1 }) }),
  obj({ kind: lit('min-level'), level: num({ int: true, min: 1, max: 100 }), reason: str({ min: 1 }), appliesTo: opt(arr(id('species'), { min: 1 })) }),
]);
export type Condition = Infer<typeof conditionSchema>;

const metadataChangeSchema = tagged('kind', [
  /** `from`/`to` = jogo de saída/entrada do salto; ou ID de jogo literal. */
  obj({ kind: lit('recorded-origin'), gameId: str({ min: 1 }) }),
  obj({ kind: lit('origin-mark'), markId: str({ min: 1 }) }),
  obj({ kind: lit('held-item-removed') }),
  obj({ kind: lit('note'), text: str({ min: 1 }) }),
]);
export type MetadataChange = Infer<typeof metadataChangeSchema>;

export const transferRuleSchema = obj({
  id: id('rule'),
  from: id(),
  to: id(),
  via: opt(id('service')),
  conditions: arr(conditionSchema),
  metadataChanges: arr(metadataChangeSchema),
  bankDependency: BANK_DEPENDENCY,
  /**
   * `generic` (padrão): entra no grafo de busca de rotas. `case`: regra de caso de referência, mais restrita
   * que a genérica da mesma aresta; é ignorada na busca quando houver regra genérica.
   */
  scope: opt(lit('generic', 'case')),
  /** Encerramento declarado do salto; ausente = sem data conhecida (nunca inferir). */
  closesAt: opt(isoInstant),
  evidence: evidenceSchema,
  note: opt(str()),
});
export type TransferRule = Infer<typeof transferRuleSchema>;

/**
 * Modelo de regra para várias arestas (produto `from × to`), evitando duplicação manual por jogo.
 * `expandRuleTemplates` gera TransferRules com IDs determinísticos.
 */
export const ruleTemplateSchema = obj({
  id: id('ruletpl'),
  from: arr(id(), { min: 1 }),
  to: arr(id(), { min: 1 }),
  via: opt(id('service')),
  conditions: arr(conditionSchema),
  metadataChanges: arr(metadataChangeSchema),
  bankDependency: BANK_DEPENDENCY,
  scope: opt(lit('generic', 'case')),
  closesAt: opt(isoInstant),
  evidence: evidenceSchema,
  note: opt(str()),
});
export type RuleTemplate = Infer<typeof ruleTemplateSchema>;

/**
 * Uma alternativa ordenada de obtenção de um sujeito: separa
 * origem registrada (resultado) · método de obtenção · rota de transferência · disponibilidade · evidência.
 */
export const pathSchema = obj({
  id: id('path'),
  subjectId: id(),
  rank: num({ int: true, min: 1 }),
  /** Ausente = origem registrada não conhecida (nunca presumida). */
  recordedOriginGameId: opt(id('game')),
  /** Ausente = método não verificado ou inexistente (ex.: origem impossível). */
  methodId: opt(id('method')),
  hopRuleIds: arr(id('rule')),
  availability: availabilitySchema,
  window: opt(obj({ opensAt: opt(isoInstant), closesAt: opt(isoInstant) })),
  evidence: evidenceSchema,
  note: opt(str()),
});
export type ObtainPath = Infer<typeof pathSchema>;

// ---------------------------------------------------------------- Registro, desafios, ações

export type Requirement =
  | { kind: 'all'; items: Requirement[] }
  | { kind: 'any'; items: Requirement[] }
  | { kind: 'registered'; subjectId: string; originGameIds?: string[]; viaServiceId?: string }
  | { kind: 'action'; actionId: string }
  | { kind: 'unverified'; text: string };

export const requirementSchema: Schema<Requirement> = lazy(() =>
  tagged('kind', [
    obj({ kind: lit('all'), items: arr(requirementSchema, { min: 1 }) }),
    obj({ kind: lit('any'), items: arr(requirementSchema, { min: 1 }) }),
    obj({ kind: lit('registered'), subjectId: id(), originGameIds: opt(arr(id('game'), { min: 1 })), viaServiceId: opt(id('service')) }),
    obj({ kind: lit('action'), actionId: id('action') }),
    obj({ kind: lit('unverified'), text: str({ min: 1 }) }),
  ]) as unknown as Schema<Requirement>,
);

export const registrationRuleSchema = obj({
  id: id('regrule'),
  kind: lit('dex', 'origin', 'move', 'ability', 'shiny-registration'),
  subjectId: id(),
  /** Requisito combinado (ex.: Neuroforce). Ausente = o próprio sujeito registrado. */
  requirement: opt(requirementSchema),
  requiresPossession: claimed(bool()),
  requiresBank: claimed(BANK_DEPENDENCY),
  /** Registros indiretos: ex.: Shadow Tag ao depositar Gengar (Mega Evolução). */
  indirectVia: arr(obj({
    kind: lit('mega-evolution', 'form-change', 'transformation', 'other'),
    viaSubjectId: id(),
    description: str({ min: 1 }),
  })),
  evidence: evidenceSchema,
});
export type RegistrationRule = Infer<typeof registrationRuleSchema>;

export const actionSchema = obj({
  id: id('action'),
  label: str({ min: 1 }),
  deadline: opt(isoInstant),
  evidence: evidenceSchema,
});
export type PersonalActionDef = Infer<typeof actionSchema>;

export const challengeSchema = obj({
  id: id('challenge'),
  /** Rótulo de trabalho do projeto; só `officialName` (quando conhecido) é nome oficial. */
  workingLabel: str({ min: 1 }),
  officialName: claimed(str()),
  requirement: requirementSchema,
  status: claimed(lit('active', 'hidden', 'discontinued')),
  bankAffected: claimed(BANK_DEPENDENCY),
  evidence: evidenceSchema,
});
export type Challenge = Infer<typeof challengeSchema>;

export const GOAL_KINDS = lit('specimen', 'registration', 'achievement', 'personal-action');
export type GoalKind = Infer<typeof GOAL_KINDS>;

export const specialSchema = obj({
  id: id('special'),
  goalKind: GOAL_KINDS,
  category: lit('restricted-species', 'ability-form', 'event-specimen', 'shiny-specimen', 'shiny-registration'),
  subjectIds: arr(id(), { min: 1 }),
  requiresShiny: opt(bool()),
  pathIds: arr(id('path')),
  registrationRuleIds: arr(id('regrule')),
  availability: availabilitySchema,
  window: opt(obj({ opensAt: opt(isoInstant), closesAt: opt(isoInstant) })),
  evidence: evidenceSchema,
  note: opt(str()),
});
export type SpecialEntry = Infer<typeof specialSchema>;

// ---------------------------------------------------------------- Catálogo

export const catalogSchema = obj({
  manifest: obj({
    schemaVersion: num({ int: true, min: 1 }),
    catalogVersion: str({ min: 1 }),
    note: opt(str()),
  }),
  sources: arr(sourceSchema),
  games: arr(gameSchema),
  services: arr(serviceSchema),
  species: arr(speciesSchema),
  forms: arr(formSchema),
  abilities: arr(abilitySchema),
  moves: arr(moveSchema),
  methods: arr(methodSchema),
  transferRules: arr(transferRuleSchema),
  ruleTemplates: arr(ruleTemplateSchema),
  paths: arr(pathSchema),
  registrationRules: arr(registrationRuleSchema),
  challenges: arr(challengeSchema),
  actions: arr(actionSchema),
  specials: arr(specialSchema),
});
export type Catalog = Infer<typeof catalogSchema>;
