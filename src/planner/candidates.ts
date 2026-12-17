import type { AppCtx } from '../app/context';
import { loadBreeding, loadMoveLearn, loadPokemonTable, loadPreferred, loadSpeciesBank, type Bootstrap } from '../data/catalog';
import { learnOptions } from '../domain/movedex';
import { makeBreedingIndex } from '../domain/breeding';
import { suggestCandidates, METHOD_LEVEL_UP, type Candidate, type OpenPool } from '../domain/planner-candidates';
import type { LearnOpt, Objective } from '../domain/planner';
import { ownedLookup, type PlannerEnv } from './adapters';

export interface OpenSuggestions { byObjective: Map<string, Candidate[]>; combined: Candidate[]; truncated: number }
/** Limite de objetivos abertos analisados por execução (cada movimento lê um shard pequeno sob demanda). */
export const MAX_OPEN_ANALYZED = 150;

/** Busca candidatos para movimentos/habilidades abertos. Só leitura; executa uma vez por plano. */
export async function suggestForOpen(open: readonly Objective[], app: AppCtx, bootstrap: Bootstrap, env: PlannerEnv, signal?: { aborted: boolean }): Promise<OpenSuggestions> {
  const analyzable = open.filter((o) => o.move || o.ability);
  const list = analyzable.slice(0, MAX_OPEN_ANALYZED);
  const [table, preferred, speciesBank, breeding] = await Promise.all([loadPokemonTable(), loadPreferred(), loadSpeciesBank(), loadBreeding().catch(() => null)]);
  const speciesIdent = new Map(bootstrap.species.map((s) => [s.id, s.identifier]));
  const pk = new Map(table.rows.map((r) => [r[0], speciesIdent.get(r[1])]));
  const pool: OpenPool = { moves: new Map(), abilities: new Map() };
  for (const o of list) {
    if (signal?.aborted) break;
    if (o.move) {
      const m: Record<string, LearnOpt[]> = {};
      try {
        const id = Number(o.id.startsWith('mv:') ? await moveIdOf(o.move) : 0);
        if (id) for (const x of learnOptions(await loadMoveLearn(id), METHOD_LEVEL_UP)) { const sp = pk.get(x.pokemonId); if (sp) (m[sp] ??= []).push({ vg: x.vg, level: x.level, method: x.method }); }
      } catch { /* shard indisponível: sem candidatos para este movimento */ }
      pool.moves.set(o.id, m);
    } else if (o.holdersAll) pool.abilities.set(o.id, o.holdersAll);
  }
  const names = new Map(bootstrap.species.map((x) => [x.identifier, x.name]));
  const index = breeding ? makeBreedingIndex(breeding) : null;
  const owned = ownedLookup(env);
  const ctx = {
    owned: (s: string) => owned(s).length > 0,
    obtainability: (s: string) => ({ status: preferred[s] ? ('unverified' as const) : ('none' as const), bank: speciesBank[s] === 'r' ? ('required' as const) : speciesBank[s] === 'n' ? ('none' as const) : ('unknown' as const) }),
    canBreed: (s: string) => (index ? index.lineGroups(index.rootOf(s)).length > 0 : null),
    nameOf: (s: string) => names.get(s) ?? s,
  };
  void app;
  return { ...suggestCandidates(list, pool, ctx), truncated: Math.max(0, analyzable.length - list.length) };
}

async function moveIdOf(identifier: string): Promise<number> {
  const { loadMoves } = await import('../data/catalog');
  const moves = await loadMoves();
  return moves.rows.find((r) => r[1] === identifier)?.[0] ?? 0;
}
