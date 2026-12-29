import { plural } from '../domain/text';
import type { AppCtx } from '../app/context';
import { loadEncounters, loadLocations, loadOrigins, loadSeed, type Bootstrap } from '../data/catalog';
import { decodeCandidates, encounterLines, originLabel, originVersionIdentifier, prettify, versionNameMap } from '../data/origins-view';
import { buildGuide, isWildLine, sortGuide, bestChance, type GuideEntry } from '../domain/guide';
import { groupOf, groupById } from '../domain/origin-equivalence';
import { exactGameOf } from '../domain/challenges';
import { methodById, type MethodDef } from '../catalog/acquisition-methods';
import { OT_OUTCOME_LABEL } from '../domain/ot';
import { isExecutableNow } from '../progress/method-visibility';
import type { BankDep, EncounterInfo, MethodStatus, Opportunity, RouteInfo } from '../domain/planner';

/**
 * Resolução de rotas do Capture Planner. Reutiliza o guia de obtenção existente (`buildGuide`): a origem exigida pelas restrições
 * do plano filtra as rotas; nada é inventado. Rotas só são calculadas para as espécies do plano e os shards são lidos por espécie
 * (cache existente de `loadOrigins`); encontros (local/nível/chance) só sob demanda.
 */
type Seed = Awaited<ReturnType<typeof loadSeed>>;
export interface RouteEnv { app: AppCtx; bootstrap: Bootstrap; seed: Seed; label: (origin: string) => string }

export async function makeRouteEnv(app: AppCtx, bootstrap: Bootstrap): Promise<RouteEnv> {
  const seed = await loadSeed();
  const names = versionNameMap(bootstrap.core);
  return { app, bootstrap, seed, label: (o) => (o.startsWith('group:') ? groupById(o)?.label ?? o : originLabel(o, names)) };
}

const bankDep = (b: string): BankDep => (b === 'required' || b === 'optional' || b === 'none' ? b : 'unknown');

function statusOfEntry(e: GuideEntry): MethodStatus {
  const defs = e.methodIds.map(methodById).filter((m): m is MethodDef => !!m);
  if (e.historical || e.availability === 'event-ended' || e.availability === 'impossible') return 'historical';
  if (e.routeStatus === 'gap' || e.routeStatus === 'blocked' || e.routeStatus === 'rule-unverified') return 'unverified';
  if (defs.some((m) => m.availability === 'unknown') && !defs.every(isExecutableNow)) return 'unverified';
  if (defs.some((m) => m.availability === 'conditional') || e.category === 'trade' || e.category === 'event' || e.category === 'distribution') return 'conditional';
  return defs.every(isExecutableNow) ? 'available' : 'unverified';
}

const STATUS_RANK: Record<MethodStatus, number> = { available: 0, conditional: 1, unverified: 2, future: 3, historical: 4 };

export function pickRoute(opp: Opportunity, entries: readonly GuideEntry[], env: RouteEnv, desiredLabel: string): { info: RouteInfo; entry: GuideEntry | null } {
  const prefs = env.app.methodPrefs;
  const games = opp.need.origin?.games;
  // origem EXATA (HOME Challenges): só rotas que resultam exatamente no jogo pedido; nunca por equivalência de grupo
  const exact = games ? entries.filter((e) => e.receivers.some((r) => games.includes(exactGameOf(r) ?? r))) : entries;
  const sorted = sortGuide(exact, prefs.sort, { prioritizeOwned: true, preferOwnOt: prefs.preferOwnOt });
  const withStatus = sorted.map((e) => ({ e, s: statusOfEntry(e) }));
  withStatus.sort((a, b) => STATUS_RANK[a.s] - STATUS_RANK[b.s]); // estável: dentro do mesmo status, mantém a ordem do guia
  const best = withStatus[0];
  if (!best) {
    return { entry: null, info: { status: 'none-found', message: entries.length ? `Nenhuma rota do guia resulta exatamente em ${desiredLabel}.` : `O guia não tem rota para a origem exigida (${desiredLabel}): lacuna de dados, não impossibilidade.`,
      hops: [], hopLabels: [], steps: 0, bank: 'unknown', methodStatus: 'unverified', methods: [], ownedGame: null, alternatives: 0, caveats: [], encounterMethods: [] } };
  }
  const e = best.e;
  const verIdent = originVersionIdentifier(e.start);
  const version = verIdent ? env.bootstrap.core.versions.find((v) => v.identifier === verIdent) : undefined;
  const gen = version ? env.bootstrap.core.versionGroups.find((g) => g.id === version.versionGroupId)?.generationId ?? null : null;
  const nodeLabel = (id: string) => env.seed.services.get(id)?.name ?? (id.startsWith('game:') || id.startsWith('version:') ? env.label(id) : prettify(id.slice(id.indexOf(':') + 1)));
  const hopLabels = e.hops.map((h) => { const r = env.seed.rules.get(h); return r ? `${nodeLabel(r.from)} → ${nodeLabel(r.to)}` : h; });
  const defs = e.methodIds.map(methodById).filter((m): m is MethodDef => !!m);
  const caveats: string[] = [];
  if (e.routeStatus === 'gap') caveats.push('Nenhuma regra de transferência conhecida leva este jogo ao HOME (lacuna).');
  if (e.routeStatus === 'rule-unverified') caveats.push('Regra de transferência não verificada.');
  if (e.viaCustomEquivalence) caveats.push('Rota aceita só por equivalência de origem personalizada.');
  if (opp.learnVg !== null && version && version.versionGroupId !== opp.learnVg) caveats.push('Os movimentos são aprendidos em outro grupo de versões; a preservação ao longo desta rota não foi verificada pelo planejador.');
  return {
    entry: e,
    info: {
      status: 'resolved', start: e.start, startLabel: env.label(e.start), origin: e.origin, originLabel: env.label(e.origin), hops: e.hops, hopLabels, category: e.category,
      steps: e.steps, bank: bankDep(e.bank), methodStatus: best.s, methods: defs.map((d) => d.name), ownedGame: e.owned, otNote: OT_OUTCOME_LABEL[e.ot], viaSpecies: e.viaSpecies,
      alternatives: withStatus.length - 1, bankFree: withStatus.some((w) => (w.s === 'available' || w.s === 'conditional') && bankDep(w.e.bank) === 'none'), caveats, startVersionId: version?.id ?? null, generation: gen, encounterMethods: e.encounterMethods,
      evidenceNote: e.best.provenance === 'complementary' ? 'Catálogo complementar' : 'Regras de obtenção/transferência do projeto (PokéAPI + regras)',
    },
  };
}


/** Calcula a rota de cada oportunidade (leitura de shards por espécie; sem trabalho em segundo plano). */
export async function resolveRoutes(opps: Opportunity[], env: RouteEnv, progress: (done: number, total: number) => void, signal?: { aborted: boolean }): Promise<Map<string, GuideEntry | null>> {
  const bySpecies = new Map(env.bootstrap.species.map((s) => [s.identifier, s]));
  const entries = new Map<string, GuideEntry | null>();
  let n = 0;
  for (const o of opps) {
    if (signal?.aborted) break;
    progress(++n, opps.length);
    if (!o.species) continue;
    const sp = bySpecies.get(o.species);
    if (!sp) { o.route = gapRoute('Espécie não encontrada no índice.'); continue; }
    if (o.form) { o.route = gapRoute(`Sem dados de obtenção específicos da forma (${prettify(o.form.split('/')[1] ?? o.form)}): a rota da espécie-base não é herdada sem regra verificada. Lacuna de dados.`); continue; }
    try {
      const cands = decodeCandidates(await loadOrigins(sp.identifier, sp.id));
      if (!cands.length) { o.route = gapRoute('Nenhum candidato de obtenção para esta espécie nos dados importados.'); continue; }
      const need = o.need.origin;
      const desired = need?.games?.[0] ?? need?.groups[0] ?? cands[0]!.origin;
      const guide = buildGuide(cands, { desired, prefs: env.app.methodPrefs });
      const { info, entry } = pickRoute(o, guide.entries, env, need ? (need.games ?? need.groups).map(env.label).join(' / ') : env.label(desired));
      if (guide.hidden.byPrefs) info.caveats.push(`${plural(guide.hidden.byPrefs, 'rota ocultada', 'rotas ocultadas')} pelas suas preferências de métodos.`);
      o.route = info;
      entries.set(o.id, entry);
    } catch (e) {
      o.route = gapRoute(`Falha ao ler os dados de obtenção: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return entries;
}

const gapRoute = (message: string): RouteInfo => ({ status: 'gap', message, hops: [], hopLabels: [], steps: 0, bank: 'unknown', methodStatus: 'unverified', methods: [], ownedGame: null, alternatives: 0, caveats: [], encounterMethods: [] });

/** Local, nível e probabilidade de aparição do jogo de início da rota (só encontros; sob demanda). */
export async function loadEncounterInfo(o: Opportunity, entry: GuideEntry | null, env: RouteEnv): Promise<EncounterInfo> {
  const r = o.route;
  if (!r || r.status !== 'resolved' || !entry) return { status: 'not-applicable', lines: [], bestChance: null, note: 'Sem rota determinada.' };
  if (entry.acquisition !== 'encounter') return { status: 'not-applicable', lines: [], bestChance: null, note: 'A rota não é um encontro selvagem (presente, evolução, evento ou outra obtenção): sem local/probabilidade de aparição nos dados importados.' };
  const sp = env.bootstrap.species.find((s) => s.identifier === o.species);
  if (!sp || !r.generation || !r.startVersionId) return { status: 'none', lines: [], bestChance: null, note: 'Jogo de início sem versão correspondente nos dados de encontros.' };
  const [rows, loc] = await Promise.all([loadEncounters(sp.id, r.generation), loadLocations()]);
  const lines = encounterLines(rows, r.startVersionId, env.bootstrap.core, loc).filter((l) => l.pokemonId === sp.id);
  if (!lines.length) return { status: 'none', lines: [], bestChance: null, note: 'Nenhum encontro desta espécie neste jogo nos dados importados.' };
  const lite = lines.map((l) => ({ location: l.location, area: l.area, method: l.method, minLevel: l.minLevel, maxLevel: l.maxLevel, chance: l.chance, conditions: l.conditions, wild: isWildLine(l.method) }));
  return { status: 'ready', lines: lite, bestChance: bestChance(lite.map((l) => ({ wild: l.wild, chance: l.chance }))) };
}

/** Avalia, por exemplar possuído, se a origem declarada satisfaz a exigência do plano e o que falta fazer. */
export function annotateOwned(o: Opportunity, app: AppCtx): void {
  o.owned = o.owned.map((u) => {
    const g = app.store.get(u.key);
    const need = o.need.origin;
    let sat: 'yes' | 'no' | 'unknown' = 'unknown';
    if (need && g?.obtainedOriginId) {
      const og = g.obtainedOriginId;
      sat = need.games ? (need.games.includes(exactGameOf(og) ?? og) ? 'yes' : 'no') : need.groups.includes(groupOf(og).id) ? 'yes' : 'no';
    }
    const actions = [...u.actions];
    if (o.need.moves.length) actions.push(`Ter os movimentos: ${o.need.moves.join(', ')} (verificar aprendizado/ensino)`);
    if (o.need.ability) actions.push(`Ter a habilidade ${o.need.ability} (verificar Capsule/Patch na Ability Dex)`);
    if (o.need.level) actions.push(`Alcançar o nível ${o.need.level}`);
    if (sat === 'no') actions.push('A origem declarada NÃO satisfaz este objetivo: pode exigir novo exemplar');
    if (sat === 'unknown' && need) actions.push('Origem do exemplar não declarada: conferir');
    if (o.need.ot === 'own' && g?.otKind && g.otKind !== 'own' && !g.otAccepted) actions.push('OT declarado não é o próprio');
    return { ...u, originSatisfied: sat, actions };
  });
}

