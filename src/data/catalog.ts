import { cdnUrl } from '../domain/mirror';
import type { Core, EncounterRow, IndexRow, SpeciesDetail } from '../importer/types';

/**
 * Acesso aos dados importados (`public/data/v1`), sempre sob demanda:
 *  - inicial: `index.json`, `core.json`, `sprites.json` (pequenos);
 *  - sob demanda: origens (bucket de 100 espécies), encontros (por geração), locais, espécies.
 * Requisições idênticas em voo são compartilhadas; shards grandes NÃO ficam retidos (só o recorte pedido, em LRU).
 */
const DATA_URL = `${import.meta.env.BASE_URL}data/v1/`;

export class DataError extends Error {
  constructor(public path: string, public status: number | 'network') {
    super(`Falha ao carregar ${path} (${status})`);
  }
}

const inflight = new Map<string, Promise<unknown>>();
function fetchJson<T>(path: string): Promise<T> {
  const hit = inflight.get(path);
  if (hit) return hit as Promise<T>;
  const p = fetch(DATA_URL + path).then(
    (r) => {
      if (!r.ok) throw new DataError(path, r.status);
      return r.json() as Promise<T>;
    },
    () => {
      throw new DataError(path, 'network');
    },
  );
  const tracked = p.finally(() => inflight.delete(path));
  inflight.set(path, tracked);
  return tracked;
}

/** Cache de resultado pequeno e permanente (arquivos leves). */
const permanent = new Map<string, Promise<unknown>>();
function once<T>(path: string): Promise<T> {
  let p = permanent.get(path) as Promise<T> | undefined;
  if (!p) {
    p = fetchJson<T>(path);
    permanent.set(path, p);
    p.catch(() => permanent.delete(path));
  }
  return p;
}

/** LRU simples para recortes (espécie → linhas). */
class Lru<V> {
  private m = new Map<string, V>();
  constructor(private max: number) {}
  get(k: string) {
    const v = this.m.get(k);
    if (v !== undefined) {
      this.m.delete(k);
      this.m.set(k, v);
    }
    return v;
  }
  delete(k: string) {
    this.m.delete(k);
  }
  set(k: string, v: V) {
    this.m.delete(k);
    this.m.set(k, v);
    if (this.m.size > this.max) this.m.delete(this.m.keys().next().value as string);
  }
}

// ------------------------------------------------------------------ inicial

export interface SpeciesEntry {
  id: number;
  identifier: string;
  name: string;
  generationId: number;
  evolvesFromId: number;
  varieties: number;
  flags: number;
}
export interface Sprites { urlTemplate: string; revision: string; license: string; defaultFront: number[] }

export interface Bootstrap { species: SpeciesEntry[]; core: Core; sprites: Sprites }

export const loadSprites = () => once<Sprites>('sprites.json');

export async function loadBootstrap(): Promise<Bootstrap> {
  const [index, core, sprites] = await Promise.all([
    once<{ columns: string[]; rows: IndexRow[] }>('index.json'),
    once<Core>('core.json'),
    loadSprites(),
  ]);
  const species = index.rows.map(([id, identifier, name, generationId, evolvesFromId, varieties, flags]) => ({
    id, identifier, name, generationId, evolvesFromId, varieties, flags,
  }));
  return { species, core, sprites };
}

export const spriteUrl = (s: Sprites, pokemonId: number) =>
  cdnUrl(s.urlTemplate.replace('{revision}', s.revision).replace('{id}', String(pokemonId)));

// ------------------------------------------------------------------ sob demanda

export const bucketOf = (speciesId: number) => `s${String(Math.floor((speciesId - 1) / 100)).padStart(2, '0')}`;

export type CandidateTuple = [
  rank: number, origin: string, start: string, acquisition: string, viaSpecies: string | null, routeStatus: string,
  hops: string[], verdict: string, pendingFacts: string[], grade: string, availability: string, bank: string,
  provenance: string, methods: string[], notes: string[], pathId: string | null,
];
interface OriginShard { columns: string[]; species: Record<string, CandidateTuple[]> }

const originCache = new Lru<CandidateTuple[]>(24);
export async function loadOrigins(identifier: string, speciesId: number): Promise<CandidateTuple[]> {
  const hit = originCache.get(identifier);
  if (hit) return hit;
  const shard = await fetchJson<OriginShard>(`origins/${bucketOf(speciesId)}.json`);
  // retém só o recorte da espécie; o shard (≈1,7 MB) fica elegível à coleta de lixo
  const rows = shard.species[identifier] ?? [];
  originCache.set(identifier, rows);
  return rows;
}

/** Origens candidatas (coluna `origin`) por espécie, abrindo cada shard UMA vez e sem reter o shard (validação de edição em massa). */
export async function loadCandidateOrigins(items: readonly { identifier: string; id: number }[]): Promise<Map<string, string[]>> {
  const byBucket = new Map<string, string[]>();
  for (const it of items) byBucket.set(bucketOf(it.id), [...(byBucket.get(bucketOf(it.id)) ?? []), it.identifier]);
  const out = new Map<string, string[]>();
  for (const [bucket, idents] of byBucket) {
    const shard = await fetchJson<OriginShard>(`origins/${bucket}.json`);
    for (const ident of idents) out.set(ident, [...new Set((shard.species[ident] ?? []).map((r) => r[1]))]);
  }
  return out;
}

const speciesCache = new Lru<SpeciesDetail | null>(24);
export async function loadSpeciesDetail(speciesId: number): Promise<SpeciesDetail | null> {
  const key = String(speciesId);
  const hit = speciesCache.get(key);
  if (hit !== undefined) return hit;
  const shard = await fetchJson<Record<string, SpeciesDetail>>(`species/${bucketOf(speciesId)}.json`);
  const d = shard[key] ?? null;
  speciesCache.set(key, d);
  return d;
}

const encCache = new Lru<EncounterRow[]>(24);
export async function loadEncounters(speciesId: number, generationId: number): Promise<EncounterRow[]> {
  const key = `${generationId}:${speciesId}`;
  const hit = encCache.get(key);
  if (hit) return hit;
  const shard = await fetchJson<Record<string, EncounterRow[]>>(`encounters/g${generationId}.json`);
  const rows = shard[String(speciesId)] ?? [];
  encCache.set(key, rows);
  return rows;
}

export interface Locations {
  areaColumns: string[];
  areas: [areaId: number, locationId: number, identifier: string][];
  locations: [id: number, identifier: string, name: string | null, regionId: number | null][];
}
export const loadLocations = () => once<Locations>('locations.json');

export interface Manifest { source: { revision: string }; counts: Record<string, number>; notice: string }
/** Índice de formas e diferenças de sexo (≈4 KB gzip); só carregado pela visualização Boxes/Grid/List. */
export const loadForms = () => once<import('../domain/boxes').FormsIndex>('forms.json');

/** Origem preferencial por espécie (≈6 KB gzip): só para marcas desejadas das células; nenhuma rota é carregada. */
export const loadPreferred = () => once<Record<string, string | null>>('preferred.json');

export const loadManifest = () => once<Manifest>('manifest.json');
export const loadCoverage = () => once<{ completeness: string }>('coverage.json');

/** Dados complementares (jogos, regras, fontes): chunk separado, só quando um painel de detalhes pede. */
export const loadSeed = () => import('./seed');

// ------------------------------------------------------------------ Move Dex (Tarefa 009)
export type MoveTuple = [id: number, identifier: string, name: string | null, generationId: number, typeId: number, classId: number, vgMask: number, methodMask: number];
/** Movimentos (≈10 KB gzip): só quando o módulo é aberto. Existência ≠ aprendizado ≠ registro. */
export const loadMoves = () => once<{ columns: string[]; rows: MoveTuple[] }>('moves.json');
/** Variedade → espécie/identificador (≈8 KB gzip); só para o guia. */
export const loadPokemonTable = () => once<{ rows: [pokemonId: number, speciesId: number, identifier: string][] }>('pokemon.json');

export const moveShardFile = (moveId: number) => `movelearn/m${String(moveId >= 10000 ? 99 : Math.floor(moveId / 25)).padStart(2, '0')}.json`;
type MoveLearn = Record<string, Record<string, (number | [number, number])[]>>;
const moveLearnCache = new Lru<MoveLearn>(8);
/** Aprendizado de UM movimento (shard pequeno por bloco de 25 ids; só o recorte do movimento é retido). */
const shardCache = new Lru<Promise<Record<string, MoveLearn>>>(3);
/** Shard parseado compartilhado (≤ 3 em memória): movimentos consecutivos do mesmo shard não o relêem nem reparseiam. */
function loadMoveShard(file: string): Promise<Record<string, MoveLearn>> {
  let p = shardCache.get(file);
  if (!p) {
    p = fetchJson<Record<string, MoveLearn>>(file);
    shardCache.set(file, p);
    p.catch(() => shardCache.delete(file));
  }
  return p;
}
export async function loadMoveLearn(moveId: number): Promise<MoveLearn> {
  const hit = moveLearnCache.get(String(moveId));
  if (hit) return hit;
  const shard = await loadMoveShard(moveShardFile(moveId));
  const slice = shard[String(moveId)] ?? {};
  moveLearnCache.set(String(moveId), slice);
  return slice;
}
/**
 * Vários movimentos de uma vez: agrupa por shard (cada shard é lido e parseado UMA vez, em até 3 em paralelo) e devolve só os recortes.
 * Shard indisponível ⇒ movimentos ausentes do mapa (o chamador comunica a lacuna). Cancelável por `signal`.
 */
export async function loadMoveLearnMany(ids: readonly number[], opts: { signal?: { aborted: boolean }; onShard?: (done: number, total: number) => void } = {}): Promise<Map<number, MoveLearn>> {
  const byFile = new Map<string, number[]>();
  for (const id of new Set(ids)) { const f = moveShardFile(id); (byFile.get(f) ?? byFile.set(f, []).get(f)!).push(id); }
  const out = new Map<number, MoveLearn>();
  const files = [...byFile.keys()].sort();
  let done = 0, next = 0;
  const worker = async () => {
    while (next < files.length && !opts.signal?.aborted) {
      const f = files[next++]!;
      try { const shard = await fetchJson<Record<string, MoveLearn>>(f); for (const id of byFile.get(f)!) out.set(id, shard[String(id)] ?? {}); } catch { /* lacuna comunicada pelo chamador */ }
      opts.onShard?.(++done, files.length);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return out;
}

/** Uma geração inteira de aprendizado ou de encontros, sem reter: quem chama guarda só o resumo (`data/ease.ts`). */
export const loadLearnGeneration = (gen: number) => fetchJson<import('../importer/types').LearnSet>(`learnsets/g${gen}.json`);
export const loadEncounterGeneration = (gen: number) => fetchJson<Record<string, EncounterRow[]>>(`encounters/g${gen}.json`);

const speciesMovesCache = new Lru<Set<number>>(8);
/**
 * Todos os movimentos que uma espécie (qualquer variedade) aprende em qualquer jogo — busca por Pokémon na Move Dex.
 * Percorre os shards de aprendizagem por geração (sob demanda, sem reter os shards).
 */
export async function loadSpeciesMoveIds(speciesId: number): Promise<Set<number>> {
  const hit = speciesMovesCache.get(String(speciesId));
  if (hit) return hit;
  const detail = await loadSpeciesDetail(speciesId);
  const ids = (detail?.varieties ?? []).map((v) => String(v.id));
  const out = new Set<number>();
  for (let gen = 1; gen <= 9; gen++) {
    const shard = await fetchJson<Record<string, Record<string, Record<string, (number | [number, number])[]>>>>(`learnsets/g${gen}.json`);
    for (const id of ids) for (const byMethod of Object.values(shard[id] ?? {})) for (const list of Object.values(byMethod)) for (const e of list) out.add(Array.isArray(e) ? e[0] : e);
  }
  speciesMovesCache.set(String(speciesId), out);
  return out;
}

// ------------------------------------------------------------------ Ability Dex (Tarefa 010)
export type AbilityTuple = [id: number, identifier: string, name: string | null, generationId: number, mainSeries: number];
/** Habilidades (≈5 KB gzip): só quando o módulo é aberto. Existência ≠ associação ≠ registro. */
export const loadAbilities = () => once<{ columns: string[]; rows: AbilityTuple[] }>('abilities.json');
/** Habilidade → variedades (≈14 KB gzip) e presença em jogos de Switch; um único arquivo, só com a Ability Dex. */
export const loadAbilityMap = () => once<import('../domain/abilitydex').AbilityMapData>('abilitymap.json');
/** Resumo da dependência do Bank por espécie, derivado do motor de transferência (≈5 KB gzip). */
/** Reprodução (Tarefa 015): grupos de ovos, gênero e linhagem (PokéAPI). Só sob demanda (Capture Planner / guia). */
export const loadBreeding = () => once<import('../importer/breeding').BreedingData>('breeding.json');
export const loadSpeciesBank = () => once<Record<string, string>>('speciesbank.json');
