import { plural } from './text';
import { commonLearnVg, levelFor, type BankDep, type LearnOpt, type Objective } from './planner';

/**
 * Candidatos para objetivos ABERTOS do Capture Planner (movimento/habilidade sem Pokémon definido). Domínio puro.
 * Procura, entre espécies que realmente podem ser obtidas, as que satisfazem o maior número de objetivos ao mesmo tempo.
 * Nunca afirma garantia: um grupo de versões comum a todos os movimentos indica só compatibilidade PRELIMINAR (não confirma um moveset
 * legalmente obtenível nem preservável até o HOME); preservação em transferências (Pal Park, Poké Transfer, Bank, HOME) NÃO é verificada e sempre vira ressalva.
 */
export const METHOD_LEVEL_UP = 1;
export const METHOD_EGG = 2;
export const MAX_MOVES = 4;

export interface AbilityHolder { hidden: boolean; variety: string }
/** Dados completos (todas as espécies) dos objetivos abertos; vêm dos shards sob demanda, nunca de suposições. */
export interface OpenPool { moves: Map<string, Record<string, LearnOpt[]>>; abilities: Map<string, Record<string, AbilityHolder[]>> }

export interface CandidateCtx {
  owned(species: string): boolean;
  /** `none` = nenhum candidato de obtenção nos dados (sem dados ≠ impossível, mas não é recomendável). */
  obtainability(species: string): { status: 'rule-backed' | 'unverified' | 'none'; bank: BankDep };
  /** A linhagem se reproduz (grupos de ovos importados)? `null` = sem dados de reprodução. */
  canBreed?(species: string): boolean | null;
  nameOf(species: string): string;
}

/** `preliminary` = grupo de versões comum nos dados importados (NÃO confirma moveset legal nem preservável até o HOME). */
export type Simultaneity = 'preliminary' | 'single' | 'unverified';
export interface Candidate {
  species: string;
  name: string;
  owned: boolean;
  /** Objetivos que ESTE exemplar satisfaz ao mesmo tempo (movimentos ≤ 4 e no máximo uma habilidade). */
  objectiveIds: string[];
  moveIds: string[];
  ability: string | null;
  /** Habilidade oculta exige método que a conceda (não verificado aqui). */
  hiddenAbility: boolean;
  simultaneity: Simultaneity;
  learnVg: number | null;
  level: number | null;
  /** Algum movimento só é aprendido por ovo (exige reprodução). */
  needsBreeding: boolean;
  bank: BankDep;
  routeStatus: 'rule-backed' | 'unverified';
  caveats: string[];
  score: number;
}

const BANK_RANK: Record<BankDep, number> = { required: 0, optional: 1, unknown: 2, none: 3 };
/** Urgência de um objetivo (peso para desempate entre conjuntos de mesmo tamanho): depende do Bank > opcional > desconhecido > sem Bank; prazo próprio soma 1. */
export const urgencyWeight = (o: Objective): number => (3 - BANK_RANK[o.bank]) + (o.closesAt ? 1 : 0);

/**
 * Melhor subconjunto (≤ 4) de movimentos de uma espécie: para cada grupo de versões, os movimentos que a espécie aprende nele; escolhe o grupo
 * com MAIS objetivos (depois maior urgência somada, depois o grupo mais recente). Independe da ordem alfabética dos identificadores.
 */
export function pickMoves(moves: readonly Objective[], learners: (o: Objective) => readonly LearnOpt[]): { picked: Objective[]; vg: number | null } {
  const byVg = new Map<number, Objective[]>();
  for (const o of moves) {
    let seen = 0;
    for (const x of learners(o)) { const bit = 2 ** x.vg; if (seen & bit && x.vg < 31) continue; if (x.vg < 31) seen |= bit; else if (byVg.get(x.vg)?.includes(o)) continue; (byVg.get(x.vg) ?? byVg.set(x.vg, []).get(x.vg)!).push(o); }
  }
  let best: { picked: Objective[]; vg: number; urg: number } | null = null;
  for (const [vg, list] of [...byVg].sort((a, b) => b[0] - a[0])) {
    const picked = [...list].sort((a, b) => urgencyWeight(b) - urgencyWeight(a) || a.id.localeCompare(b.id)).slice(0, MAX_MOVES);
    const urg = picked.reduce((n, o) => n + urgencyWeight(o), 0);
    if (!best || picked.length > best.picked.length || (picked.length === best.picked.length && urg > best.urg)) best = { picked, vg, urg };
  }
  return best ? { picked: best.picked, vg: best.vg } : { picked: [], vg: null };
}

function caveatsOf(c: { nPicked: number; mineCount: number; needsBreeding: boolean; hidden: boolean; status: 'rule-backed' | 'unverified' }): string[] {
  const out: string[] = ['A preservação dos movimentos em transferências (Pal Park, Poké Transfer, Bank, HOME) não foi verificada.'];
  if (c.nPicked > 1) out.push('Compatibilidade preliminar: há um grupo de versões em comum nos dados importados, o que NÃO confirma um conjunto de movimentos legalmente obtenível nem preservável até o HOME (ordem de aprendizado, nível, método e regras de transferência não foram avaliados).');
  if (c.needsBreeding) out.push('Há movimento aprendido só por ovo: exige reprodução (herança e exceções por geração não verificadas).');
  if (c.hidden) out.push('Habilidade oculta: exige um método que a conceda (conferir Ability Dex).');
  if (c.status === 'unverified') out.push('A espécie tem candidatos de obtenção nos dados, mas a rota não foi detalhada nem verificada aqui: adicione-a como objetivo para ver o guia.');
  if (c.nPicked < c.mineCount) out.push(`${plural(c.mineCount - c.nPicked, 'outro movimento desta espécie não cabe', 'outros movimentos desta espécie não cabem')} no mesmo exemplar (limite de ${MAX_MOVES} ou sem grupo de versões comum).`);
  return out;
}

export interface CandidateResult { byObjective: Map<string, Candidate[]>; combined: Candidate[]; /** candidatos multi-objetivo existentes (a lista `combined` mostra os melhores) */ combinedTotal: number }

export function suggestCandidates(open: readonly Objective[], pool: OpenPool, ctx: CandidateCtx, opts: { perObjective?: number; combinedLimit?: number } = {}): CandidateResult {
  const perObjective = opts.perObjective ?? 3, combinedLimit = opts.combinedLimit ?? 25;
  const moveObjs = open.filter((o) => o.move && pool.moves.has(o.id));
  const abObjs = open.filter((o) => o.ability && pool.abilities.has(o.id));
  // Índices por espécie (construídos uma vez): movimentos aprendidos e variantes de habilidade.
  const movesBy = new Map<string, Map<string, { o: Objective; opts: LearnOpt[] }>>();
  for (const o of moveObjs) for (const [s, opts2] of Object.entries(pool.moves.get(o.id)!)) if (opts2.length) (movesBy.get(s) ?? movesBy.set(s, new Map()).get(s)!).set(o.id, { o, opts: opts2 });
  const abBy = new Map<string, Objective[]>();
  for (const o of abObjs) for (const [s, h] of Object.entries(pool.abilities.get(o.id)!)) if (h.length) (abBy.get(s) ?? abBy.set(s, []).get(s)!).push(o);
  const species = [...new Set([...movesBy.keys(), ...abBy.keys()])].sort();

  const all: Candidate[] = [];
  const lazy = new Map<Candidate, () => string[]>(); // ressalvas só são montadas para candidatos exibidos
  for (const s of species) {
    const ob = ctx.obtainability(s);
    if (ob.status === 'none') continue;
    const breed = ctx.canBreed?.(s) ?? null;
    // movimentos só por ovo exigem linhagem que se reproduz (quando há dado)
    const usableMap = new Map<string, LearnOpt[]>();
    for (const [id, e] of movesBy.get(s) ?? []) { const u = e.opts.filter((x) => x.method !== METHOD_EGG || breed !== false); if (u.length) usableMap.set(id, u); }
    const mine = [...usableMap.keys()].map((id) => movesBy.get(s)!.get(id)!.o);
    const usable = (o: Objective): LearnOpt[] => usableMap.get(o.id) ?? [];
    const { picked, vg } = pickMoves(mine, usable);
    const abilities = [...(abBy.get(s) ?? [])].sort((a, b) => a.id.localeCompare(b.id));
    if (!picked.length && !abilities.length) continue;
    const owned = ctx.owned(s);
    const variants: (Objective | null)[] = abilities.length ? abilities : [null];
    const lv = picked.length && vg !== null ? levelFor(picked.map(usable), vg) : null;
    const needsBreeding = picked.some((o) => { const o2 = usable(o).filter((x) => x.vg === vg); return o2.length > 0 && o2.every((x) => x.method === METHOD_EGG); });
    const urgency = picked.reduce((n, o) => n + urgencyWeight(o), 0);
    for (const ab of variants) {
      const ids = [...picked.map((o) => o.id), ...(ab ? [ab.id] : [])];
      const holder = ab ? pool.abilities.get(ab.id)![s]![0]! : null;
      const mineCount = mine.length, obStatus = ob.status, hidden = !!holder?.hidden, nPicked = picked.length;
      const caveats = () => caveatsOf({ nPicked, mineCount, needsBreeding, hidden, status: obStatus });
      const simultaneity: Simultaneity = picked.length > 1 ? (vg !== null ? 'preliminary' : 'unverified') : 'single';
      const score = ids.length * 100 + urgency * 4 + (ab ? urgencyWeight(ab) * 4 : 0) + (owned ? 50 : 0) + (ob.status === 'rule-backed' ? 10 : 0) - (needsBreeding ? 3 : 0);
      all.push({
        species: s, name: ctx.nameOf(s), owned, objectiveIds: ids, moveIds: picked.map((o) => o.id), ability: ab?.id ?? null, hiddenAbility: !!holder?.hidden, simultaneity, learnVg: vg, level: lv, needsBreeding,
        bank: ob.bank, routeStatus: ob.status, caveats: [], score,
      });
      lazy.set(all[all.length - 1]!, caveats);
    }
  }
  // Objetivos com poucos candidatos: espécies que aprendem o movimento mas o melhor conjunto delas coube em outro grupo de versões
  // recebem um candidato de objetivo único (nunca sem cobertura só porque o conjunto escolhido foi outro).
  const have = new Map<string, Set<string>>();
  for (const c of all) for (const id of c.objectiveIds) (have.get(id) ?? have.set(id, new Set()).get(id)!).add(c.species);
  for (const o of moveObjs) {
    const covered = have.get(o.id) ?? new Set<string>();
    if (covered.size >= perObjective) continue;
    const singles: { s: string; score: number; opts: LearnOpt[]; ob: ReturnType<CandidateCtx['obtainability']>; owned: boolean }[] = [];
    for (const [s, e] of movesBy) {
      const me = e.get(o.id);
      if (!me || covered.has(s)) continue;
      const ob = ctx.obtainability(s);
      if (ob.status === 'none') continue;
      const breed = ctx.canBreed?.(s) ?? null;
      const opts2 = me.opts.filter((x) => x.method !== METHOD_EGG || breed !== false);
      if (!opts2.length) continue;
      const owned = ctx.owned(s);
      singles.push({ s, score: 100 + urgencyWeight(o) * 4 + (owned ? 50 : 0) + (ob.status === 'rule-backed' ? 10 : 0), opts: opts2, ob, owned });
    }
    singles.sort((x, y) => y.score - x.score || BANK_RANK[x.ob.bank] - BANK_RANK[y.ob.bank] || x.s.localeCompare(y.s));
    for (const { s, opts: opts2, ob, owned } of singles.slice(0, perObjective - covered.size)) {
      const { vg } = pickMoves([o], () => opts2);
      const needsBreeding = opts2.filter((x) => x.vg === vg).every((x) => x.method === METHOD_EGG);
      const cand: Candidate = {
        species: s, name: ctx.nameOf(s), owned, objectiveIds: [o.id], moveIds: [o.id], ability: null, hiddenAbility: false, simultaneity: 'single', learnVg: vg, level: vg !== null ? levelFor([opts2], vg) : null,
        needsBreeding, bank: ob.bank, routeStatus: ob.status === 'none' ? 'unverified' : ob.status, caveats: [], score: 100 + urgencyWeight(o) * 4 + (owned ? 50 : 0) + (ob.status === 'rule-backed' ? 10 : 0) - (needsBreeding ? 3 : 0),
      };
      lazy.set(cand, () => caveatsOf({ nPicked: 1, mineCount: 1, needsBreeding, hidden: false, status: cand.routeStatus }));
      all.push(cand);
    }
  }
  const order = (a: Candidate, b: Candidate) => b.score - a.score || BANK_RANK[a.bank] - BANK_RANK[b.bank] || a.name.localeCompare(b.name) || (a.ability ?? '').localeCompare(b.ability ?? '');
  const byObjective = new Map<string, Candidate[]>();
  const byObj = new Map<string, Candidate[]>();
  for (const c of all) for (const id of c.objectiveIds) (byObj.get(id) ?? byObj.set(id, []).get(id)!).push(c);
  for (const o of [...moveObjs, ...abObjs]) byObjective.set(o.id, (byObj.get(o.id) ?? []).sort(order).slice(0, perObjective));
  const multi = all.filter((c) => c.objectiveIds.length > 1).sort(order);
  const shown = new Set<Candidate>([...multi.slice(0, combinedLimit), ...[...byObjective.values()].flat()]);
  for (const c of shown) c.caveats = lazy.get(c)!();
  return { byObjective, combined: multi.slice(0, combinedLimit), combinedTotal: multi.length };
}
