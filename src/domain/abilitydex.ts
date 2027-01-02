import type { EvidenceGrade } from '../catalog/schema';
import type { AbCatalog, AbItem, AbMethod, AbRoute, AbSpecial } from '../catalog/ab';
import type { FormsIndex } from './boxes';
import { normalizeText } from './challenges';
import type { FillStatus } from './fill';
import { isMissingStatus } from './fill';
import { hasBit, type Availability } from './movedex';

/**
 * Ability Dex — domínio puro (Tarefa 010). Separa, SEMPRE:
 *  existência da habilidade (linha em abilities.json) ≠ associação a uma espécie/forma (abilitymap.json) ≠ comum/oculta
 *  ≠ exclusividade de evento/variante ≠ habilidade temporária de batalha ≠ possibilidade efetiva de registro (elegibilidade)
 *  ≠ rota de obtenção/alteração ≠ registro confirmado pelo usuário (RegistryStore).
 * Registrar uma habilidade NÃO é possuir todos os Pokémon que podem apresentá-la. A identidade é o identificador PokéAPI
 * (ex.: `as-one-glastrier` e `as-one-spectrier` são habilidades distintas, embora ambas se chamem "As One").
 */

export interface AbilityRow { id: number; identifier: string; name: string; generationId: number; mainSeries: boolean }
export const abilityRowOf = (r: [number, string, string | null, number, number]): AbilityRow =>
  ({ id: r[0], identifier: r[1], name: r[2] ?? r[1], generationId: r[3], mainSeries: r[4] === 1 });
/** Chave estável do registro (igual ao identificador; colapsa separadores repetidos como em `moveSlug`). */
export const abilitySlug = (identifier: string) => identifier.replace(/-{2,}/g, '-');

export interface AbilityMapData { holders: Record<string, [pokemonId: number, hidden: 0 | 1, untilGeneration: number][]>; presence: Record<string, number> }
export type PokemonTuple = [pokemonId: number, speciesId: number, identifier: string];

// ---------------------------------------------------------------- jogos
/** Grupos de versões de Switch com mecânica ATIVA de habilidades e Ability Capsule/Patch documentados (Sword/Shield, BDSP, Scarlet/Violet). */
export const ABILITY_SWITCH_VGS: readonly number[] = [20, 21, 22, 23, 25, 26, 27];
/** Let's Go (19), Legends: Arceus (24) e Legends: Z-A (30, 31) NÃO têm habilidade ativa verificada: nunca presumidas como rota direta. */
export const ABILITY_INACTIVE_VGS: readonly number[] = [19, 24, 30, 31];
/** Jogos de 3DS com habilidades (X/Y a Ultra Sun/Ultra Moon) e anteriores com habilidades (Gen III–V) — chegam ao HOME só pelo Bank. */
export const ABILITY_LEGACY_VGS: readonly number[] = [5, 6, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18];
const isSwitchAbilityVg = (vg: number) => ABILITY_SWITCH_VGS.includes(vg);

/** Espécies que se fundem em formas com habilidade própria (informação de jogo, não da PokéAPI): só rotula; não cria rota. */
export const FUSION_SPECIES: ReadonlySet<string> = new Set(['kyurem', 'necrozma', 'calyrex']);

// ---------------------------------------------------------------- classificação
export type FormClass = 'base' | 'mega' | 'battle-only' | 'other';
export interface Holder {
  pokemonId: number; speciesId: number; identifier: string; speciesIdentifier: string; hidden: boolean;
  /** 0 = habilidade atual da variedade; N = valia só até a geração N (inclusive). */
  untilGeneration: number;
  formClass: FormClass;
  /** Armazenável no HOME/jogos (não Mega nem forma só de batalha). NÃO implica registrável. */
  storable: boolean;
  /** Máscara de jogos de Switch com aprendizado nos dados (proxy de presença; não prova obtenibilidade). */
  presence: number;
}

export type AbilityCategory = 'normal' | 'hidden-only' | 'special' | 'temporary' | 'none';
export const CATEGORY_LABEL: Record<AbilityCategory, string> = {
  normal: 'Habilidade comum', 'hidden-only': 'Somente Hidden Ability', special: 'Evento, variante ou forma fundida', temporary: 'Temporária de batalha / Mega', none: 'Sem Pokémon armazenável nos dados',
};
export type Eligibility = 'eligible' | 'unverified' | 'not-registrable';
export const ELIGIBILITY_LABEL: Record<Eligibility, string> = {
  eligible: 'Elegível (hipótese do projeto)', unverified: 'Não verificado (fora do denominador)', 'not-registrable': 'Não registrável',
};
export type AbilityBankClass = 'bank-documented' | 'bank-inferred' | 'switch' | 'historical' | 'unknown';
export const ABILITY_BANK_LABEL: Record<AbilityBankClass, string> = {
  'bank-documented': 'Exige o Bank (documentado)', 'bank-inferred': 'Provavelmente exige o Bank (hipótese)', switch: 'Rota em jogo de Switch (hipótese a partir dos dados)',
  historical: 'Só em gerações anteriores (habilidade substituída)', unknown: 'Disponibilidade desconhecida',
};
/** Recorte "Só Bank": nenhuma rota em jogo de Switch nos dados. */
export const abilityNeedsBank = (v: Pick<AbilityView, 'bank'>) => v.bank === 'bank-documented' || v.bank === 'bank-inferred' || v.bank === 'historical';
export const availabilityOfAbility = (c: AbilityBankClass): Availability =>
  c === 'switch' ? 'switch' : c === 'bank-documented' || c === 'bank-inferred' ? 'bank-only' : c === 'historical' ? 'historical' : 'unknown';
/** Quanto menor, mais urgente (o Bank encerra em 2027-02-26). */
export const ABILITY_URGENCY: Record<AbilityBankClass, number> = { 'bank-documented': 0, 'bank-inferred': 1, historical: 2, unknown: 3, switch: 4 };

export type RouteMethod =
  | 'capture' | 'breeding' | 'capsule' | 'patch' | 'patch-return' | 'max-raid' | 'tera-raid' | 'capture-legacy' | 'hidden-legacy' | 'event' | 'fused-form' | 'transfer-assigned';
export const ROUTE_METHOD_LABEL: Record<RouteMethod, string> = {
  capture: 'Captura/evolução em jogo de Switch', breeding: 'Reprodução', capsule: 'Ability Capsule', patch: 'Ability Patch (para Hidden Ability)', 'patch-return': 'Ability Patch (volta à habilidade comum, Scarlet/Violet)',
  'max-raid': 'Max Raid Battles', 'tera-raid': 'Tera Raid Battles', 'capture-legacy': 'Captura em jogo anterior/3DS (via Bank)', 'hidden-legacy': 'Hidden Ability em jogo anterior/3DS (via Bank)',
  event: 'Evento ou presente', 'fused-form': 'Forma fundida', 'transfer-assigned': 'Habilidade atribuída na transferência',
};
export type RouteBank = 'none' | 'bank-required' | 'unknown';

/** Rota de obtenção ou ALTERAÇÃO da habilidade para um Pokémon (variedade) específico, ou geral (`holder` ausente). */
export interface AbilityRoute {
  id: string; method: RouteMethod; label: string; games: number[]; bank: RouteBank; grade: EvidenceGrade; note: string;
  holder?: Holder;
  /** Rota que ALTERA a habilidade de um exemplar já possuído (Capsule/Patch), em vez de obter um novo. */
  changesOwned?: boolean;
}

export interface AbilityView {
  key: string; row: AbilityRow; name: string;
  holders: Holder[];
  currentStorable: Holder[];
  category: AbilityCategory;
  hasNormal: boolean; hasHidden: boolean; pastOnly: boolean;
  /** Só em formas alternativas (nenhuma variedade-base a possui). */
  onlyAlternateForms: boolean; fusion: boolean;
  special: AbSpecial | undefined;
  eligibility: Eligibility;
  bank: AbilityBankClass; grade: EvidenceGrade;
  routes: AbilityRoute[];
  /** Métodos/jogos das rotas: filtros sem recalcular. */
  methods: RouteMethod[]; games: number[];
}

export interface AbilityInputs {
  rows: readonly AbilityRow[];
  map: AbilityMapData;
  pokemon: readonly PokemonTuple[];
  forms: FormsIndex;
  /** identificador da espécie → `n` (rota sem Bank) | `r` (só com Bank) | `u` (indeterminada), do motor de transferência. */
  speciesBank: Readonly<Record<string, string>>;
  speciesName: ReadonlyMap<number, { identifier: string; name: string }>;
  /** grupo de versões → geração. */
  vgGeneration: ReadonlyMap<number, number>;
  cat: AbCatalog;
}

const presenceHas = (h: Holder, vg: number) => hasBit(h.presence, vg - 1);
const itemOf = (cat: AbCatalog, id: AbItem['id']) => cat.items.find((i) => i.id === id)!;
const methodOf = (cat: AbCatalog, id: string): AbMethod | undefined => cat.methods.find((m) => m.id === id);

/** Jogos de Switch em que a variedade tem presença nos dados E a habilidade ainda valia (habilidades substituídas em gerações novas não contam). */
function switchGames(h: Holder, vgGen: ReadonlyMap<number, number>, only: readonly number[] = ABILITY_SWITCH_VGS): number[] {
  return only.filter((vg) => presenceHas(h, vg) && (h.untilGeneration === 0 || (vgGen.get(vg) ?? 99) <= h.untilGeneration));
}

export function buildAbilityViews(inp: AbilityInputs): AbilityView[] {
  const pk = new Map(inp.pokemon.map((p) => [p[0], p]));
  const formClassOf = new Map<number, FormClass>();
  for (const sp of Object.values(inp.forms.species)) for (const [, pid, kind] of sp.f) formClassOf.set(pid, kind === 'm' ? 'mega' : kind === 'b' ? 'battle-only' : 'other');
  const holderOf = (r: [number, 0 | 1, number]): Holder | null => {
    const p = pk.get(r[0]);
    if (!p) return null;
    const fc = formClassOf.get(r[0]) ?? 'base';
    return {
      pokemonId: r[0], speciesId: p[1], identifier: p[2], speciesIdentifier: inp.speciesName.get(p[1])?.identifier ?? p[2], hidden: r[1] === 1, untilGeneration: r[2],
      formClass: fc, storable: fc === 'base' || fc === 'other', presence: inp.map.presence[r[0]] ?? 0,
    };
  };
  // por variedade: habilidades ATUAIS (para Capsule: ≥ 2 comuns; para Patch SV: tem Hidden Ability)
  const current = new Map<number, { normal: Set<number>; hidden: Set<number> }>();
  for (const [aid, list] of Object.entries(inp.map.holders)) {
    for (const [pid, hidden, until] of list) {
      if (until !== 0) continue;
      const c = current.get(pid) ?? { normal: new Set(), hidden: new Set() };
      (hidden ? c.hidden : c.normal).add(Number(aid));
      current.set(pid, c);
    }
  }
  const dupNames = new Map<string, number>();
  for (const r of inp.rows) dupNames.set(r.name, (dupNames.get(r.name) ?? 0) + 1);
  const specials = new Map(inp.cat.specials.map((s) => [s.ability, s]));

  return inp.rows.map((row) => {
    const holders = (inp.map.holders[row.id] ?? []).map(holderOf).filter((h): h is Holder => h !== null);
    const special = specials.get(row.identifier);
    const cur = holders.filter((h) => h.untilGeneration === 0);
    const curStorable = cur.filter((h) => h.storable);
    const storable = holders.filter((h) => h.storable);
    const pastOnly = cur.length === 0 && holders.length > 0;
    const basis = curStorable.length ? curStorable : storable;
    const hasNormal = basis.some((h) => !h.hidden), hasHidden = basis.some((h) => h.hidden);
    const onlyAlternateForms = storable.length > 0 && storable.every((h) => h.formClass === 'other');
    const fusion = storable.some((h) => FUSION_SPECIES.has(h.speciesIdentifier));
    const specialKind = special && special.kind !== 'variant' ? special.kind : null;

    const category: AbilityCategory = !row.mainSeries || !storable.length ? (holders.length && row.mainSeries ? 'temporary' : 'none')
      : specialKind || (onlyAlternateForms && fusion) ? 'special' : hasNormal ? 'normal' : 'hidden-only';
    const eligibility: Eligibility = !row.mainSeries ? 'not-registrable' : storable.length ? 'eligible' : 'unverified';
    const routes = eligibility === 'eligible' ? routesOf({ row, special, holders: storable, cat: inp.cat, current, vgGen: inp.vgGeneration, speciesBank: inp.speciesBank }) : [];
    const { bank, grade } = classifyBank(eligibility, routes, special, pastOnly);
    const dup = (dupNames.get(row.name) ?? 0) > 1;
    const tail = row.identifier.startsWith(normalizeText(row.name).replace(/\s+/g, '-') + '-') ? row.identifier.slice(normalizeText(row.name).replace(/\s+/g, '-').length + 1) : row.identifier;
    return {
      key: abilitySlug(row.identifier), row, name: dup ? `${row.name} (${tail.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')})` : row.name,
      holders, currentStorable: curStorable, category, hasNormal, hasHidden, pastOnly, onlyAlternateForms, fusion, special, eligibility, bank, grade, routes,
      methods: [...new Set(routes.map((r) => r.method))], games: [...new Set(routes.flatMap((r) => r.games))].sort((a, b) => a - b),
    };
  });
}

interface RouteCtx { row: AbilityRow; special: AbSpecial | undefined; holders: readonly Holder[]; cat: AbCatalog; current: ReadonlyMap<number, { normal: Set<number>; hidden: Set<number> }>; vgGen: ReadonlyMap<number, number>; speciesBank: Readonly<Record<string, string>> }

const fromSpecial = (r: AbRoute): AbilityRoute => ({
  id: `special:${r.id}`, method: 'event', label: r.label, games: [...r.games], bank: r.bank === 'bank-required' || r.bank === '3ds-bank' ? 'bank-required' : r.bank === 'none' ? 'none' : 'unknown',
  grade: r.evidence.grade, note: r.text,
});

/**
 * Rotas de obtenção/alteração. Regras (cada uma declara sua evidência):
 *  - sem rota genérica para habilidade de evento/forma fundida: só as rotas do catálogo (Battle Bond tem rota própria; nunca Capsule/Patch);
 *  - Capsule só entre DUAS habilidades comuns da mesma variedade, nunca concede Hidden Ability;
 *  - Patch → Hidden Ability só em Sword/Shield, BDSP e Scarlet/Violet, para variedades presentes no jogo; volta à comum só em Scarlet/Violet;
 *  - jogos sem habilidade ativa (Let's Go, Legends) e sem presença nos dados nunca geram rota direta;
 *  - habilidade substituída (`untilGeneration`) só gera rota em jogos de geração ≤ a indicada.
 */
export function routesOf(c: RouteCtx): AbilityRoute[] {
  const out: AbilityRoute[] = [];
  const forbids = new Set(c.special?.forbids ?? []);
  const exclusive = c.special && c.special.kind !== 'variant';
  for (const r of c.special?.routes ?? []) out.push(fromSpecial(r));
  const patch = itemOf(c.cat, 'ability-patch'), capsule = itemOf(c.cat, 'ability-capsule');
  for (const h of c.holders) {
    const cur = c.current.get(h.pokemonId);
    if (exclusive) {
      if (c.special?.kind === 'fused-form' || c.special?.kind === 'form-bound') {
        const games = switchGames(h, c.vgGen, [...ABILITY_SWITCH_VGS]);
        out.push({ id: `fused:${h.pokemonId}`, method: 'fused-form', label: `${ROUTE_METHOD_LABEL['fused-form']}`, games, bank: games.length ? 'none' : (c.speciesBank[h.speciesIdentifier] === 'r' ? 'bank-required' : 'unknown'), grade: 'inferred', holder: h,
          note: 'Habilidade ligada a uma forma específica: obtenção da forma não documentada nas fontes designadas; presença nos dados da PokéAPI não prova obtenibilidade.' });
      }
      continue;
    }
    const sw = switchGames(h, c.vgGen);
    const swNames = sw.length > 0;
    if (!h.hidden) {
      if (swNames) out.push({ id: `capture:${h.pokemonId}`, method: 'capture', label: ROUTE_METHOD_LABEL.capture, games: sw, bank: 'none', grade: 'inferred', holder: h, note: 'Habilidade comum sorteada entre as da variedade; não se presume distribuição uniforme.' });
      else if (h.untilGeneration === 0 || h.untilGeneration >= 3) out.push({ id: `legacy:${h.pokemonId}`, method: 'capture-legacy', label: ROUTE_METHOD_LABEL['capture-legacy'], games: ABILITY_LEGACY_VGS.filter((vg) => h.untilGeneration === 0 || (c.vgGen.get(vg) ?? 99) <= h.untilGeneration), bank: 'bank-required', grade: 'inferred', holder: h, note: 'Sem presença em jogo de Switch com habilidade ativa nos dados: depende de exemplar de jogo anterior, transferido pelo Bank.' });
      if ((cur?.normal.size ?? 0) >= 2 && !forbids.has('ability-capsule')) {
        const g = capsule.games.filter((vg) => isSwitchAbilityVg(vg) ? sw.includes(vg) : true);
        const swC = g.filter(isSwitchAbilityVg);
        out.push({ id: `capsule:${h.pokemonId}`, method: 'capsule', label: ROUTE_METHOD_LABEL.capsule, games: g, bank: swC.length ? 'none' : 'bank-required', grade: capsule.evidence.grade, holder: h, changesOwned: true,
          note: 'Troca entre as DUAS habilidades comuns desta variedade; não concede nem remove Hidden Ability.' });
      }
      if ((cur?.hidden.size ?? 0) >= 1 && !forbids.has('ability-patch')) {
        const g = (patch.returnToNormalGames ?? []).filter((vg) => sw.includes(vg));
        if (g.length) out.push({ id: `return:${h.pokemonId}`, method: 'patch-return', label: ROUTE_METHOD_LABEL['patch-return'], games: g, bank: 'none', grade: patch.evidence.grade, holder: h, changesOwned: true,
          note: 'Só em Scarlet/Violet: exemplar com Hidden Ability volta a uma habilidade comum (qual delas não é afirmado).' });
      }
    } else {
      if (!forbids.has('ability-patch')) {
        const g = patch.games.filter((vg) => sw.includes(vg));
        if (g.length) out.push({ id: `patch:${h.pokemonId}`, method: 'patch', label: ROUTE_METHOD_LABEL.patch, games: g, bank: 'none', grade: patch.evidence.grade, holder: h, changesOwned: true,
          note: 'Troca a habilidade comum pela Hidden Ability da variedade; não funciona para habilidades exclusivas de evento/variante.' });
      }
      const raid = [20, 21, 22].filter((vg) => sw.includes(vg));
      if (raid.length) out.push({ id: `raid:${h.pokemonId}`, method: 'max-raid', label: ROUTE_METHOD_LABEL['max-raid'], games: raid, bank: 'none', grade: methodOf(c.cat, 'max-raid')?.evidence.grade ?? 'unverified', holder: h,
        note: 'Só algumas espécies têm Hidden Ability em Max Raid Battles; lista por espécie não transcrita.' });
      if (!swNames && (h.untilGeneration === 0 || h.untilGeneration >= 5)) out.push({ id: `hlegacy:${h.pokemonId}`, method: 'hidden-legacy', label: ROUTE_METHOD_LABEL['hidden-legacy'], games: ABILITY_LEGACY_VGS.filter((vg) => vg >= 11), bank: 'bank-required', grade: 'inferred', holder: h,
        note: 'Hidden Ability de jogo anterior/3DS (Dream World, Dream Radar, Friend Safari, DexNav, SOS Battles): chega ao HOME só pelo Bank.' });
    }
  }
  return out;
}

function classifyBank(el: Eligibility, routes: readonly AbilityRoute[], special: AbSpecial | undefined, pastOnly: boolean): { bank: AbilityBankClass; grade: EvidenceGrade } {
  if (el !== 'eligible') return { bank: 'unknown', grade: 'unverified' };
  const direct = routes.filter((r) => r.bank === 'none' && r.method !== 'event');
  if (special && special.kind === 'event-exclusive') {
    const noBank = special.routes.some((r) => r.bank === 'none' && r.evidence.grade !== 'unverified' && r.id !== 'trade');
    return noBank ? { bank: 'switch', grade: special.evidence.grade } : { bank: 'bank-documented', grade: special.evidence.grade };
  }
  // a presença em jogos de Switch vem de um proxy (aprendizado nos dados): a classe é sempre hipótese, mesmo com regra de item documentada
  if (direct.length) return { bank: 'switch', grade: 'inferred' };
  if (pastOnly) return { bank: 'historical', grade: 'inferred' };
  if (routes.some((r) => r.bank === 'bank-required')) return { bank: 'bank-inferred', grade: 'inferred' };
  return { bank: 'unknown', grade: 'unverified' };
}

// ---------------------------------------------------------------- tabela documentada do Altissimo
export function hiddenBankRowsFor(cat: AbCatalog, speciesIdentifiers: ReadonlySet<string>) {
  return cat.hiddenBank.rows.filter((r) => speciesIdentifiers.has(r.species));
}

// ---------------------------------------------------------------- filtros e ordenação
export type AbilitySort = 'urgency' | 'number' | 'name';
export interface AbilityFilters {
  query: string; generation: number | null; vg: number | null; method: RouteMethod | null; category: AbilityCategory | null;
  availability: Availability | null; grade: EvidenceGrade | null; bank: AbilityBankClass | null; eligibility: Eligibility | null; status: FillStatus | null;
  onlyMissing: boolean; onlyBank: boolean; ownedChange: boolean; sort: AbilitySort;
}
export const NO_ABILITY_FILTERS: AbilityFilters = {
  query: '', generation: null, vg: null, method: null, category: null, availability: null, grade: null, bank: null, eligibility: null, status: null, onlyMissing: false, onlyBank: false, ownedChange: false, sort: 'urgency',
};
export interface AbilityFilterEnv { statusOf: (key: string) => FillStatus; ownedSpecies: ReadonlySet<string> }

/** Habilidade com exemplar já possuído e rota de ALTERAÇÃO (Capsule/Patch). Não presume a habilidade atual do exemplar. */
export const ownedChangeRoutes = (v: AbilityView, owned: ReadonlySet<string>) => v.routes.filter((r) => r.changesOwned && r.holder && owned.has(r.holder.speciesIdentifier));

export function filterAbilities(list: readonly AbilityView[], f: AbilityFilters, env: AbilityFilterEnv): AbilityView[] {
  const q = normalizeText(f.query);
  const out = list.filter((v) => {
    if (f.generation !== null && v.row.generationId !== f.generation) return false;
    if (f.vg !== null && !v.games.includes(f.vg)) return false;
    if (f.method && !v.methods.includes(f.method)) return false;
    if (f.category && v.category !== f.category) return false;
    if (f.availability && availabilityOfAbility(v.bank) !== f.availability) return false;
    if (f.bank && v.bank !== f.bank) return false;
    if (f.eligibility && v.eligibility !== f.eligibility) return false;
    if (f.grade && v.grade !== f.grade) return false;
    const st = env.statusOf(v.key);
    if (f.status && st !== f.status) return false;
    if (f.onlyMissing && !isMissingStatus(st)) return false;
    if (f.onlyBank && !abilityNeedsBank(v)) return false;
    if (f.ownedChange && !ownedChangeRoutes(v, env.ownedSpecies).length) return false;
    if (q) {
      const byAbility = normalizeText(`${v.row.name} ${v.row.identifier}`).includes(q);
      const byHolder = !byAbility && v.holders.some((h) => normalizeText(`${h.speciesIdentifier} ${h.identifier}`).includes(q));
      if (!byAbility && !byHolder) return false;
    }
    return true;
  });
  const cmp: Record<AbilitySort, (a: AbilityView, b: AbilityView) => number> = {
    urgency: (a, b) => ABILITY_URGENCY[a.bank] - ABILITY_URGENCY[b.bank] || a.row.id - b.row.id,
    number: (a, b) => a.row.id - b.row.id,
    name: (a, b) => a.name.localeCompare(b.name, 'en'),
  };
  return out.sort(cmp[f.sort]);
}
