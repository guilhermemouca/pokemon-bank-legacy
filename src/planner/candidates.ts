import { plural } from '../domain/text';
import type { AppCtx } from '../app/context';
import { loadBreeding, loadMoveLearnMany, loadMoves, loadPokemonTable, loadPreferred, loadSpeciesBank, type Bootstrap } from '../data/catalog';
import { learnOptions } from '../domain/movedex';
import { makeBreedingIndex } from '../domain/breeding';
import { suggestCandidates, urgencyWeight, METHOD_LEVEL_UP, type Candidate, type CandidateResult, type OpenPool } from '../domain/planner-candidates';
import type { LearnOpt, Objective } from '../domain/planner';
import { ownedLookup, type PlannerEnv } from './adapters';

/** Tamanho do lote de movimentos abertos analisados por vez (cada lote lê só os shards ainda necessários). */
export const BATCH_SIZE = 150;
export const MAX_OPEN_ANALYZED = BATCH_SIZE; // compatibilidade

export interface OpenSuggestions extends CandidateResult {
  /** Movimentos abertos já analisados / total; os demais ficam em `pending` (nunca descartados em silêncio). */
  analyzed: number; total: number; pending: Objective[]; batchSize: number;
  /** Lacunas de cobertura: movimentos cujo shard não pôde ser lido. */
  failed: string[];
  elapsedMs: number;
}
export interface AnalyzerProgress { (message: string): void }

/**
 * Análise incremental de candidatos para objetivos abertos. Mantém o pool já lido entre lotes (sem reler shards, sem recalcular rotas),
 * prioriza objetivos mais urgentes, informa andamento, cede o laço de eventos entre etapas e respeita cancelamento.
 * Só roda sob demanda (plano ou "Analisar próximo lote"); não há processamento contínuo em segundo plano.
 */
export class OpenAnalyzer {
  private pool: OpenPool = { moves: new Map(), abilities: new Map() };
  private done = new Set<string>();
  private failed = new Set<string>();
  private ctxP: Promise<{ ctx: Parameters<typeof suggestCandidates>[2]; pk: Map<number, string | undefined>; moveId: Map<string, number> }> | null = null;
  private order: Objective[];
  private elapsed = 0;
  constructor(open: readonly Objective[], private bootstrap: Bootstrap, private env: PlannerEnv) {
    // mais urgentes primeiro (depende do Bank), depois id; nunca ordem alfabética pura
    this.order = open.filter((o) => o.move || o.ability).sort((a, b) => urgencyWeight(b) - urgencyWeight(a) || a.id.localeCompare(b.id));
  }
  get remaining() { return this.order.filter((o) => o.move && !this.done.has(o.id)).length; }

  private context() {
    return (this.ctxP ??= (async () => {
      const [table, preferred, speciesBank, breeding, moves] = await Promise.all([loadPokemonTable(), loadPreferred(), loadSpeciesBank(), loadBreeding().catch(() => null), loadMoves()]);
      const speciesIdent = new Map(this.bootstrap.species.map((s) => [s.id, s.identifier]));
      const pk = new Map(table.rows.map((r) => [r[0], speciesIdent.get(r[1])]));
      const moveId = new Map(moves.rows.map((r) => [r[1], r[0]]));
      const names = new Map(this.bootstrap.species.map((x) => [x.identifier, x.name]));
      const index = breeding ? makeBreedingIndex(breeding) : null;
      const owned = ownedLookup(this.env);
      const lineBreeds = new Map<string, boolean>();
      const ctx = {
        owned: (s: string) => owned(s).length > 0,
        obtainability: (s: string) => ({ status: preferred[s] ? ('unverified' as const) : ('none' as const), bank: speciesBank[s] === 'r' ? ('required' as const) : speciesBank[s] === 'n' ? ('none' as const) : ('unknown' as const) }),
        canBreed: (s: string) => { if (!index) return null; const r = index.rootOf(s); let v = lineBreeds.get(r); if (v === undefined) { v = index.lineGroups(r).length > 0; lineBreeds.set(r, v); } return v; },
        nameOf: (s: string) => names.get(s) ?? s,
      };
      return { ctx, pk, moveId };
    })());
  }

  /** Analisa o próximo lote (o primeiro inclui todas as habilidades, que não exigem leitura). */
  async next(progress: AnalyzerProgress, signal: { aborted: boolean }): Promise<OpenSuggestions> {
    const t0 = performance.now();
    const { ctx, pk, moveId } = await this.context();
    const batch = this.order.filter((o) => o.move && !this.done.has(o.id)).slice(0, BATCH_SIZE);
    const ids = batch.map((o) => moveId.get(o.move!) ?? 0).filter(Boolean);
    progress(`Candidatos: lendo dados de ${plural(batch.length, 'movimento', 'movimentos')}…`);
    const shards = await loadMoveLearnMany(ids, { signal, onShard: (d, t) => progress(`Candidatos: dados de aprendizado ${d}/${t}`) });
    for (const o of batch) {
      if (signal.aborted) break;
      const id = moveId.get(o.move!) ?? 0, slice = shards.get(id);
      if (!slice) { this.failed.add(o.id); this.done.add(o.id); continue; }
      const m: Record<string, LearnOpt[]> = {};
      for (const x of learnOptions(slice, METHOD_LEVEL_UP)) { const sp = pk.get(x.pokemonId); if (sp) (m[sp] ??= []).push({ vg: x.vg, level: x.level, method: x.method }); }
      this.pool.moves.set(o.id, m); this.done.add(o.id);
    }
    for (const o of this.order) if (o.ability && o.holdersAll && !this.pool.abilities.has(o.id)) this.pool.abilities.set(o.id, o.holdersAll);
    await new Promise((r) => setTimeout(r, 0)); // cede o laço de eventos antes do cálculo
    progress('Candidatos: combinando objetivos…');
    const r = suggestCandidates(this.order, this.pool, ctx);
    this.elapsed += performance.now() - t0;
    const pending = this.order.filter((o) => o.move && !this.done.has(o.id));
    const moves = this.order.filter((o) => o.move).length;
    return { ...r, analyzed: moves - pending.length, total: moves, pending, batchSize: BATCH_SIZE, failed: [...this.failed], elapsedMs: Math.round(this.elapsed) };
  }
}

export const createOpenAnalyzer = (open: readonly Objective[], bootstrap: Bootstrap, env: PlannerEnv) => new OpenAnalyzer(open, bootstrap, env);
export type { Candidate, AppCtx };
