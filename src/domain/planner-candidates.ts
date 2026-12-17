import { commonLearnVg, levelFor, type BankDep, type LearnOpt, type Objective } from './planner';

/**
 * Candidatos para objetivos ABERTOS do Capture Planner (movimento/habilidade sem Pokémon definido). Domínio puro.
 * Procura, entre espécies que realmente podem ser obtidas, as que satisfazem o maior número de objetivos ao mesmo tempo.
 * Nunca afirma garantia: simultaneidade só é "verificada" quando os dados importados mostram um grupo de versões comum a todos os
 * movimentos; preservação em transferências (Pal Park, Poké Transfer, Bank, HOME) NÃO é verificada e sempre vira ressalva.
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

export type Simultaneity = 'verified' | 'single' | 'unverified';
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

/** Subconjunto guloso de movimentos com grupo de versões comum (≤ 4). Ordem determinística por id. */
function pickMoves(species: string, moves: readonly Objective[], learners: (o: Objective) => LearnOpt[]): { picked: Objective[]; vg: number | null } {
  const picked: Objective[] = [];
  let vg: number | null = null;
  for (const o of [...moves].sort((a, b) => a.id.localeCompare(b.id))) {
    if (picked.length >= MAX_MOVES) break;
    const next = [...picked, o];
    const common = commonLearnVg(next.map(learners));
    if (common === null) continue;
    picked.push(o); vg = common;
  }
  void species;
  return { picked, vg };
}

export function suggestCandidates(open: readonly Objective[], pool: OpenPool, ctx: CandidateCtx, opts: { perObjective?: number } = {}): { byObjective: Map<string, Candidate[]>; combined: Candidate[] } {
  const perObjective = opts.perObjective ?? 3;
  const moveObjs = open.filter((o) => o.move && pool.moves.has(o.id));
  const abObjs = open.filter((o) => o.ability && pool.abilities.has(o.id));
  const species = new Set<string>();
  for (const o of moveObjs) for (const s of Object.keys(pool.moves.get(o.id)!)) species.add(s);
  for (const o of abObjs) for (const s of Object.keys(pool.abilities.get(o.id)!)) species.add(s);

  const all: Candidate[] = [];
  for (const s of [...species].sort()) {
    const ob = ctx.obtainability(s);
    if (ob.status === 'none') continue;
    const breed = ctx.canBreed?.(s) ?? null;
    // opções de aprendizado utilizáveis: movimentos só por ovo exigem linhagem que se reproduz (quando há dado)
    const usable = (o: Objective): LearnOpt[] => (pool.moves.get(o.id)![s] ?? []).filter((x) => x.method !== METHOD_EGG || breed !== false);
    const mine = moveObjs.filter((o) => usable(o).length > 0);
    const { picked, vg } = pickMoves(s, mine, usable);
    const abilities = abObjs.filter((o) => (pool.abilities.get(o.id)![s] ?? []).length > 0).sort((a, b) => a.id.localeCompare(b.id));
    if (!picked.length && !abilities.length) continue;
    const owned = ctx.owned(s);
    // Uma habilidade por exemplar: prefere a primeira; as demais viram candidatos próprios para o mesmo Pokémon.
    const variants: (Objective | null)[] = abilities.length ? abilities : [null];
    for (const ab of variants) {
      const ids = [...picked.map((o) => o.id), ...(ab ? [ab.id] : [])];
      const lv = picked.length && vg !== null ? levelFor(picked.map(usable), vg) : null;
      const needsBreeding = picked.some((o) => { const opts2 = usable(o).filter((x) => x.vg === vg); return opts2.length > 0 && opts2.every((x) => x.method === METHOD_EGG); });
      const holder = ab ? pool.abilities.get(ab.id)![s]![0]! : null;
      const caveats: string[] = ['A preservação dos movimentos em transferências (Pal Park, Poké Transfer, Bank, HOME) não foi verificada.'];
      if (picked.length > 1) caveats.push(vg !== null ? 'Simultaneidade verificada apenas pelo grupo de versões comum dos dados importados; ordem de aprendizado e conflitos de nível não foram avaliados.' : '');
      if (needsBreeding) caveats.push('Há movimento aprendido só por ovo: exige reprodução (exceções de herança não modeladas).');
      if (holder?.hidden) caveats.push('Habilidade oculta: exige um método que a conceda (conferir Ability Dex).');
      if (ob.status === 'unverified') caveats.push('A espécie tem candidatos de obtenção nos dados, mas a rota não foi detalhada nem verificada aqui: adicione-a como objetivo para ver o guia.');
      if (picked.length < mine.length) caveats.push(`${mine.length - picked.length} outro(s) movimento(s) desta espécie não cabem no mesmo exemplar (limite de ${MAX_MOVES} ou sem grupo de versões comum).`);
      const simultaneity: Simultaneity = picked.length > 1 ? (vg !== null ? 'verified' : 'unverified') : 'single';
      const objectiveIds = ids;
      const score = objectiveIds.length * 100 + (owned ? 50 : 0) + (ob.status === 'rule-backed' ? 10 : 0) + (simultaneity === 'verified' ? 5 : 0) - (needsBreeding ? 3 : 0);
      all.push({
        species: s, name: ctx.nameOf(s), owned, objectiveIds, moveIds: picked.map((o) => o.id), ability: ab?.id ?? null, hiddenAbility: !!holder?.hidden, simultaneity, learnVg: vg, level: lv, needsBreeding,
        bank: ob.bank, routeStatus: ob.status, caveats: caveats.filter(Boolean), score,
      });
    }
  }
  const order = (a: Candidate, b: Candidate) => b.score - a.score || BANK_RANK[a.bank] - BANK_RANK[b.bank] || a.name.localeCompare(b.name) || (a.ability ?? '').localeCompare(b.ability ?? '');
  const byObjective = new Map<string, Candidate[]>();
  for (const o of [...moveObjs, ...abObjs]) {
    byObjective.set(o.id, all.filter((c) => c.objectiveIds.includes(o.id)).sort(order).slice(0, perObjective));
  }
  const combined = all.filter((c) => c.objectiveIds.length > 1).sort(order).slice(0, 25);
  return { byObjective, combined };
}
