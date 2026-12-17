import { allRules } from '../catalog/templates';
import type { Availability, BankDependency, Catalog, EvidenceGrade, TransferRule } from '../catalog/schema';
import { evaluateRoute, type SpecimenInput, type Verdict } from './transfer';
import { breedingFor, type BreedingIndex, type VersionPresence } from './breeding';

/** Visão mínima dos dados IMPORTADOS necessária à geração (mantém o domínio puro e desacoplado do formato dos shards). */
export interface SpeciesInfo { id: number; identifier: string; generationId: number; evolvesFromId: number | null }
export interface VersionInfo { id: number; identifier: string; generationId: number; regionIds: number[] }
export interface ImportedView {
  versions: readonly VersionInfo[];
  /** geração → id da região principal */
  generationRegion: ReadonlyMap<number, number>;
  species: readonly SpeciesInfo[];
  /** espécie → identificador de versão → identificadores de métodos de encontro (ausência ≠ impossibilidade) */
  encounterMethods(speciesId: number): ReadonlyMap<string, readonly string[]>;
  /** Reprodução (Tarefa 015): índice de linhagens/grupos de ovos e presença por versão. Ausente ⇒ nenhum candidato por reprodução. */
  breeding?: { index: BreedingIndex; presence(versionIdentifier: string): VersionPresence; versionGroupOf(versionIdentifier: string): number; /** espécies com forma regional (o ovo segue a forma da mãe) */ hasRegionalForm?(speciesIdentifier: string): boolean };
}

export type RouteStatus =
  | 'rule-backed' // todos os saltos têm regra com evidência utilizável
  | 'rule-unverified' // existe salto cuja regra não está verificada
  | 'gap' // nenhuma regra conhecida leva ao HOME (não implica impossibilidade)
  | 'blocked'; // restrição documentada impede a rota

export interface Candidate {
  speciesId: string;
  /** Origem registrada resultante (`game:` do catálogo, `version:` só importado, ou `unknown`). */
  origin: string;
  originInCatalog: boolean;
  start: string;
  acquisition: 'encounter' | 'evolution' | 'complementary' | 'breeding';
  viaSpeciesId?: string;
  methods: string[];
  routeStatus: RouteStatus;
  hops: string[];
  verdict: Verdict;
  /** Fatos do exemplar ainda necessários para decidir a elegibilidade. */
  pendingFacts: string[];
  reasons: string[];
  /** Qualidade da evidência: complementar = a do caminho; motor = `inferred`. */
  grade: EvidenceGrade;
  provenance: 'engine-inferred' | 'complementary';
  availability: Availability | 'unknown';
  bankDependency: BankDependency;
  notes: string[];
  pathId?: string;
  rank: number;
}

type RouteInfo = Pick<Candidate, 'origin' | 'originInCatalog' | 'start' | 'routeStatus' | 'hops' | 'verdict' | 'pendingFacts' | 'reasons' | 'bankDependency'>;

const HOME = 'service:home';
const MAX_HOPS = 10;

/** Arestas por (de, para): regras genéricas têm precedência sobre regras de caso (`scope: 'case'`). */
export function graphRules(catalog: Catalog): Map<string, TransferRule[]> {
  const byEdge = new Map<string, TransferRule[]>();
  for (const r of allRules(catalog)) byEdge.set(`${r.from}>${r.to}`, [...(byEdge.get(`${r.from}>${r.to}`) ?? []), r]);
  const adj = new Map<string, TransferRule[]>();
  for (const rules of byEdge.values()) {
    const generic = rules.filter((r) => r.scope !== 'case');
    for (const r of (generic.length ? generic : rules).sort((a, b) => (a.id < b.id ? -1 : 1))) adj.set(r.from, [...(adj.get(r.from) ?? []), r]);
  }
  return adj;
}

/** Menor caminho (em saltos) de `from` a cada nó alcançável; desempate determinístico por id de regra. */
function shortestPaths(adj: Map<string, TransferRule[]>, from: string): Map<string, TransferRule[]> {
  const paths = new Map<string, TransferRule[]>([[from, []]]);
  let frontier = [from];
  while (frontier.length && frontier.length < 1000) {
    const next: string[] = [];
    for (const n of frontier) {
      for (const r of adj.get(n) ?? []) {
        if (paths.has(r.to)) continue;
        paths.set(r.to, [...paths.get(n)!, r]);
        next.push(r.to);
      }
    }
    frontier = next;
  }
  return paths;
}

const pendingOf = (reasons: { code: string }[]) =>
  [...new Set(reasons.filter((r) => r.code.startsWith('missing-fact:')).map((r) => r.code.slice(13)))].sort();

export interface GenerateOptions { catalog: Catalog }

/**
 * Candidatos de obtenção por espécie (identificador PokéAPI → candidatos ordenados).
 * - Origem: encontros importados (+ evolução herdada, inferida) e caminhos complementares verificados.
 * - Rotas: busca no grafo de regras (genéricas e por modelo); descobre rotas indiretas (ex.: captura em Gen II → Time Capsule → Gen I).
 * - Nunca presume legalidade: fatos do exemplar ausentes ⇒ `pendingFacts`; sem regra ⇒ `gap`.
 * - Ausência de encontro NÃO vira impossibilidade: a espécie simplesmente fica sem candidatos de motor.
 */
export function generateCandidates({ catalog }: GenerateOptions, view: ImportedView): Map<string, Candidate[]> {
  const adj = graphRules(catalog);
  const gameIds = new Set(catalog.games.map((g) => g.id));
  const gameGen = new Map(catalog.games.map((g) => [g.id, g.generation ?? 99]));
  const versionByIdent = new Map(view.versions.map((v) => [v.identifier, v]));
  const pathCache = new Map<string, Map<string, TransferRule[]>>();
  const homeFrom = new Map<string, TransferRule[] | null>();
  const ruleSpecies = new Set<string>(); // espécies citadas em condições ⇒ chave de cache própria
  for (const r of allRules(catalog)) for (const c of r.conditions) {
    if ('speciesIds' in c) c.speciesIds.forEach((s) => ruleSpecies.add(s));
    if ('appliesTo' in c && c.appliesTo) c.appliesTo.forEach((s) => ruleSpecies.add(s));
  }
  const toHome = (node: string): TransferRule[] | null => {
    if (!homeFrom.has(node)) homeFrom.set(node, shortestPaths(adj, node).get(HOME) ?? null);
    return homeFrom.get(node)!;
  };
  const from = (node: string) => {
    if (!pathCache.has(node)) pathCache.set(node, shortestPaths(adj, node));
    return pathCache.get(node)!;
  };

  const originRef = (gameId: string, ident: string) => (gameIds.has(gameId) ? { id: gameId, inCatalog: true } : { id: `version:${ident}`, inCatalog: false });

  const routeCache = new Map<string, RouteInfo[]>();
  /** Rotas do nó inicial ao HOME para uma espécie (resultado depende só da geração e de regras que citam a espécie). */
  const routesFor = (start: string, sp: SpeciesInfo, startIdent: string): RouteInfo[] => {
    const spId = `species:${sp.identifier}`;
    const key = `${start}|${sp.generationId}|${ruleSpecies.has(spId) ? spId : '*'}`;
    const cached = routeCache.get(key);
    if (cached) return cached;
    const specimen: SpecimenInput = { speciesId: spId, introGeneration: sp.generationId };
    const out: RouteInfo[] = [];
    const reach = from(start);
    const seen = new Set<string>();
    let blocked: { hops: string[]; reasons: string[] } | undefined;
    for (const [node, head] of [...reach].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const tail = toHome(node);
      if (!tail) continue;
      const rules = [...head, ...tail];
      if (rules.length > MAX_HOPS || rules.length === 0) continue;
      const hops = rules.map((r) => r.id);
      if (seen.has(hops.join())) continue;
      seen.add(hops.join());
      const res = evaluateRoute(rules, specimen);
      const reasons = res.hops.flatMap((h) => h.reasons);
      if (res.verdict === 'denied') { blocked ??= { hops, reasons: reasons.filter((r) => !r.code.startsWith('missing')).map((r) => r.code) }; continue; }
      const origin = originRef(res.resulting.recordedOriginGameId ?? start, startIdent);
      out.push({
        origin: origin.id, originInCatalog: origin.inCatalog, start: originRef(start, startIdent).id, routeStatus: reasons.some((r) => r.code === 'rule-not-verified') ? 'rule-unverified' : 'rule-backed',
        hops, verdict: res.verdict, pendingFacts: pendingOf(reasons), reasons: [...new Set(reasons.map((r) => r.code))].sort(), bankDependency: res.bankDependency,
      });
    }
    // Mantém a rota mais curta por origem registrada.
    const best = new Map<string, RouteInfo>();
    for (const c of out.sort((a, b) => a.hops.length - b.hops.length || (a.hops.join() < b.hops.join() ? -1 : 1))) if (!best.has(c.origin)) best.set(c.origin, c);
    let result: RouteInfo[] = [...best.values()];
    if (result.length === 0) {
      const o = originRef(start, startIdent);
      result = [{ origin: o.id, originInCatalog: o.inCatalog, start: o.id, routeStatus: blocked ? 'blocked' : 'gap', hops: blocked?.hops ?? [], verdict: blocked ? 'denied' : 'unverified', pendingFacts: [], reasons: blocked?.reasons ?? ['no-known-route'], bankDependency: 'unknown' }];
    }
    routeCache.set(key, result);
    return result;
  };

  const complementary = new Map<string, typeof catalog.paths>();
  const formSpecies = new Map(catalog.forms.map((f) => [f.id, f.speciesId]));
  for (const p of catalog.paths) {
    const sid = p.subjectId.startsWith('form:') ? formSpecies.get(p.subjectId) : p.subjectId.startsWith('species:') ? p.subjectId : undefined;
    if (sid) complementary.set(sid, [...(complementary.get(sid) ?? []), p]);
  }
  const methods = new Map(catalog.methods.map((m) => [m.id, m]));
  const rulesById = new Map(allRules(catalog).map((r) => [r.id, r]));
  const speciesById = new Map(view.species.map((s) => [s.id, s]));

  const result = new Map<string, Candidate[]>();
  const direct = new Map<number, Candidate[]>();
  const build = (sp: SpeciesInfo): Candidate[] => {
    const memo = direct.get(sp.id);
    if (memo) return memo;
    const spId = `species:${sp.identifier}`;
    const list: Candidate[] = [];
    // 1) encontros importados → origens por rota
    for (const [ident, methodList] of view.encounterMethods(sp.id)) {
      const starts = [`game:${ident}`, `game:${ident}-vc`].filter((g) => gameIds.has(g) || g === `game:${ident}`);
      for (const start of starts) {
        const isVc = start.endsWith('-vc');
        for (const r of routesFor(start, sp, ident)) {
          list.push({
            ...r, speciesId: spId, acquisition: 'encounter', methods: [...methodList], grade: 'inferred', provenance: 'engine-inferred', availability: 'unknown', rank: 0,
            notes: isVc ? ['encounter-assumed-same-as-cartridge'] : [],
          });
        }
      }
    }
    // 1b) reprodução (cenário único: ovo produzido, recebido e chocado pelo mesmo treinador no mesmo jogo ⇒ origem = esse jogo, OT próprio).
    //     Outros cenários (ovo recebido/trocado, outro treinador, outro jogo) NÃO são modelados e ficam condicionais (`breeding-other-scenarios-conditional`).
    if (view.breeding) {
      const b = view.breeding;
      for (const v of view.versions) {
        if (!b.index.hasBreeding(b.versionGroupOf(v.identifier)) || view.encounterMethods(sp.id).has(v.identifier)) continue;
        const verdict = breedingFor(b.index, sp.identifier, b.presence(v.identifier), v.generationId);
        if (!verdict.ok) continue;
        const starts = [`game:${v.identifier}`, `game:${v.identifier}-vc`].filter((g) => gameIds.has(g) || g === `game:${v.identifier}`);
        for (const start of starts) {
          for (const r of routesFor(start, sp, v.identifier)) {
            list.push({
              ...r, speciesId: spId, acquisition: 'breeding', methods: ['breeding'], grade: 'inferred', provenance: 'engine-inferred', availability: 'unknown', rank: 0,
              notes: [`breeding-via-${verdict.via}`, 'breeding-scenario-same-game-same-trainer', 'breeding-other-scenarios-conditional', 'breeding-exceptions-partly-modeled', 'breeding-inheritance-not-origin', ...verdict.requires.map((q) => `breeding-requires-${q}`), ...verdict.conditions.map((c) => `breeding-${c}`),
                ...(b.hasRegionalForm?.(sp.identifier) ? ['breeding-regional-form-follows-mother'] : []), ...(start.endsWith('-vc') ? ['encounter-assumed-same-as-cartridge'] : [])].sort(),
            });
          }
        }
      }
    }
    // 2) complementares verificados (têm precedência sobre o motor para a mesma origem e início)
    for (const p of complementary.get(spId) ?? []) {
      const rules = p.hopRuleIds.map((id) => rulesById.get(id)).filter((r): r is TransferRule => !!r);
      const method = p.methodId ? methods.get(p.methodId) : undefined;
      const res = evaluateRoute(rules, { speciesId: spId, introGeneration: sp.generationId });
      const reasons = res.hops.flatMap((h) => h.reasons);
      const start = method?.gameId ?? rules[0]?.from ?? p.recordedOriginGameId ?? 'unknown';
      const origin = p.recordedOriginGameId ?? 'unknown';
      const idx = list.findIndex((c) => c.origin === origin && c.start === start && c.provenance === 'engine-inferred');
      if (idx >= 0) list.splice(idx, 1);
      list.push({
        speciesId: spId, origin, originInCatalog: origin !== 'unknown', start, acquisition: 'complementary', methods: method ? [method.kind] : [],
        routeStatus: res.verdict === 'denied' ? 'blocked' : rules.length === 0 ? 'gap' : reasons.some((r) => r.code === 'rule-not-verified') ? 'rule-unverified' : 'rule-backed',
        hops: p.hopRuleIds, verdict: res.verdict, pendingFacts: pendingOf(reasons), reasons: [...new Set(reasons.map((r) => r.code))].sort(),
        grade: p.evidence.grade, provenance: 'complementary', availability: p.availability.status, bankDependency: res.bankDependency, notes: [], pathId: p.id, rank: 0,
      });
    }
    direct.set(sp.id, list);
    return list;
  };

  const finalFor = (sp: SpeciesInfo, depth = 0): Candidate[] => {
    const own = build(sp);
    const pre = sp.evolvesFromId !== null && depth < 8 ? speciesById.get(sp.evolvesFromId) : undefined;
    if (!pre) return own;
    const seen = new Set(own.map((c) => `${c.origin}|${c.hops.join()}`));
    const inherited: Candidate[] = [];
    for (const c of finalFor(pre, depth + 1)) {
      if (seen.has(`${c.origin}|${c.hops.join()}`)) continue;
      inherited.push({ ...c, speciesId: `species:${sp.identifier}`, acquisition: 'evolution', viaSpeciesId: c.viaSpeciesId ?? `species:${pre.identifier}`, provenance: 'engine-inferred', grade: 'inferred', pathId: undefined as never, notes: [...new Set([...c.notes, 'evolution-inherits-origin-inferred'])].sort() });
    }
    for (const c of inherited) if (c.pathId === undefined) delete (c as { pathId?: string }).pathId;
    return [...own, ...inherited];
  };

  const rankKey = (c: Candidate, sp: SpeciesInfo): (number | string)[] => {
    const ident = c.origin.replace(/^(game|version):/, '').replace(/-vc$/, '');
    const v = versionByIdent.get(ident);
    const gen = c.origin.startsWith('game:') && gameGen.has(c.origin) ? gameGen.get(c.origin)! : (v?.generationId ?? 99);
    const introRegion = view.generationRegion.get(sp.generationId);
    const regionMiss = v && introRegion !== undefined && v.regionIds.includes(introRegion) ? 0 : 1;
    // Tier de rota: verificada (0) → não verificada (1) → sem regra (2) → bloqueada/impossível (3).
    const tier = c.routeStatus === 'blocked' || c.availability === 'impossible' ? 3 : c.routeStatus === 'gap' ? 2 : c.routeStatus === 'rule-unverified' ? 1 : 0;
    // D-025: a origem preferencial é HISTÓRICA (geração/região de introdução). Cobertura de regras de rota (tier) só desempata depois; apenas 'impossível/bloqueada' vai ao fim.
    return [tier === 3 ? 1 : 0, gen, regionMiss, v?.id ?? 1000, tier, c.hops.length, c.start, c.origin, c.acquisition];
  };
  for (const sp of view.species) {
    const cands = finalFor(sp).map((c) => ({ ...c }));
    cands.sort((a, b) => {
      const ka = rankKey(a, sp), kb = rankKey(b, sp);
      for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i]! < kb[i]! ? -1 : 1;
      return 0;
    });
    cands.forEach((c, i) => { c.rank = i + 1; });
    result.set(sp.identifier, cands);
  }
  return result;
}
