import { plural } from './text';
import { fold } from './text';
import type { EvidenceGrade } from '../catalog/schema';
import { groupOf } from './origin-equivalence';
import { BANK_DEADLINE } from './special';

/**
 * Capture Planner — domínio PURO (Tarefa 013). Recebe objetivos já normalizados pelos adaptadores de cada módulo e:
 *  1. decide quais objetivos de uma MESMA espécie podem ser satisfeitos por um MESMO exemplar (compatibilidade de origem, OT, shiny,
 *     habilidade, nível e até 4 movimentos com opção de aprendizado em comum) e quais exigem exemplares distintos;
 *  2. ordena, agrupa e filtra as oportunidades.
 * Regras específicas de um módulo (p.ex. OT próprio da Origin Living Dex) vivem só no objetivo desse módulo (`need.ot`), nunca nos demais.
 * Nada aqui grava progresso: recomendações nunca alteram os módulos.
 */

export type PlannerModule = 'origin-living-dex' | 'home-challenges' | 'move-dex' | 'ability-dex' | 'special-pokemon';
export const PLANNER_MODULES: readonly PlannerModule[] = ['origin-living-dex', 'home-challenges', 'move-dex', 'ability-dex', 'special-pokemon'];
export const MODULE_LABEL: Record<PlannerModule, string> = {
  'origin-living-dex': 'Origin Living Dex', 'home-challenges': 'HOME Challenges', 'move-dex': 'Move Dex', 'ability-dex': 'Ability Dex', 'special-pokemon': 'Special Pokémon',
};
export const MODULE_PATH: Record<PlannerModule, string> = {
  'origin-living-dex': '#/origin-living-dex', 'home-challenges': '#/home-challenges', 'move-dex': '#/move-dex', 'ability-dex': '#/ability-dex', 'special-pokemon': '#/special-pokemon',
};

/** `confirmed` = o usuário confirmou a pendência no módulo; `not-assessed` = ainda não avaliado (ausência de informação ≠ pendência). */
export type Assessment = 'confirmed' | 'not-assessed';
export const ASSESSMENT_LABEL: Record<Assessment, string> = { confirmed: 'Pendência confirmada', 'not-assessed': 'Ainda não avaliado' };
export type BankDep = 'required' | 'optional' | 'none' | 'unknown';
export const BANK_DEP_LABEL: Record<BankDep, string> = { required: 'Depende do Bank', optional: 'Bank opcional', none: 'Sem o Bank', unknown: 'Dependência do Bank desconhecida' };
/** Situação do MÉTODO: disponível agora, histórico (encerrado), futuro (anunciado), condicional (exige acesso/condição) ou não verificado. */
export type MethodStatus = 'available' | 'historical' | 'future' | 'conditional' | 'unverified';
export const METHOD_STATUS_LABEL: Record<MethodStatus, string> = { available: 'Disponível', historical: 'Histórico', future: 'Futuro', conditional: 'Condicional', unverified: 'Não verificado' };
export type Grade = EvidenceGrade | 'missing';

// ---------------------------------------------------------------- requisitos

/** Origem exigida: grupos aceitos (equivalências da Dex) e, se o módulo exige jogo exato, os jogos. */
export interface OriginNeed { groups: string[]; games?: string[] }
export interface Need {
  origin?: OriginNeed;
  shiny?: boolean;
  level?: number;
  /** `own` (Origin Living Dex) · `fixed` (OT característico, Special) · `any` · `unknown` (política não informada). */
  ot: 'own' | 'fixed' | 'any' | 'unknown';
  otName?: string;
  ability?: string;
  moves: string[];
  conditions: string[];
}
export const emptyNeed = (): Need => ({ ot: 'any', moves: [], conditions: [] });

/** Opção de aprendizado de um movimento por uma espécie: grupo de versões e nível (level-up) quando conhecido. */
export interface LearnOpt { vg: number; level: number | null; method: number }

export interface Objective {
  /** Estável entre execuções: `<módulo>:<chave do item>[:<folha>]`. */
  id: string;
  module: PlannerModule;
  title: string;
  assessment: Assessment;
  /** Identificador PokéAPI da espécie; `null` = objetivo aberto (movimento/habilidade) ou sem espécie (ação). */
  species: string | null;
  /** Chave de forma (`espécie/forma`) quando a forma é exigida. */
  form: string | null;
  need: Need;
  /** Move Dex: aprendizes por espécie (só espécies relevantes ao plano). */
  move?: string; learners?: Record<string, LearnOpt[]>; learnersTotal?: number;
  /** Ability Dex: variedades que possuem a habilidade, por espécie. */
  ability?: string; holders?: Record<string, { hidden: boolean; variety: string }[]>; holdersTotal?: number;
  /** Todas as espécies armazenáveis com a habilidade (para busca de candidatos de objetivos abertos). */
  holdersAll?: Record<string, { hidden: boolean; variety: string }[]>;
  bank: BankDep;
  availability: MethodStatus;
  closesAt?: string;
  grade: Grade;
  gaps: string[];
  /** Ação em vez de captura (p.ex. transferir/registrar exemplar já possuído; ação pessoal). */
  action?: string;
  /** Alternativas anunciadas/futuras: informativas, NUNCA reduzem a urgência. */
  alternatives: string[];
  /** Passos documentados pelo catálogo do módulo (ex.: Special `howTo`). */
  howTo?: string[];
}

// ---------------------------------------------------------------- compatibilidade

const intersect = (a: readonly string[], b: readonly string[]) => a.filter((x) => b.includes(x));

/** Interseção de duas exigências de origem. `undefined` = sem restrição. Retorna `null` se incompatíveis. */
export function mergeOrigin(a: OriginNeed | undefined, b: OriginNeed | undefined): OriginNeed | undefined | null {
  if (!a) return b; if (!b) return a;
  const groups = intersect(a.groups, b.groups);
  let games: string[] | undefined;
  if (a.games && b.games) { games = intersect(a.games, b.games); if (!games.length) return null; }
  else if (a.games || b.games) {
    const g = (a.games ?? b.games)!, other = a.games ? b : a;
    games = g.filter((x) => other.groups.includes(groupOf(x).id));
    if (!games.length) return null;
  }
  const finalGroups = games ? [...new Set(games.map((g) => groupOf(g).id))] : groups;
  if (!finalGroups.length) return null;
  return { groups: finalGroups.length ? (games ? finalGroups : groups) : groups, ...(games ? { games } : {}) };
}

export interface MergeResult { need: Need | null; conflicts: string[]; caveats: string[] }
/** Mescla duas exigências de UM exemplar; qualquer conflito torna os objetivos exclusivos (exemplares distintos). */
export function mergeNeeds(a: Need, b: Need, maxMoves = 4): MergeResult {
  const conflicts: string[] = [], caveats: string[] = [];
  const origin = mergeOrigin(a.origin, b.origin);
  if (origin === null) conflicts.push('origens exigidas incompatíveis');
  if (a.ability && b.ability && a.ability !== b.ability) conflicts.push('habilidades diferentes (um exemplar tem uma só habilidade)');
  const moves = [...new Set([...a.moves, ...b.moves])];
  if (moves.length > maxMoves) conflicts.push(`mais de ${maxMoves} movimentos`);
  let ot: Need['ot'] = a.ot, otName = a.otName;
  if (a.ot === 'any') { ot = b.ot; otName = b.otName; }
  else if (b.ot !== 'any') {
    if (a.ot === 'unknown' || b.ot === 'unknown') { ot = a.ot === 'unknown' ? b.ot : a.ot; caveats.push('política de OT de um dos objetivos não informada'); }
    else if (a.ot !== b.ot) conflicts.push('OT próprio × OT fixo do evento');
    else if (a.ot === 'fixed' && a.otName && b.otName && a.otName !== b.otName) conflicts.push('OTs fixos diferentes');
  }
  if (conflicts.length) return { need: null, conflicts, caveats };
  const level = a.level !== undefined || b.level !== undefined ? Math.max(a.level ?? 0, b.level ?? 0) : undefined;
  return {
    need: {
      ...(origin ? { origin } : {}), ...(a.shiny || b.shiny ? { shiny: true } : {}), ...(level !== undefined ? { level } : {}),
      ot, ...(otName ? { otName } : {}), ...((a.ability ?? b.ability) ? { ability: (a.ability ?? b.ability)! } : {}), moves,
      conditions: [...new Set([...a.conditions, ...b.conditions])],
    },
    conflicts, caveats,
  };
}

export const PRELIMINARY_MOVESET = 'Compatibilidade preliminar dos movimentos: há grupo de versões em comum nos dados importados, o que não confirma um moveset legalmente obtenível nem preservável até o HOME.';
/** Opção de aprendizado em comum a TODOS os movimentos (mesmo grupo de versões). `null` = nenhuma ⇒ simultaneidade não demonstrada. */
export function commonLearnVg(options: readonly (readonly LearnOpt[])[]): number | null {
  if (!options.length || options.some((o) => !o.length)) return null;
  const sets = options.map((o) => new Set(o.map((x) => x.vg)));
  const common = [...sets[0]!].filter((vg) => sets.every((s) => s.has(vg))).sort((a, b) => b - a);
  return common.length ? common[0]! : null;
}
/** Nível mínimo para ter todos os movimentos de level-up no grupo `vg` (`null` = algum não é por nível ou o nível é desconhecido). */
export function levelFor(options: readonly (readonly LearnOpt[])[], vg: number, levelUpMethod = 1): number | null {
  let max = 0;
  for (const o of options) {
    const at = o.filter((x) => x.vg === vg);
    const lv = at.filter((x) => x.method === levelUpMethod && x.level !== null && x.level > 0).map((x) => x.level!);
    if (!lv.length) { if (at.some((x) => x.method !== levelUpMethod)) continue; return null; }
    max = Math.max(max, Math.min(...lv));
  }
  return max || null;
}

// ---------------------------------------------------------------- exemplares planejados

export interface SpecimenPlan {
  id: string;
  species: string;
  form: string | null;
  objectives: Objective[];
  need: Need;
  /** Grupo de versões comum de aprendizado dos movimentos (só quando há movimentos). */
  learnVg: number | null;
  /** Restrições não verificadas que acompanham o plano. */
  caveats: string[];
  /** Este exemplar existe só por incompatibilidade com os demais (movimentos/habilidade sem espaço comum). */
  distinct: boolean;
}

const bankRank = (b: BankDep) => (b === 'required' ? 0 : b === 'optional' ? 1 : b === 'unknown' ? 2 : 3);
const needOf = (o: Objective): Need => {
  const n = { ...o.need, moves: [...o.need.moves], conditions: [...o.need.conditions] };
  if (o.ability) n.ability = o.ability;
  return n;
};

/**
 * Particiona os objetivos de UMA espécie em exemplares. Fixos (Dex/HC/Special) primeiro, em ordem de urgência; depois movimentos
 * (precisam de opção de aprendizado em comum — nunca presumida — e ≤ 4 por exemplar) e habilidades (uma por exemplar).
 */
export function planSpecimens(species: string, fixed: readonly Objective[], moves: readonly Objective[], abilities: readonly Objective[]): { plans: SpecimenPlan[]; leftovers: Objective[] } {
  const plans: SpecimenPlan[] = [];
  const mk = (o: Objective | null, distinct: boolean): SpecimenPlan => ({ id: '', species, form: o?.form ?? null, objectives: [], need: emptyNeed(), learnVg: null, caveats: [], distinct });
  const leftovers: Objective[] = [];
  const learnOf = (p: SpecimenPlan) => p.objectives.filter((x) => x.move).map((x) => x.learners?.[species] ?? []);

  const tryAdd = (p: SpecimenPlan, o: Objective): boolean => {
    if (o.form !== p.form && p.objectives.length) return false;
    const m = mergeNeeds(p.need, needOf(o));
    if (!m.need) return false;
    let learnVg = p.learnVg;
    if (o.move) {
      const all = [...learnOf(p), o.learners?.[species] ?? []];
      if (all.length > 1 || !all[0]?.length) {
        learnVg = commonLearnVg(all);
        if (learnVg === null) return false; // simultaneidade não demonstrada ⇒ exemplares distintos
      } else learnVg = commonLearnVg(all);
      if (learnVg === null) return false;
      const lv = levelFor(all, learnVg);
      if (lv !== null) m.need.level = Math.max(m.need.level ?? 0, lv);
    }
    p.need = m.need; p.learnVg = learnVg; p.caveats = [...new Set([...p.caveats, ...m.caveats, ...(m.need.moves.length > 1 ? [PRELIMINARY_MOVESET] : [])])]; p.objectives.push(o); if (!p.objectives[0]) p.form = o.form;
    return true;
  };

  for (const o of [...fixed].sort((a, b) => bankRank(a.bank) - bankRank(b.bank) || a.id.localeCompare(b.id))) {
    let placed = false;
    for (const p of plans) if (tryAdd(p, o)) { placed = true; break; }
    if (!placed) { const p = mk(o, false); p.form = o.form; plans.push(p); tryAdd(p, o); if (!p.objectives.length) { p.need = needOf(o); p.objectives.push(o); } }
  }
  const attach = (list: readonly Objective[]) => {
    for (const o of [...list].sort((a, b) => bankRank(a.bank) - bankRank(b.bank) || a.id.localeCompare(b.id))) {
      let placed = false;
      for (const p of plans) if (!p.distinct || o.move || o.ability) { if (tryAdd(p, o)) { placed = true; break; } }
      if (placed) continue;
      leftovers.push(o);
    }
  };
  attach(moves);
  attach(abilities);
  // Sobras: formam exemplares próprios (exclusivos por limite de 4 movimentos / simultaneidade / habilidade distinta).
  for (const o of leftovers.splice(0)) {
    let placed = false;
    for (const p of plans) if (p.distinct && tryAdd(p, o)) { placed = true; break; }
    if (!placed) { const p = mk(o, true); plans.push(p); if (!tryAdd(p, o)) { p.need = needOf(o); p.objectives.push(o); p.caveats.push('simultaneidade dos requisitos não demonstrada'); } }
  }
  plans.forEach((p, i) => { p.id = `${species}${p.form ? `/${p.form.split('/')[1] ?? p.form}` : ''}#${i + 1}`; });
  return { plans, leftovers };
}

// ---------------------------------------------------------------- oportunidades

export type OwnedKind = 'same' | 'evolve';
/** Exemplar já possuído (Origin Living Dex) que pode servir ao plano sem nova captura. */
export interface OwnedUse {
  key: string; species: string; kind: OwnedKind; state: string; originSatisfied: 'yes' | 'no' | 'unknown';
  /** O que falta fazer com o exemplar existente (evoluir, aprender, mudar habilidade, transferir). */
  actions: string[];
}

export interface RouteInfo {
  status: 'resolved' | 'gap' | 'none-found';
  /** Mensagem quando `gap`/`none-found`. */
  message?: string;
  start?: string; startLabel?: string; origin?: string; originLabel?: string; hops: string[]; hopLabels: string[]; category?: string;
  steps: number; bank: BankDep; methodStatus: MethodStatus; methods: string[]; ownedGame: boolean | null; otNote?: string; viaSpecies?: string | null;
  alternatives: number; /** Existe outra rota atual (disponível/condicional) sem o Bank. */ bankFree?: boolean; caveats: string[]; evidenceNote?: string;
  startVersionId?: number | null; generation?: number | null; encounterMethods: string[];
}
export interface EncounterLineLite { location: string; area: string; method: string; minLevel: number; maxLevel: number; chance: number | null; conditions: string[]; wild: boolean }
export interface EncounterInfo { status: 'ready' | 'none' | 'not-applicable'; lines: EncounterLineLite[]; bestChance: number | null; note?: string }

export interface Opportunity {
  id: string;
  species: string | null;
  form: string | null;
  speciesName: string;
  objectives: Objective[];
  need: Need;
  learnVg: number | null;
  caveats: string[];
  distinct: boolean;
  /** Quantos exemplares distintos a espécie exige no plano (esta oportunidade é um deles). */
  specimensForSpecies: number;
  owned: OwnedUse[];
  /** `confirmed` se algum objetivo é pendência confirmada. */
  assessment: Assessment;
  route?: RouteInfo;
  encounter?: EncounterInfo;
}

export const worstBank = (list: readonly BankDep[]): BankDep => list.slice().sort((a, b) => bankRank(a) - bankRank(b))[0] ?? 'unknown';

/** Dependência efetiva do Bank. Rotas não disponíveis (futuras/históricas/não verificadas) nunca reduzem a dependência dos objetivos. */
export function effectiveBank(o: Opportunity): BankDep {
  const fromObjectives = worstBank(o.objectives.map((x) => x.bank));
  const r = o.route;
  if (r?.status === 'resolved' && (r.methodStatus === 'available' || r.methodStatus === 'conditional')) {
    // Rota atual: se há alternativa atual sem o Bank, a dependência é só opcional. Rotas futuras/históricas/não verificadas nunca reduzem a urgência.
    const rb: BankDep = r.bank === 'required' && r.bankFree ? 'optional' : r.bank;
    return rb === 'unknown' ? worstBank([rb, fromObjectives]) : rb; // a rota já respeita a origem/OT exigidos; só `unknown` herda a pior hipótese dos objetivos
  }
  return fromObjectives;
}

export const bankClosedAt = (now: string) => now >= BANK_DEADLINE;
/** Urgência: menor = mais urgente. Depois do prazo, exigências do Bank deixam de ser alcançáveis (rank 4) em vez de "urgentes". */
export function urgencyOf(o: Opportunity, now: string): number {
  const b = effectiveBank(o);
  if (b === 'required') return bankClosedAt(now) ? 4 : 0;
  return b === 'optional' ? 1 : b === 'unknown' ? 2 : 3;
}
export const URGENCY_LABEL = ['Depende do Bank (urgente)', 'Bank opcional', 'Bank desconhecido', 'Sem o Bank', 'Exigia o Bank (prazo encerrado)'] as const;

export interface OwnedLookup { (species: string): OwnedUse[] }

export function buildOpportunities(
  objectives: readonly Objective[],
  opts: { nameOf: (species: string) => string; owned?: OwnedLookup },
): { opportunities: Opportunity[]; openObjectives: Objective[] } {
  const bySpecies = new Map<string, { fixed: Objective[]; moves: Objective[]; abilities: Objective[] }>();
  const slot = (s: string) => bySpecies.get(s) ?? (bySpecies.set(s, { fixed: [], moves: [], abilities: [] }), bySpecies.get(s)!);
  const open: Objective[] = [];
  const anchors = new Set<string>();
  for (const o of objectives) if (o.species && !o.move && !o.ability) { slot(o.species).fixed.push(o); anchors.add(o.species); }
  for (const o of objectives) {
    if (o.species && !o.move && !o.ability) continue;
    if (!o.move && !o.ability) { open.push(o); continue; } // ação pessoal / lacuna sem espécie
    const learners = o.move ? Object.keys(o.learners ?? {}) : Object.keys(o.holders ?? {});
    const hosts = learners.filter((s) => anchors.has(s) || (opts.owned?.(s).length ?? 0) > 0);
    if (!hosts.length) { open.push(o); continue; }
    for (const s of hosts) (o.move ? slot(s).moves : slot(s).abilities).push(o);
  }
  const opportunities: Opportunity[] = [];
  const claimed = new Set<string>(); // movimento/habilidade atribuído à PRIMEIRA espécie que o hospeda (sem contá-lo em duas capturas)
  for (const [species, g] of [...bySpecies].sort((a, b) => a[0].localeCompare(b[0]))) {
    const moves = g.moves.filter((m) => !claimed.has(m.id)), abilities = g.abilities.filter((a) => !claimed.has(a.id));
    const { plans } = planSpecimens(species, g.fixed, moves, abilities);
    const used = new Set(plans.flatMap((p) => p.objectives.map((o) => o.id)));
    used.forEach((id) => { if (g.moves.some((m) => m.id === id) || g.abilities.some((a) => a.id === id)) claimed.add(id); });
    const owned = opts.owned?.(species) ?? [];
    for (const p of plans) {
      // um exemplar só de movimentos/habilidades em espécie sem âncora e sem posse não é recomendado (a espécie não foi escolhida)
      if (!g.fixed.length && !owned.length) continue;
      opportunities.push({
        id: p.id, species, form: p.form, speciesName: opts.nameOf(species), objectives: p.objectives, need: p.need, learnVg: p.learnVg, caveats: p.caveats, distinct: p.distinct,
        specimensForSpecies: plans.length, owned, assessment: p.objectives.some((o) => o.assessment === 'confirmed') ? 'confirmed' : 'not-assessed',
      });
    }
    // objetivos abertos que nenhuma espécie hospedeira absorveu
  }
  const absorbed = new Set(opportunities.flatMap((o) => o.objectives.map((x) => x.id)));
  for (const o of objectives) if ((o.move || o.ability) && !absorbed.has(o.id) && !open.includes(o)) open.push(o);
  return { opportunities, openObjectives: open };
}

// ---------------------------------------------------------------- ordenação, agrupamento e filtros

export type PlannerSort = 'urgency' | 'objectives' | 'specimens' | 'chance' | 'steps' | 'resources';
export const SORT_LABEL: Record<PlannerSort, string> = {
  urgency: 'Urgência (Bank)', objectives: 'Mais objetivos satisfeitos', specimens: 'Menos exemplares necessários', chance: 'Maior probabilidade de encontro comparável',
  steps: 'Menos etapas', resources: 'Jogos e recursos disponíveis',
};
const nullLast = (a: number | null | undefined, b: number | null | undefined, dir: 1 | -1) => (a == null && b == null ? 0 : a == null ? 1 : b == null ? -1 : (a - b) * dir);

/** Chance máxima comparável (só encontros selvagens com percentual conhecido; nunca estimada). */
export const chanceOf = (o: Opportunity): number | null => o.encounter?.status === 'ready' ? o.encounter.bestChance : null;
export const stepsOf = (o: Opportunity): number | null => (o.route?.status === 'resolved' ? o.route.steps : null);
/** 0 = jogo de início possuído · 1 = não informado · 2 = não possuído · 3 = sem rota. */
export const resourceRank = (o: Opportunity): number => (o.route?.status !== 'resolved' ? 3 : o.route.ownedGame === true ? 0 : o.route.ownedGame === null ? 1 : 2);

export function sortOpportunities(list: readonly Opportunity[], sort: PlannerSort, now: string): Opportunity[] {
  const tie = (a: Opportunity, b: Opportunity) => urgencyOf(a, now) - urgencyOf(b, now) || b.objectives.length - a.objectives.length || a.speciesName.localeCompare(b.speciesName) || a.id.localeCompare(b.id);
  const cmp = (a: Opportunity, b: Opportunity): number => {
    switch (sort) {
      case 'urgency': return urgencyOf(a, now) - urgencyOf(b, now) || b.objectives.length - a.objectives.length;
      case 'objectives': return b.objectives.length - a.objectives.length;
      case 'specimens': return a.specimensForSpecies - b.specimensForSpecies || a.objectives.length - b.objectives.length * 0 - a.objectives.length;
      case 'chance': return nullLast(chanceOf(a), chanceOf(b), -1);
      case 'steps': return nullLast(stepsOf(a), stepsOf(b), 1);
      case 'resources': return resourceRank(a) - resourceRank(b);
    }
  };
  return [...list].sort((a, b) => cmp(a, b) || tie(a, b));
}

export type PlannerGroup = 'game' | 'location' | 'species' | 'objective' | 'urgency';
export const GROUP_LABEL: Record<PlannerGroup, string> = { game: 'Jogo', location: 'Localização no jogo', species: 'Pokémon', objective: 'Objetivo', urgency: 'Urgência' };
export interface Bucket { key: string; label: string; items: Opportunity[] }

export function groupOpportunities(list: readonly Opportunity[], by: PlannerGroup, now: string, labelOfGame: (g: string) => string): Bucket[] {
  const map = new Map<string, Bucket>();
  const put = (key: string, label: string, o: Opportunity) => { const b = map.get(key) ?? { key, label, items: [] }; b.items.push(o); map.set(key, b); };
  for (const o of list) {
    if (by === 'game') { const g = o.route?.status === 'resolved' ? o.route.start : undefined; put(g ?? '~', g ? labelOfGame(g) : o.route ? 'Sem rota determinada' : 'Rota ainda não calculada', o); }
    else if (by === 'location') {
      const locs = o.encounter?.status === 'ready' ? [...new Set(o.encounter.lines.map((l) => l.location))] : [];
      const g = o.route?.status === 'resolved' ? labelOfGame(o.route.start!) : '';
      if (!locs.length) put(`~${g}`, `${g ? `${g} — ` : ''}${o.route?.status === 'resolved' && o.route.encounterMethods.length === 0 ? 'Sem encontro selvagem (presente/evolução/evento)' : 'Local não determinado'}`, o);
      else for (const l of locs) put(`${g}|${l}`, `${g ? `${g} — ` : ''}${l}`, o);
    }
    else if (by === 'species') put(o.species ?? '~', o.speciesName, o);
    else if (by === 'objective') { for (const module of new Set(o.objectives.map((x) => x.module))) put(module, MODULE_LABEL[module], o); }
    else { const u = urgencyOf(o, now); put(String(u), URGENCY_LABEL[u]!, o); }
  }
  const out = [...map.values()];
  out.sort((a, b) => (by === 'urgency' ? Number(a.key) - Number(b.key) : by === 'objective' ? a.key.localeCompare(b.key) : a.key.startsWith('~') !== b.key.startsWith('~') ? (a.key.startsWith('~') ? 1 : -1) : a.label.localeCompare(b.label)));
  return out;
}

export interface PlannerFilters {
  query: string; game: string | null; generation: number | null; method: string | null; availability: MethodStatus | null; grade: Grade | null; bank: BankDep | null;
  assessment: Assessment | null; module: PlannerModule | null;
  ownedGameOnly: boolean; ownedOriginOnly: boolean;
}
export const NO_PLANNER_FILTERS: PlannerFilters = { query: '', game: null, generation: null, method: null, availability: null, grade: null, bank: null, assessment: null, module: null, ownedGameOnly: false, ownedOriginOnly: false };
export const normalize = fold;

export function filterOpportunities(list: readonly Opportunity[], f: PlannerFilters): Opportunity[] {
  const q = normalize(f.query);
  return list.filter((o) => {
    const r = o.route?.status === 'resolved' ? o.route : undefined;
    if (q && !normalize(`${o.speciesName} ${o.objectives.map((x) => x.title).join(' ')}`).includes(q)) return false;
    if (f.ownedGameOnly && r?.ownedGame !== true) return false;
    if (f.ownedOriginOnly && !o.owned.some((use) => use.originSatisfied === 'yes')) return false;
    if (f.game && r?.start !== f.game) return false;
    if (f.generation !== null && r?.generation !== f.generation) return false;
    if (f.method && !(r?.category === f.method)) return false;
    if (f.availability && (r ? r.methodStatus : o.objectives[0]?.availability) !== f.availability) return false;
    if (f.grade && !o.objectives.some((x) => x.grade === f.grade)) return false;
    if (f.bank && effectiveBank(o) !== f.bank) return false;
    if (f.assessment && o.assessment !== f.assessment && !(f.assessment === 'not-assessed' && o.objectives.some((x) => x.assessment === 'not-assessed'))) return false;
    if (f.module && !o.objectives.some((x) => x.module === f.module)) return false;
    return true;
  });
}

/** Pendências que dependem de informação incompleta (lacunas dos objetivos + rota não resolvida) — comunicadas, nunca preenchidas. */
export function gapsOf(o: Opportunity): string[] {
  const out = o.objectives.flatMap((x) => x.gaps);
  if (o.route && o.route.status !== 'resolved') out.push(o.route.message ?? 'Rota de obtenção não determinada.');
  if (o.route?.status === 'resolved') out.push(...o.route.caveats);
  out.push(...o.caveats);
  return [...new Set(out)];
}

/** Resumo de "o que é satisfeito por um exemplar × o que exige exemplares distintos" para uma espécie. */
export function specimenSummary(o: Opportunity): string {
  if (o.specimensForSpecies <= 1) return o.objectives.length > 1 ? `Um único exemplar pode satisfazer ${o.objectives.length} objetivos (compatibilidade conforme as restrições listadas).` : 'Um exemplar para este objetivo.';
  return `${o.specimensForSpecies} exemplares distintos são necessários para esta espécie; este cobre ${plural(o.objectives.length, 'objetivo', 'objetivos')}.`;
}

/** Texto curto de requisitos para tarefas e exibição. */
export function needLines(n: Need): string[] {
  const l: string[] = [];
  if (n.level) l.push(`Nível mínimo ${n.level}`);
  if (n.moves.length) l.push(`Movimentos: ${n.moves.join(', ')}`);
  if (n.ability) l.push(`Habilidade: ${n.ability}`);
  if (n.shiny) l.push('Shiny');
  if (n.ot === 'own') l.push('OT próprio'); else if (n.ot === 'fixed') l.push(`OT fixo${n.otName ? ` (${n.otName})` : ''}`); else if (n.ot === 'unknown') l.push('OT: política não informada');
  return l;
}
