/** Camada IMPORTADA (PokéAPI CSV). Não carrega legalidade de transferência nem registrabilidade no HOME. */
export type Tables = Record<string, import('./csv').Row[]>;

export type FormKind = 'default' | 'mega' | 'battle-only' | 'other';

export interface FormInfo {
  id: number;
  identifier: string;
  /** Sufixo de forma da PokéAPI (ex.: `mega-x`, `battle-bond`); vazio = forma base. */
  formIdentifier: string;
  name: string | null;
  kind: FormKind;
  /** Armazenável no HOME/jogos = não é transformação de batalha nem Mega Evolução. NÃO implica registrável no HOME. */
  storable: boolean;
  introducedInVersionGroupId: number | null;
}

export interface VarietyInfo {
  /** `pokemon.id` da PokéAPI (variedade: formas regionais, Mega, etc.). */
  id: number;
  identifier: string;
  isDefault: boolean;
  forms: FormInfo[];
  abilities: [abilityId: number, hidden: 0 | 1, slot: number][];
  /** Habilidades que valiam até a geração indicada (inclusive). */
  pastAbilities: [untilGenerationId: number, abilityId: number, hidden: 0 | 1, slot: number][];
}

export type EvolutionCond = Record<string, number | string | boolean>;
export interface EvolutionEdge { to: number; trigger: string; condition: EvolutionCond; versionGroupId?: number }

export interface SpeciesDetail {
  id: number;
  evolvesFrom: number | null;
  evolvesTo: EvolutionEdge[];
  varieties: VarietyInfo[];
}

/** [pokemonId, versionId, locationAreaId, methodId, minLevel, maxLevel, chancePct|null, conditionValueIds[]] */
export type EncounterRow = [number, number, number, number, number, number, number | null, number[]];

/** versionGroupId → methodId → movimentos (level-up: [moveId, level]; demais: moveId). */
export type VgLearn = Record<string, Record<string, (number | [moveId: number, level: number])[]>>;
export type LearnSet = Record<string, VgLearn>;

export interface Core {
  generations: { id: number; identifier: string; regionId: number | null }[];
  regions: { id: number; identifier: string; name: string | null }[];
  versionGroups: { id: number; identifier: string; generationId: number; order: number; regionIds: number[] }[];
  versions: { id: number; identifier: string; name: string | null; versionGroupId: number }[];
  encounterMethods: { id: number; identifier: string; order: number }[];
  encounterConditions: { id: number; identifier: string }[];
  encounterConditionValues: { id: number; conditionId: number; identifier: string; isDefault: boolean }[];
  learnMethods: { id: number; identifier: string }[];
  evolutionTriggers: { id: number; identifier: string }[];
}

export const INDEX_COLUMNS = ['id', 'identifier', 'name', 'generationId', 'evolvesFromId', 'varieties', 'flags'] as const;
/** flags: 1 = baby, 2 = legendary, 4 = mythical */
export type IndexRow = [number, string, string, number, number, number, number];

export interface Normalized {
  core: Core;
  index: IndexRow[];
  species: Map<number, SpeciesDetail>;
  /** Por geração do jogo (version → version group → generation). Chave: species id. */
  encounters: Map<number, Map<number, EncounterRow[]>>;
  learnsets: Map<number, Map<number, VgLearn>>;
  /** [id, identifier, nome, geração, typeId, damageClassId, máscara de grupos de versões com aprendizes, máscara de métodos de aprendizado] */
  moves: [id: number, identifier: string, name: string | null, generationId: number, typeId: number, classId: number, vgMask: number, methodMask: number][];
  abilities: [id: number, identifier: string, name: string | null, generationId: number, mainSeries: 0 | 1][];
  locations: {
    locations: [id: number, identifier: string, name: string | null, regionId: number | null][];
    areas: [id: number, locationId: number, identifier: string][];
  };
  /** Espécies com diferenças visuais entre sexos segundo a PokéAPI (pokemon_species.has_gender_differences). */
  genderDifferences: number[];
  /** pokemon.id → species id (para localizar variedades). */
  pokemonSpecies: Map<number, number>;
  /** species id → máscara (bit = grupo de versões − 1) dos jogos cuja Pokédex regional (não Nacional) inclui a espécie. */
  dexPresence: Map<number, number>;
}
