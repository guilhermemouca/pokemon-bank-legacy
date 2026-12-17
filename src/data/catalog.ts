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

export async function loadBootstrap(): Promise<Bootstrap> {
  const [index, core, sprites] = await Promise.all([
    once<{ columns: string[]; rows: IndexRow[] }>('index.json'),
    once<Core>('core.json'),
    once<Sprites>('sprites.json'),
  ]);
  const species = index.rows.map(([id, identifier, name, generationId, evolvesFromId, varieties, flags]) => ({
    id, identifier, name, generationId, evolvesFromId, varieties, flags,
  }));
  return { species, core, sprites };
}

export const spriteUrl = (s: Sprites, pokemonId: number) =>
  s.urlTemplate.replace('{revision}', s.revision).replace('{id}', String(pokemonId));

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
