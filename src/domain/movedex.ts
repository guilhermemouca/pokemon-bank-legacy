import type { EvidenceGrade } from '../catalog/schema';
import type { MvCatalog, MvEntry, MvRoute } from '../catalog/mv';
import { moveSlug } from '../progress/registry-store';
import type { FillStatus } from './fill';
import { isMissingStatus } from './fill';
import { normalizeText } from './challenges';

/**
 * Move Dex — domínio puro (Tarefa 009). Separa, SEMPRE:
 *  existência (linha em moves.json) ≠ aprendizado (shards `movelearn`) ≠ transferência (rota/Bank) ≠ preservação do moveset
 *  ≠ possibilidade de registro (elegibilidade) ≠ registro confirmado pelo usuário (RegistryStore).
 * Nenhum movimento da PokéAPI é considerado registrável por existir.
 */

export interface MoveRow { id: number; identifier: string; name: string; generationId: number; typeId: number; classId: number; vgMask: number; methodMask: number }
export const moveRowOf = (r: [number, string, string | null, number, number, number, number, number]): MoveRow =>
  ({ id: r[0], identifier: r[1], name: r[2] ?? r[1], generationId: r[3], typeId: r[4], classId: r[5], vgMask: r[6], methodMask: r[7] });
export const hasBit = (mask: number, bit: number) => Math.floor(mask / 2 ** bit) % 2 === 1;
export const slugOfMove = (m: Pick<MoveRow, 'identifier'>) => moveSlug(m.identifier);

export const TYPE_NAME: Record<number, string> = {
  1: 'Normal', 2: 'Fighting', 3: 'Flying', 4: 'Poison', 5: 'Ground', 6: 'Rock', 7: 'Bug', 8: 'Ghost', 9: 'Steel', 10: 'Fire', 11: 'Water', 12: 'Grass',
  13: 'Electric', 14: 'Psychic', 15: 'Ice', 16: 'Dragon', 17: 'Dark', 18: 'Fairy', 10001: 'Unknown', 10002: 'Shadow',
};
export const CLASS_NAME: Record<number, string> = { 1: 'Status', 2: 'Physical', 3: 'Special' };

// ---------------------------------------------------------------- tipo de movimento (exceções)
export type MoveKind = 'standard' | 'z-move' | 'max-move' | 'partner-move' | 'form-exclusive' | 'shadow' | 'struggle' | 'no-learner';
export const KIND_LABEL: Record<MoveKind, string> = {
  standard: 'Comum', 'z-move': 'Z-Move', 'max-move': 'Max Move', 'partner-move': 'Movimento de parceiro (Let\'s Go)', 'form-exclusive': 'Exclusivo de forma',
  shadow: 'Shadow (Colosseum/XD)', struggle: 'Struggle', 'no-learner': 'Sem aprendizes nos dados (evento/temporário/outro)',
};
const inRanges = (id: number, ranges: readonly (readonly [number, number])[]) => ranges.some(([a, b]) => id >= a && id <= b);
const Z_RANGES = [[622, 658], [695, 703], [719, 719], [723, 728]] as const;
const MAX_RANGES = [[743, 743], [757, 774]] as const;

/** Classificação por faixas de id/identificadores verificadas contra os dados importados (movimentos sem aprendizes na PokéAPI). */
export function moveKind(m: Pick<MoveRow, 'id' | 'identifier' | 'typeId' | 'vgMask'>): MoveKind {
  if (m.typeId === 10002 || m.id >= 10000) return 'shadow';
  if (m.id === 165) return 'struggle';
  if (inRanges(m.id, Z_RANGES)) return 'z-move';
  if (inRanges(m.id, MAX_RANGES)) return 'max-move';
  if (m.id === 732 || m.id === 741) return 'partner-move';
  if (m.id === 781 || m.id === 782) return 'form-exclusive';
  if (m.vgMask === 0) return 'no-learner';
  return 'standard';
}

// ---------------------------------------------------------------- elegibilidade (denominador)
export type Eligibility = 'eligible' | 'unverified' | 'not-registrable';
export const ELIGIBILITY_LABEL: Record<Eligibility, string> = {
  eligible: 'Elegível (documentado pela comunidade)', unverified: 'Não verificado (fora do denominador)', 'not-registrable': 'Não registrável',
};
/**
 * Elegível = movimento comum com aprendizes nos dados, coberto pela regra geral DOCUMENTADA pela comunidade. Exceções (Z, Max, Shadow,
 * exclusivos, sem aprendizes) ficam `unverified`: consultáveis, mas fora do denominador. `registrableOverride` vem do catálogo
 * complementar (`false` documentado ⇒ não registrável; `true` documentado ⇒ elegível).
 */
export function eligibilityOf(kind: MoveKind, registrableOverride?: boolean): Eligibility {
  if (registrableOverride === false) return 'not-registrable';
  if (registrableOverride === true) return 'eligible';
  return kind === 'standard' ? 'eligible' : kind === 'struggle' ? 'not-registrable' : 'unverified';
}

// ---------------------------------------------------------------- Bank e disponibilidade
export type BankClass = 'bank-documented' | 'alt-frlg-switch' | 'alt-go' | 'switch' | 'historical' | 'unknown';
export const BANK_CLASS_LABEL: Record<BankClass, string> = {
  'bank-documented': 'Exige o Bank (documentado pela comunidade)', 'alt-frlg-switch': 'Alternativa: FireRed/LeafGreen (Switch)', 'alt-go': 'Alternativa: Pokémon GO',
  switch: 'Aprendível em jogo de Switch (dados PokéAPI)', historical: 'Só em jogos anteriores (dependência não documentada)', unknown: 'Disponibilidade desconhecida',
};
export type Availability = 'switch' | 'alternative' | 'bank-only' | 'historical' | 'unknown';
export const AVAILABILITY_LABEL: Record<Availability, string> = {
  switch: 'Obtível em Switch', alternative: 'Alternativa documentada (FRLG Switch/GO)', 'bank-only': 'Somente com o Bank', historical: 'Histórica (jogos anteriores)', unknown: 'Desconhecida',
};
export const availabilityOf = (c: BankClass): Availability =>
  c === 'switch' ? 'switch' : c === 'alt-frlg-switch' || c === 'alt-go' ? 'alternative' : c === 'bank-documented' ? 'bank-only' : c === 'historical' ? 'historical' : 'unknown';
/** Urgência: quanto menor, mais urgente (o Bank encerra em 2027-02-26). */
export const URGENCY: Record<BankClass, number> = { 'bank-documented': 0, 'alt-go': 1, 'alt-frlg-switch': 1, historical: 2, unknown: 3, switch: 4 };

/** Grupos de versões (ids PokéAPI) de jogos de Switch ligados ao HOME. Champions (32) fica de fora: sem compatibilidade verificada. */
export const SWITCH_VGS: readonly number[] = [19, 20, 21, 22, 23, 24, 25, 26, 27, 30, 31];

export function bankClassOf(m: Pick<MoveRow, 'vgMask'>, entry: MvEntry | undefined): { cls: BankClass; grade: EvidenceGrade } {
  if (entry) return { cls: entry.bank === 'bank-required' ? 'bank-documented' : entry.bank === 'alt-go' ? 'alt-go' : 'alt-frlg-switch', grade: entry.evidence.grade };
  if (m.vgMask === 0) return { cls: 'unknown', grade: 'unverified' };
  return SWITCH_VGS.some((vg) => hasBit(m.vgMask, vg - 1)) ? { cls: 'switch', grade: 'inferred' } : { cls: 'historical', grade: 'inferred' };
}

export interface MoveView {
  key: string; row: MoveRow; kind: MoveKind; eligibility: Eligibility; bank: BankClass; grade: EvidenceGrade; entry: MvEntry | undefined;
  /** Espécies das rotas documentadas (busca por Pokémon sem baixar learnsets). */
  routeSpecies: string[];
}
export function buildViews(rows: readonly MoveRow[], cat: MvCatalog, registrable: ReadonlyMap<string, boolean> = new Map()): MoveView[] {
  const byMove = new Map(cat.entries.map((e) => [e.move, e]));
  return rows.map((row) => {
    const kind = moveKind(row), entry = byMove.get(row.identifier), b = bankClassOf(row, entry);
    return { key: moveSlug(row.identifier), row, kind, eligibility: eligibilityOf(kind, registrable.get(row.identifier)), bank: b.cls, grade: b.grade, entry, routeSpecies: entry?.routes.map((r) => r.species) ?? [] };
  });
}

// ---------------------------------------------------------------- filtros e ordenação
export type MoveSort = 'urgency' | 'number' | 'name';
export interface MoveFilters {
  query: string; type: number | null; cls: number | null; generation: number | null; vg: number | null; method: number | null;
  availability: Availability | null; grade: EvidenceGrade | 'unverified-group' | null; bank: BankClass | null; eligibility: Eligibility | null;
  status: FillStatus | null; onlyMissing: boolean; sort: MoveSort;
}
export const NO_MOVE_FILTERS: MoveFilters = {
  query: '', type: null, cls: null, generation: null, vg: null, method: null, availability: null, grade: null, bank: null, eligibility: null, status: null, onlyMissing: false, sort: 'urgency',
};
export interface MoveFilterEnv {
  statusOf: (key: string) => FillStatus;
  /** Movimentos aprendidos por espécies que casam com a busca (carregados sob demanda); `null` = nenhuma espécie casou. */
  speciesMoveIds: ReadonlySet<number> | null;
  speciesNameMatches?: (identifier: string, q: string) => boolean;
}
export function filterMoves(list: readonly MoveView[], f: MoveFilters, env: MoveFilterEnv): MoveView[] {
  const q = normalizeText(f.query);
  const out = list.filter((v) => {
    const r = v.row;
    if (f.type !== null && r.typeId !== f.type) return false;
    if (f.cls !== null && r.classId !== f.cls) return false;
    if (f.generation !== null && r.generationId !== f.generation) return false;
    if (f.vg !== null && !hasBit(r.vgMask, f.vg - 1)) return false;
    if (f.method !== null && !hasBit(r.methodMask, f.method - 1)) return false;
    if (f.availability && availabilityOf(v.bank) !== f.availability) return false;
    if (f.bank && v.bank !== f.bank) return false;
    if (f.eligibility && v.eligibility !== f.eligibility) return false;
    if (f.grade && v.grade !== f.grade) return false;
    const st = env.statusOf(v.key);
    if (f.status && st !== f.status) return false;
    if (f.onlyMissing && !isMissingStatus(st)) return false;
    if (q) {
      const byMove = normalizeText(`${r.name} ${r.identifier}`).includes(q);
      const byRoute = v.routeSpecies.some((s) => s.includes(q));
      const bySpecies = env.speciesMoveIds?.has(r.id) ?? false;
      if (!byMove && !byRoute && !bySpecies) return false;
    }
    return true;
  });
  const cmp: Record<MoveSort, (a: MoveView, b: MoveView) => number> = {
    urgency: (a, b) => URGENCY[a.bank] - URGENCY[b.bank] || a.row.id - b.row.id,
    number: (a, b) => a.row.id - b.row.id,
    name: (a, b) => a.row.name.localeCompare(b.row.name, 'en'),
  };
  return out.sort(cmp[f.sort]);
}

// ---------------------------------------------------------------- guia de obtenção
export interface VgInfo { id: number; label: string; generation: number; versions: string[] }
export type RouteTier = 'switch' | '3ds' | 'legacy' | 'other';
/** Jogo representativo por grupo de versões para derivar a dependência do Bank pelas regras de transferência existentes. */
export const VG_REPRESENTATIVE: Record<number, string> = {
  1: 'game:red-vc', 2: 'game:yellow-vc', 3: 'game:gold-vc', 4: 'game:crystal-vc', 5: 'game:ruby', 6: 'game:emerald', 7: 'game:firered', 8: 'game:diamond', 9: 'game:platinum',
  10: 'game:heartgold', 11: 'game:black', 12: 'game:colosseum', 13: 'game:xd', 14: 'game:black-2', 15: 'game:x', 16: 'game:omega-ruby', 17: 'game:sun', 18: 'game:ultra-sun',
  19: 'game:lets-go-pikachu', 20: 'game:sword', 21: 'game:sword', 22: 'game:sword', 23: 'game:brilliant-diamond', 24: 'game:legends-arceus', 25: 'game:scarlet', 26: 'game:scarlet',
  27: 'game:scarlet', 30: 'game:legends-za', 31: 'game:legends-za',
};
export const routeTierOf = (vg: number): RouteTier => (SWITCH_VGS.includes(vg) ? 'switch' : vg >= 15 && vg <= 18 ? '3ds' : vg >= 1 && vg <= 14 ? 'legacy' : 'other');

export type MovesetOnTransfer = 'preserved' | 'replaced' | 'replaced-change-moves' | 'unknown';
export interface MovesetInfo { mode: MovesetOnTransfer; text: string; grade: EvidenceGrade }
/** Moveset resultante ao entrar no HOME/jogo, por grupo de versões de ORIGEM do aprendizado. Sem regra documentada ⇒ `unknown` (nunca presume preservação). */
export function movesetFor(vg: number, cat: MvCatalog): MovesetInfo {
  const byId = new Map(cat.movesets.map((m) => [m.id, m]));
  const pick = (id: string): MovesetInfo => { const m = byId.get(id)!; return { mode: m.mode, text: m.text, grade: m.evidence.grade }; };
  if (vg === 20) return pick('sword-shield');
  if (vg === 23) return pick('bdsp');
  return { mode: 'unknown', text: 'Preservação do moveset não documentada para este jogo; não presumida.', grade: 'unverified' };
}
export const movesetForRoute = (source: MvRoute['source'], cat: MvCatalog): MovesetInfo => {
  const m = cat.movesets.find((x) => x.id === source)!;
  return { mode: m.mode, text: m.text, grade: m.evidence.grade };
};

/** Linha do guia: aprendizado em um grupo de versões por um Pokémon (variedade). */
export interface LearnOption { pokemonId: number; vg: number; method: number; level: number | null }
export type LearnShardMove = Record<string, Record<string, (number | [number, number])[]>>;
export function learnOptions(shard: LearnShardMove | undefined, levelUpMethod: number): LearnOption[] {
  const out: LearnOption[] = [];
  for (const [vg, byMethod] of Object.entries(shard ?? {})) {
    for (const [method, list] of Object.entries(byMethod)) {
      for (const e of list) out.push(Array.isArray(e) ? { pokemonId: e[0], vg: Number(vg), method: Number(method), level: e[1] } : { pokemonId: e, vg: Number(vg), method: Number(method), level: Number(method) === levelUpMethod ? 0 : null });
    }
  }
  return out;
}

/**
 * Os quatro movimentos de level-up mais recentes no nível `level` (regra documentada para FRLG Switch/GO → HOME). Entrada: lista
 * `[moveId, nível]` do grupo de versões de referência (Sword/Shield, ou Ultra Sun/Ultra Moon se a espécie não existir em SwSh).
 * Verificação cruzada apenas: o resultado do jogo real pode divergir dos dados da PokéAPI.
 */
export function recentLevelUpMoves(levelUp: readonly (readonly [number, number])[], level: number, count = 4): number[] {
  const learned = levelUp.map((e, i) => ({ move: e[0], level: e[1], i })).filter((e) => e.level <= level);
  const seen = new Set<number>();
  const out: number[] = [];
  for (const e of learned.sort((a, b) => b.level - a.level || b.i - a.i)) {
    if (seen.has(e.move)) continue;
    seen.add(e.move); out.push(e.move);
    if (out.length === count) break;
  }
  return out;
}
/** Faixa de níveis em que `moveId` permanece entre os `count` mais recentes (verificação cruzada com a faixa documentada). */
export function recentWindow(levelUp: readonly (readonly [number, number])[], moveId: number, count = 4, maxLevel = 100): [number, number] | null {
  let lo: number | null = null, hi = 0;
  for (let l = 1; l <= maxLevel; l++) if (recentLevelUpMoves(levelUp, l, count).includes(moveId)) { lo ??= l; hi = l; }
  return lo === null ? null : [lo, hi];
}

/**
 * Preparação para agrupar até 4 movimentos em um mesmo exemplar (não usado na interface ainda): dado, por movimento, o conjunto de
 * "opções de exemplar" compatíveis (ex.: `especie|grupoDeVersões`), forma grupos gulosos de até `max` movimentos com opção em comum.
 */
export function planMoveGroups(options: ReadonlyMap<string, ReadonlySet<string>>, max = 4): { moves: string[]; option: string }[] {
  const left = new Set(options.keys());
  const groups: { moves: string[]; option: string }[] = [];
  while (left.size) {
    const tally = new Map<string, string[]>();
    for (const m of left) for (const o of options.get(m)!) tally.set(o, [...(tally.get(o) ?? []), m]);
    let best: [string, string[]] | null = null;
    for (const e of [...tally].sort((a, b) => a[0].localeCompare(b[0]))) if (!best || e[1].length > best[1].length) best = e;
    if (!best) { for (const m of left) groups.push({ moves: [m], option: '' }); break; }
    const take = best[1].sort().slice(0, max);
    groups.push({ moves: take, option: best[0] });
    take.forEach((m) => left.delete(m));
  }
  return groups;
}
