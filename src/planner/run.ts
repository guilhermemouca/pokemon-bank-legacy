import type { AppCtx } from '../app/context';
import type { Bootstrap } from '../data/catalog';
import type { GuideEntry } from '../domain/guide';
import { buildOpportunities, type Objective, type Opportunity, type PlannerModule } from '../domain/planner';
import { loadObjectives, ownedLookup, type AdapterOutput, type PlannerEnv } from './adapters';
import { annotateOwned, makeRouteEnv, resolveRoutes, type RouteEnv } from './route';
import { createOpenAnalyzer, type OpenAnalyzer, type OpenSuggestions } from './candidates';

export interface PlanResult {
  opportunities: Opportunity[];
  /** Objetivos sem espécie hospedeira no plano (movimentos/habilidades abertos, ações pessoais, lacunas). */
  open: Objective[];
  entries: Map<string, GuideEntry | null>;
  counts: AdapterOutput['counts'];
  notes: string[];
  generatedAt: string;
  /** Soma das versões dos stores no momento do cálculo (detecção de plano desatualizado). */
  versions: string;
  env: RouteEnv;
  total: number;
  /** Candidatos para movimentos/habilidades abertos (Tarefa 015); `null` se a busca falhou. */
  suggestions: OpenSuggestions | null;
  /** Analisador incremental (próximos lotes sob demanda); `null` se não há objetivos abertos analisáveis. */
  analyzer: OpenAnalyzer | null;
  /** Duração das etapas (ms): objetivos, rotas e candidatos. */
  timings: { objectives: number; routes: number; candidates: number };
}

export const versionsOf = (app: AppCtx) => [app.store.getVersion(), app.challenges.getVersion(), app.moveDex.getVersion(), app.abilityDex.getVersion(), app.special.getVersion()].join('.');

/** Execução única, disparada pelo usuário (sem timers, sem repetição automática). */
export async function runPlan(
  app: AppCtx, bootstrap: Bootstrap, opts: { modules: readonly PlannerModule[]; includeNotAssessed: boolean },
  progress: (message: string) => void, signal: { aborted: boolean },
): Promise<PlanResult> {
  const now = new Date().toISOString();
  const env: PlannerEnv = { app, bootstrap, now, includeNotAssessed: opts.includeNotAssessed, modules: new Set(opts.modules) };
  const versions = versionsOf(app);
  const t0 = performance.now();
  const loaded = await loadObjectives(env, progress);
  const t1 = performance.now();
  const names = new Map(bootstrap.species.map((s) => [s.identifier, s.name]));
  const owned = ownedLookup(env);
  const { opportunities, openObjectives } = buildOpportunities(loaded.objectives, { nameOf: (s) => names.get(s) ?? s, owned });
  opportunities.forEach((o) => { annotateOwned(o, app); });
  const routeEnv = await makeRouteEnv(app, bootstrap);
  const entries = await resolveRoutes(opportunities, routeEnv, (d, t) => { if (d % 5 === 0 || d === t) progress(`Calculando rotas ${d}/${t}…`); }, signal);
  const t2 = performance.now();
  let suggestions: OpenSuggestions | null = null;
  let analyzer: OpenAnalyzer | null = null;
  const notes = [...loaded.notes];
  if (!signal.aborted && openObjectives.some((o) => o.move || o.ability)) {
    progress('Procurando candidatos para objetivos abertos…');
    try { analyzer = createOpenAnalyzer(openObjectives, bootstrap, env); suggestions = await analyzer.next(progress, signal); } catch (e) { notes.push(`Candidatos para objetivos abertos indisponíveis (${e instanceof Error ? e.message : String(e)}).`); }
  }
  return { opportunities, open: openObjectives, entries, counts: loaded.counts, notes, generatedAt: now, versions, env: routeEnv, total: loaded.objectives.length, suggestions, analyzer, timings: { objectives: Math.round(t1 - t0), routes: Math.round(t2 - t1), candidates: Math.round(performance.now() - t2) } };
}
