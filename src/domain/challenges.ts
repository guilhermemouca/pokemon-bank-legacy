import { fold } from './text';
import type { BankDependency, EvidenceGrade, Requirement, TransferRule } from '../catalog/schema';
import type { HcChallenge } from '../catalog/hc';
import type { Goal, PersonalAction, Registration } from '../progress/schema';
import { evaluateRequirement, requirementProgress, type ReqResult, type ReqStatus } from './registration';
import { combineBankDependency } from './transfer';
import { isMissing, weakestGrade } from './evidence';

/**
 * HOME Challenges — domínio puro (Tarefa 008). Separa TRÊS coisas:
 *  1. possuir (objetivo da Living Dex obtido/transferido/registrado, com a origem declarada);
 *  2. satisfazer o requisito (objetivo REGISTRADO no HOME, com a origem EXATA pedida pelo desafio);
 *  3. concluir a conquista (confirmação manual do usuário, por nível, depois de ver a conclusão no HOME).
 * Não aplica equivalências personalizadas (grupos/Orre≈Hoenn) nem exigências de OT próprio: o requisito oficial usa o jogo exato.
 */

// ---------------------------------------------------------------- origem exata

/** `game:x`/`version:x` → `game:x`. Grupos e origens desconhecidas não são exatas ⇒ `undefined` (nunca satisfazem origem). */
export function exactGameOf(origin: string | undefined): string | undefined {
  const m = origin && /^(?:game|version):([a-z0-9-]+)$/.exec(origin);
  return m ? `game:${m[1]}` : undefined;
}

// ---------------------------------------------------------------- contextos de avaliação

/** Visão mínima de um objetivo da Living Dex (progress `Goal`), por espécie. */
export type DexGoal = Pick<Goal, 'subjectId' | 'state' | 'obtainedOriginId' | 'transferRouteRuleIds'>;
const POSSESSED = new Set(['obtained', 'transferred', 'registration_confirmed']);
const T0 = '1970-01-01T00:00:00Z';

export interface EvalContexts {
  /** Registros VIRTUAIS por posse declarada (obtained/transferred/registrado). Não persistidos. */
  possession: { registrations: Registration[]; personalActions: readonly PersonalAction[] };
  /** Registros VIRTUAIS por registro declarado no HOME (`registration_confirmed`) + registros persistidos. */
  registered: { registrations: Registration[]; personalActions: readonly PersonalAction[] };
}

export function buildContexts(
  goals: Iterable<DexGoal>, ruleOf: (id: string) => Pick<TransferRule, 'via'> | undefined,
  personalActions: readonly PersonalAction[] = [], persisted: readonly Registration[] = [],
): EvalContexts {
  const possession: Registration[] = [], registered: Registration[] = [...persisted];
  let n = 0;
  for (const g of goals) {
    if (!POSSESSED.has(g.state)) continue;
    const game = exactGameOf(g.obtainedOriginId);
    const vias = new Set((g.transferRouteRuleIds ?? []).map((r) => ruleOf(r)?.via).filter((v): v is string => !!v));
    const base = { kind: 'dex' as const, subjectId: g.subjectId, declaredAt: T0, ...(game ? { originGameId: game } : {}) };
    for (const via of vias.size ? [...vias, undefined] : [undefined]) {
      const rec = { ...base, id: `registration:virtual-${n++}`, ...(via ? { viaServiceId: via } : {}) } as Registration;
      possession.push(rec);
      if (g.state === 'registration_confirmed') registered.push(rec);
    }
  }
  return { possession: { registrations: possession, personalActions }, registered: { registrations: registered, personalActions } };
}

// ---------------------------------------------------------------- folhas (requisitos individuais)

export interface LeafDetail {
  requirement: Exclude<Requirement, { kind: 'all' | 'any' }>;
  /** Posse declarada com a origem exata pedida. */
  possessed: ReqStatus;
  /** Registrado no HOME (declarado) com a origem exata pedida. */
  registered: ReqStatus;
}

export function leavesOf(req: Requirement, ctx: EvalContexts): LeafDetail[] {
  if (req.kind === 'all' || req.kind === 'any') return req.items.flatMap((i) => leavesOf(i, ctx));
  return [{ requirement: req, possessed: evaluateRequirement(req, ctx.possession).status, registered: evaluateRequirement(req, ctx.registered).status }];
}

export interface ChallengeEvaluation {
  possession: ReqResult;
  registered: ReqResult;
  /** Folhas registradas / total (progresso parcial do requisito combinado). */
  progress: { done: number; total: number };
  possessionProgress: { done: number; total: number };
}

export function evaluateChallenge(ch: Pick<HcChallenge, 'requirement'>, ctx: EvalContexts): ChallengeEvaluation {
  const possession = evaluateRequirement(ch.requirement, ctx.possession);
  const registered = evaluateRequirement(ch.requirement, ctx.registered);
  return { possession, registered, progress: requirementProgress(registered), possessionProgress: requirementProgress(possession) };
}

// ---------------------------------------------------------------- conclusão (confirmação manual por nível)

export const tiersOf = (ch: Pick<HcChallenge, 'levels'>): number[] => (ch.levels.length ? ch.levels.map((l) => l.tier) : [1]);
export type Completion = 'pending' | 'partial' | 'completed';
export function completionOf(ch: Pick<HcChallenge, 'levels'>, confirmed: ReadonlySet<number>): Completion {
  const tiers = tiersOf(ch), done = tiers.filter((t) => confirmed.has(t)).length;
  return done === 0 ? 'pending' : done === tiers.length ? 'completed' : 'partial';
}

export interface Progress { done: number; total: number }
/** Progresso por unidade (nível). Um desafio de 3 níveis vale 3 unidades. */
export function progressOf(list: readonly HcChallenge[], confirmedOf: (id: string) => ReadonlySet<number>): Progress {
  let done = 0, total = 0;
  for (const c of list) { const conf = confirmedOf(c.id); for (const t of tiersOf(c)) { total++; if (conf.has(t)) done++; } }
  return { done, total };
}
export function progressBy<K extends string>(list: readonly HcChallenge[], key: (c: HcChallenge) => K, confirmedOf: (id: string) => ReadonlySet<number>): Map<K, Progress> {
  const groups = new Map<K, HcChallenge[]>();
  for (const c of list) { const k = key(c); groups.set(k, [...(groups.get(k) ?? []), c]); }
  return new Map([...groups].map(([k, v]) => [k, progressOf(v, confirmedOf)]));
}

// ---------------------------------------------------------------- ciclo de vida e disponibilidade

export type Lifecycle = 'active' | 'legacy' | 'hidden' | 'unavailable' | 'unverified';
export const lifecycleOf = (ch: Pick<HcChallenge, 'status'>): Lifecycle => (isMissing(ch.status) ? 'unverified' : ch.status.value);

export type Availability = 'open' | 'open-until-deadline' | 'closed' | 'unknown';
export interface ActionDeadlines { [actionId: string]: string | undefined }

function actionLeaves(req: Requirement): string[] {
  if (req.kind === 'action') return [req.actionId];
  if (req.kind === 'all' || req.kind === 'any') return req.items.flatMap(actionLeaves);
  return [];
}
/**
 * Disponibilidade de uma ação direta com prazo (Bank). Oculto/legacy NÃO significam impossível; só um prazo declarado vencido
 * e não cumprido encerra. Sem ação com prazo: `unknown` (não se infere indisponibilidade).
 */
export function availabilityOf(ch: Pick<HcChallenge, 'requirement'>, deadlines: ActionDeadlines, actionDone: (id: string) => boolean, now: Date): Availability {
  const acts = actionLeaves(ch.requirement);
  if (!acts.length) return 'unknown';
  if (acts.every(actionDone)) return 'open';
  const ds = acts.map((a) => deadlines[a]).filter((d): d is string => !!d);
  if (!ds.length) return 'unknown';
  return ds.some((d) => new Date(d).getTime() <= now.getTime()) ? 'closed' : 'open-until-deadline';
}

// ---------------------------------------------------------------- Bank: dependência e continuidade

export function gamesOf(req: Requirement): string[] {
  if (req.kind === 'all' || req.kind === 'any') return [...new Set(req.items.flatMap(gamesOf))];
  return req.kind === 'registered' ? req.originGameIds ?? [] : [];
}
export function speciesOf(req: Requirement): string[] {
  if (req.kind === 'all' || req.kind === 'any') return [...new Set(req.items.flatMap(speciesOf))];
  return req.kind === 'registered' ? [req.subjectId] : [];
}

const RANKDEP: Record<BankDependency, number> = { none: 0, optional: 1, unknown: 2, required: 3 };
export interface RouteBank { dependency: BankDependency; grade: EvidenceGrade }

/** Menor dependência do Bank entre as rotas conhecidas de um jogo até o HOME (DFS limitado; regras `case` ignoradas). */
export function bankRouteOf(game: string, rules: readonly TransferRule[], target = 'service:home', maxHops = 8): RouteBank {
  const out = new Map<string, TransferRule[]>();
  for (const r of rules) if ((r.scope ?? 'generic') === 'generic') out.set(r.from, [...(out.get(r.from) ?? []), r]);
  let best: RouteBank | null = null;
  const dfs = (node: string, path: TransferRule[], seen: Set<string>) => {
    if (node === target) {
      const dep = combineBankDependency(path.map((p) => p.bankDependency));
      const grade = weakestGrade(path.map((p) => p.evidence.grade));
      if (!best || RANKDEP[dep] < RANKDEP[best.dependency]) best = { dependency: dep, grade };
      return;
    }
    if (path.length >= maxHops) return;
    for (const r of out.get(node) ?? []) {
      if (seen.has(r.to)) continue;
      seen.add(r.to); path.push(r);
      dfs(r.to, path, seen);
      path.pop(); seen.delete(r.to);
    }
  };
  dfs(game, [], new Set([game]));
  return best ?? { dependency: 'unknown', grade: 'unverified' };
}

export type Continuity = 'direct-bank-action' | 'existing-specimens' | 'independent' | 'unknown';
export interface BankInfo {
  dependency: BankDependency;
  continuity: Continuity;
  /** `declared` = dado do catálogo com evidência; `derived` = hipótese calculada das regras de transferência. */
  basis: 'declared' | 'derived' | 'none';
  grade: EvidenceGrade | null;
}

export function bankInfoOf(ch: HcChallenge, rules: readonly TransferRule[], bankActionIds: ReadonlySet<string> = new Set(['action:bank-to-home-transfer'])): BankInfo {
  const declared = ch.bankContinuity && !isMissing(ch.bankContinuity) ? ch.bankContinuity : null;
  const acts = actionLeaves(ch.requirement);
  const games = gamesOf(ch.requirement);
  const deps = games.map((g) => bankRouteOf(g, rules));
  const dependency: BankDependency = acts.some((a) => bankActionIds.has(a)) ? 'required' : games.length ? (deps.every((d) => d.dependency === 'none') ? 'none' : deps.some((d) => d.dependency === 'required') ? 'required' : 'unknown') : 'unknown';
  if (declared) return { dependency, continuity: declared.value, basis: 'declared', grade: declared.evidence.grade };
  if (acts.some((a) => bankActionIds.has(a))) return { dependency, continuity: 'direct-bank-action', basis: 'derived', grade: 'inferred' };
  if (!games.length) return { dependency, continuity: 'unknown', basis: 'none', grade: null };
  return { dependency, continuity: dependency === 'required' ? 'existing-specimens' : dependency === 'none' ? 'independent' : 'unknown', basis: 'derived', grade: weakestGrade(deps.map((d) => d.grade)) };
}

// ---------------------------------------------------------------- filtros

export interface HcFilters {
  query: string; generation: number | null; game: string | null; category: string | null; section: string | null;
  lifecycle: Lifecycle | null; completion: Completion | null; continuity: Continuity | null;
}
export const NO_FILTERS: HcFilters = { query: '', generation: null, game: null, category: null, section: null, lifecycle: null, completion: null, continuity: null };
export const normalizeText = fold;

/** Recorte "Só Bank": pede a ação no Bank ou Pokémon que só chegam ao HOME por ele. */
export const challengeNeedsBank = (b: BankInfo) => b.continuity === 'direct-bank-action' || b.continuity === 'existing-specimens';

export interface FilterEnv {
  gameGeneration: (gameId: string) => number | undefined;
  speciesName: (subjectId: string) => string;
  confirmedOf: (id: string) => ReadonlySet<number>;
  bank: (c: HcChallenge) => BankInfo;
}
export function filterChallenges(list: readonly HcChallenge[], f: HcFilters, env: FilterEnv): HcChallenge[] {
  const q = normalizeText(f.query);
  return list.filter((c) => {
    if (f.section && c.section !== f.section) return false;
    if (f.category && c.category !== f.category) return false;
    if (f.lifecycle && lifecycleOf(c) !== f.lifecycle) return false;
    if (f.completion && completionOf(c, env.confirmedOf(c.id)) !== f.completion) return false;
    const games = gamesOf(c.requirement);
    if (f.game && !games.includes(f.game)) return false;
    if (f.generation !== null && !games.some((g) => env.gameGeneration(g) === f.generation)) return false;
    if (f.continuity && env.bank(c).continuity !== f.continuity) return false;
    if (q) {
      const hay = normalizeText([c.label, c.taskText, ...speciesOf(c.requirement).map(env.speciesName), ...(c.linkSubjectIds ?? []).map(env.speciesName)].join(' '));
      if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
    }
    return true;
  });
}
