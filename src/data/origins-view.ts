import { conditionText } from '../domain/condition-text';
import { fold } from '../domain/text';
import type { CandidateTuple, Locations, SpeciesEntry } from './catalog';
import type { Core, EncounterRow } from '../importer/types';
import type { GoalState } from '../progress/schema';

/** Candidato de obtenção decodificado (colunas do shard `origins/*.json`; ver `Candidate` em domain/origin-candidates). */
export interface Cand {
  rank: number;
  origin: string;
  start: string;
  acquisition: 'encounter' | 'evolution' | 'complementary' | string;
  viaSpecies: string | null;
  routeStatus: 'rule-backed' | 'rule-unverified' | 'gap' | 'blocked' | string;
  hops: string[];
  verdict: string;
  pendingFacts: string[];
  grade: string;
  availability: string;
  bank: string;
  provenance: string;
  methods: string[];
  notes: string[];
  pathId: string | null;
}

export const decodeCandidates = (rows: readonly CandidateTuple[]): Cand[] =>
  rows.map(([rank, origin, start, acquisition, viaSpecies, routeStatus, hops, verdict, pendingFacts, grade, availability, bank, provenance, methods, notes, pathId]) => ({
    rank, origin, start, acquisition, viaSpecies, routeStatus, hops, verdict, pendingFacts, grade, availability, bank, provenance, methods, notes, pathId,
  })).sort((a, b) => a.rank - b.rank);

export interface OriginOption {
  origin: string;
  /** Melhor candidato (menor `rank`) para a origem. */
  best: Cand;
  /** Todos os candidatos da origem, em ordem de `rank` (alternativas de início/rota). */
  all: Cand[];
}

/** Origens distintas em ordem do melhor candidato. A primeira é a *preferencial* segundo o motor (D-018), não uma conclusão. */
export function groupOrigins(cands: readonly Cand[]): OriginOption[] {
  const byOrigin = new Map<string, Cand[]>();
  for (const c of cands) byOrigin.set(c.origin, [...(byOrigin.get(c.origin) ?? []), c]);
  return [...byOrigin].map(([origin, all]) => ({ origin, best: all[0]!, all }));
}

// ---------------------------------------------------------------- nomes

export const prettify = (id: string) => id.split('-').map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(' ');

/** `game:red-vc` → `red`; `version:ultra-sun` → `ultra-sun`; demais → null. */
export function originVersionIdentifier(origin: string): string | null {
  const [kind, slug] = origin.split(':', 2);
  if (!slug || (kind !== 'game' && kind !== 'version')) return null;
  return slug.replace(/-vc$/, '');
}

export function originLabel(origin: string, versionNames: ReadonlyMap<string, string>): string {
  if (origin === 'unknown') return 'Origem desconhecida';
  const ident = originVersionIdentifier(origin);
  if (!ident) return prettify(origin);
  const base = versionNames.get(ident) ?? prettify(ident);
  return origin.endsWith('-vc') ? `${base} (VC)` : base;
}

export const originKindLabel = (origin: string, gameEdition?: string) =>
  origin.endsWith('-vc') || gameEdition === 'virtual-console' ? 'Virtual Console' : origin.startsWith('version:') ? 'Versão importada (sem jogo no catálogo complementar)' : 'Jogo do catálogo complementar';

export const versionNameMap = (core: Core) => new Map(core.versions.map((v) => [v.identifier, v.name ?? prettify(v.identifier)]));

export const ACQUISITION_LABEL: Record<string, string> = {
  encounter: 'Encontro (dados importados)',
  evolution: 'Evolução (herda a origem da pré-evolução; inferido)',
  complementary: 'Caminho complementar',
  breeding: 'Reprodução (ovo; inferido de grupos de ovos importados)',
};
export const ROUTE_LABEL: Record<string, string> = {
  'rule-backed': 'Rota amparada por regras com evidência utilizável',
  'rule-unverified': 'Rota com regra não verificada',
  gap: 'Sem regra conhecida (lacuna; não implica impossibilidade)',
  blocked: 'Restrição documentada impede a rota',
};
export const VERDICT_LABEL: Record<string, string> = { allowed: 'Permitido', denied: 'Negado', unverified: 'Não verificado' };
export const BANK_LABEL: Record<string, string> = { none: 'Não depende do Bank', required: 'Depende do Bank', optional: 'Bank opcional', unknown: 'Dependência do Bank desconhecida' };
export const AVAILABILITY_LABEL: Record<string, string> = {
  executable: 'Executável', conditional: 'Condicional', 'event-ended': 'Evento encerrado',
  'announced-alternative': 'Alternativa anunciada', impossible: 'Impossível (documentado)', unknown: 'Disponibilidade desconhecida',
};
export const FACT_LABEL: Record<string, string> = {
  isEgg: 'Se o exemplar é um ovo', holdsMail: 'Se segura Mail', knowsGenIIMove: 'Se conhece golpe exclusivo da Gen II',
  partyHasGenIIOnly: 'Se a equipe tem só Pokémon da Gen II', holdsItem: 'Se segura item',
  mewLegitDistribution: 'Se Mew veio de distribuição legítima', hasDemoSaveData: 'Se há dados de salvamento da demo',
};
export const NOTE_LABEL: Record<string, string> = {
  'encounter-assumed-same-as-cartridge': 'Encontros do Virtual Console assumidos iguais aos do cartucho (inferência).',
  'evolution-inherits-origin-inferred': 'Origem herdada da pré-evolução (deduzida pelas regras do projeto).',
  'breeding-via-ditto': 'Reprodução com Ditto: o ovo gera a espécie-raiz da linhagem do genitor não-Ditto; exige um membro da linhagem e Ditto obteníveis neste jogo.',
  'breeding-via-partner': 'Reprodução com par: fêmea da linhagem + macho do mesmo grupo de ovos, ambos obteníveis neste jogo.',
  'breeding-scenario-same-game-same-trainer': 'Cenário modelado: genitores obtidos, ovo produzido, recebido e chocado por você neste mesmo jogo, sem troca. Só então origem registrada (este jogo) e OT (o seu) coincidem em todos os eventos.',
  'breeding-other-scenarios-conditional': 'Condicional: ovo recebido de outro treinador, trocado, chocado por outra pessoa ou em outro jogo, e genitores vindos de outros jogos/HOME, não são modelados. Jogo de origem e OT resultantes dependem de cada geração e NÃO são presumidos (o OT não é, por padrão, o de quem recebeu o ovo).',
  'breeding-exceptions-partly-modeled': 'Exceções modeladas como condicionais (sem fonte estruturada verificada): Manaphy/Phione, Nidoran♂, Volbeat, bebês de incenso. Itens de herança e demais exceções por geração não são modelados.',
  'breeding-inheritance-not-origin': 'Herança (natureza com Everstone, habilidade oculta, golpes de ovo, IVs) não altera espécie, origem nem OT. Golpes de ovo isolados não provam que a reprodução existe neste jogo; a lista de jogos com creche é explícita.',
  'breeding-exception:phione': 'Phione: o ovo vem de um genitor Manaphy (com Ditto); regra por geração não verificada.',
  'breeding-exception:nidoran-m': 'Nidoran♂: pode nascer de ovo de mãe da linhagem de Nidoran♀; regra por geração não verificada.',
  'breeding-exception:volbeat': 'Volbeat: pode nascer de ovo de mãe Illumise; regra por geração não verificada.',
  'breeding-incense-absent-hatches-first-stage': 'Sem o incenso no genitor, o ovo nasce no primeiro estágio não-bebê (regra de incenso não verificada em fonte estruturada).',
  'breeding-regional-form-follows-mother': 'Forma regional: o ovo segue a forma da mãe; este candidato considera só genitores da forma-base (formas regionais não têm rota própria).',
};
export const breedingNoteLabel = (n: string): string | undefined => NOTE_LABEL[n] ?? (n.startsWith('breeding-requires-incense:') ? `Exige que um genitor segure ${n.slice(26)} (incenso; obtenção do item não verificada neste jogo).` : undefined);
export const STATE_LABEL: Record<GoalState, string> = {
  pending: 'Pendente', planned: 'Planejado', obtained: 'Obtido', transferred: 'Transferido ao HOME', registration_confirmed: 'Registrado no HOME',
};
export const GOAL_STATE_ORDER: GoalState[] = ['pending', 'planned', 'obtained', 'transferred', 'registration_confirmed'];
/** Estados em que há obtenção declarada pelo usuário. */
export const isObtainedState = (s: GoalState) => s === 'obtained' || s === 'transferred' || s === 'registration_confirmed';

// ---------------------------------------------------------------- busca e filtros

export const normalizeText = fold;

export interface Filters { query: string; generation: number | null; region: number | null; state: GoalState | null }

/** Região de introdução = região da geração de introdução (core.generations). */
export function filterSpecies(
  species: readonly SpeciesEntry[], f: Filters, regionOfGeneration: ReadonlyMap<number, number | null>,
  stateOf: (identifier: string) => GoalState,
): SpeciesEntry[] {
  const q = normalizeText(f.query).replace(/^#/, '');
  const numeric = /^\d+$/.test(q) ? String(Number(q)) : null;
  return species.filter((s) => {
    if (f.generation !== null && s.generationId !== f.generation) return false;
    if (f.region !== null && regionOfGeneration.get(s.generationId) !== f.region) return false;
    if (f.state !== null && stateOf(s.identifier) !== f.state) return false;
    if (!q) return true;
    if (numeric !== null) return String(s.id).startsWith(numeric);
    return normalizeText(s.name).includes(q) || s.identifier.includes(q);
  });
}

// ---------------------------------------------------------------- encontros

export interface EncounterLine {
  id: string;
  location: string;
  locationSlug?: string;
  mapRegion?: string;
  area: string;
  method: string;
  pokemonId: number;
  minLevel: number;
  maxLevel: number;
  /** % agregado (D-019); `null` = desconhecida (nunca 0). */
  chance: number | null;
  conditions: string[];
}

export function encounterLines(rows: readonly EncounterRow[], versionId: number, core: Core, loc: Locations): EncounterLine[] {
  const areas = new Map(loc.areas.map((a) => [a[0], a]));
  const locs = new Map(loc.locations.map((l) => [l[0], l]));
  const methods = new Map(core.encounterMethods.map((m) => [m.id, m]));
  const conds = new Map(core.encounterConditionValues.map((c) => [c.id, c.identifier]));
  const out: (EncounterLine & { order: number })[] = [];
  rows.forEach((r, i) => {
    if (r[1] !== versionId) return;
    const area = areas.get(r[2]);
    const location = area ? locs.get(area[1]) : undefined;
    const m = methods.get(r[3]);
    out.push({
      id: `${i}`,
      locationSlug: location?.[1],
      mapRegion: core.regions?.find(region => region.id === location?.[3])?.name ?? undefined,
      location: location ? (location[2] ?? prettify(location[1])) : `Área ${r[2]}`,
      area: area?.[2] ? prettify(area[2]) : '',
      method: m ? prettify(m.identifier) : `Método ${r[3]}`,
      pokemonId: r[0],
      minLevel: r[4],
      maxLevel: r[5],
      chance: r[6],
      conditions: r[7].map((c) => prettify(conds.get(c) ?? String(c))),
      order: m?.order ?? 999,
    });
  });
  return mergeSlotLevels(out)
    .sort((a, b) => a.location.localeCompare(b.location) || a.area.localeCompare(b.area) || a.order - b.order || a.minLevel - b.minLevel)
    .map(({ order: _o, ...l }) => l);
}

/**
 * Probabilidade de APARIÇÃO da espécie num mesmo grupo de encontro (versão + área + método + condições): os slots de níveis
 * diferentes são mutuamente exclusivos, então somam (Caterpie em Viridian Forest: Blue 15+20+10 = 45%). Nunca soma entre
 * jogos, métodos, locais, condições ou horários; soma > 100 ou parcela desconhecida ⇒ `null` (nunca inventada).
 * Não é chance de captura com uma Poké Ball.
 */
function mergeSlotLevels<T extends EncounterLine>(lines: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const l of lines) {
    const k = [l.locationSlug, l.location, l.area, l.method, l.pokemonId, [...l.conditions].sort().join('+')].join('|');
    groups.set(k, [...(groups.get(k) ?? []), l]);
  }
  return [...groups.values()].map((g) => {
    if (g.length === 1) return g[0]!;
    const known = g.every((l) => l.chance !== null);
    const sum = known ? g.reduce((n, l) => n + l.chance!, 0) : null;
    return { ...g[0]!, id: g.map((l) => l.id).join('+'), minLevel: Math.min(...g.map((l) => l.minLevel)), maxLevel: Math.max(...g.map((l) => l.maxLevel)), chance: sum !== null && sum <= 100 ? sum : null };
  });
}

/**
 * Ordem das linhas: local → área → método; dentro do MESMO grupo comparável (mesmo local, área e método), maior chance de aparição
 * primeiro (desconhecida por último); depois nível. Nunca compara percentuais entre locais, métodos ou jogos.
 */
export const compareEncounterLines = (a: EncounterLine, b: EncounterLine) =>
  a.location.localeCompare(b.location) || a.area.localeCompare(b.area) || a.method.localeCompare(b.method) || (b.chance ?? -1) - (a.chance ?? -1) || a.minLevel - b.minLevel;
export const levelText = (l: { minLevel: number; maxLevel: number }) => (l.minLevel === l.maxLevel ? `${l.minLevel}` : `${l.minLevel}–${l.maxLevel}`);
export const chanceText = (c: number | null) => (c === null ? 'Desconhecida' : `${c}%`);

/** Métodos da PokéAPI que NÃO são encontros selvagens: a "chance" de encontro não se aplica (presente, ovo, único). */
const NON_WILD = new Set(['Gift', 'Gift Egg', 'Only One', 'Npc Trade']);
export const isWildMethod = (method: string) => !NON_WILD.has(method);
/** Chance de encontro selvagem em %; para presentes/únicos mostra a natureza da obtenção, nunca um percentual. */
export const chanceCell = (l: { method: string; chance: number | null; conditions?: readonly string[] }) =>
  isWildMethod(l.method) ? `${chanceText(l.chance)}${l.chance !== null && l.conditions?.length ? ` (${l.conditions.map(conditionText).join(', ')})` : ''}` : 'Não se aplica (obtenção fixa)';
