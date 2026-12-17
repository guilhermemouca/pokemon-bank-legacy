// Benchmark reprodutível do cálculo de candidatos do Capture Planner (Node, dados reais de public/data/v1; sem rede).
// Uso: node scripts/run.mjs scripts/bench/planner.ts [qtd=150] [before]
// Medido na v0.3.0 (código antigo, mesmos 150 objetivos): load 354–375 ms + compute 115 ms = 469–491 ms (Node, sem rede).
import { readFileSync } from 'node:fs';
import { suggestCandidates, METHOD_LEVEL_UP, type OpenPool } from '../../src/domain/planner-candidates';
import { emptyNeed, type LearnOpt, type Objective } from '../../src/domain/planner';
import { learnOptions } from '../../src/domain/movedex';
import { makeBreedingIndex } from '../../src/domain/breeding';

const DIR = 'public/data/v1/';
const json = <T>(f: string): T => JSON.parse(readFileSync(DIR + f, 'utf8')) as T;
const shardFile = (id: number) => `movelearn/m${String(id >= 10000 ? 99 : Math.floor(id / 25)).padStart(2, '0')}.json`;

export function main(args: string[]): number {
  const n = Number(args[0] ?? 150);
  const moves = json<{ rows: [number, string, string][] }>('moves.json').rows.filter((r) => r[0] < 10000).slice(0, n);
  const table = json<{ rows: [number, number, string][] }>('pokemon.json');
  const index = json<{ rows: [number, string][] }>('index.json');
  const speciesIdent = new Map(index.rows.map((r) => [r[0], r[1]]));
  const pk = new Map(table.rows.map((r) => [r[0], speciesIdent.get(r[1])]));
  const preferred = json<Record<string, string | null>>('preferred.json');
  const bank = json<Record<string, string>>('speciesbank.json');
  const breeding = makeBreedingIndex(json('breeding.json'));
  const objs: Objective[] = moves.map((m) => ({ id: `mv:${m[1]}`, module: 'move-dex', title: m[2], assessment: 'confirmed', species: null, form: null, need: emptyNeed(), move: m[1], bank: 'unknown', availability: 'available', grade: 'inferred', gaps: [], alternatives: [] } as Objective));

  const t0 = performance.now();
  const pool: OpenPool = { moves: new Map(), abilities: new Map() };
  const perMove = args[1] === 'before'; // 'before' = v0.3.0: o shard é relido/parseado para cada movimento; padrão = v0.3.1: uma leitura por shard
  const cache = new Map<string, Record<string, never>>();
  for (const o of objs) {
    const id = moves.find((m) => m[1] === o.move)![0];
    const f = shardFile(id);
    const shard = perMove ? (JSON.parse(readFileSync(DIR + f, 'utf8')) as Record<string, never>) : (cache.get(f) ?? cache.set(f, JSON.parse(readFileSync(DIR + f, 'utf8'))).get(f)!);
    const m: Record<string, LearnOpt[]> = {};
    for (const x of learnOptions(shard[String(id)], METHOD_LEVEL_UP)) { const sp = pk.get(x.pokemonId); if (sp) (m[sp] ??= []).push({ vg: x.vg, level: x.level, method: x.method }); }
    pool.moves.set(o.id, m);
  }
  const t1 = performance.now();
  const memo = new Map<string, boolean>();
  const ctx = {
    owned: () => false,
    obtainability: (s: string) => ({ status: preferred[s] ? ('unverified' as const) : ('none' as const), bank: bank[s] === 'r' ? ('required' as const) : bank[s] === 'n' ? ('none' as const) : ('unknown' as const) }),
    canBreed: (s: string) => { const r = breeding.rootOf(s); let v = memo.get(r); if (v === undefined) { v = breeding.lineGroups(r).length > 0; memo.set(r, v); } return v; },
    nameOf: (s: string) => s,
  };
  const r = suggestCandidates(objs, pool, ctx);
  const t2 = performance.now();
  const best = r.combined[0];
  console.log(JSON.stringify({ objectives: objs.length, loadMs: Math.round(t1 - t0), computeMs: Math.round(t2 - t1), totalMs: Math.round(t2 - t0), combined: r.combined.length, top: best ? { species: best.species, objectives: best.objectiveIds.length } : null, covered: [...r.byObjective.values()].filter((v) => v.length).length }));
  return 0;
}
