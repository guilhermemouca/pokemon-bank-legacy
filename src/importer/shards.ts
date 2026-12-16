import { INDEX_COLUMNS, type Normalized } from './types';

/** JSON compacto e determinístico (chaves de objeto ordenadas; arrays preservam a ordem). */
export function stableStringify(v: unknown): string {
  const sort = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(sort);
    if (x && typeof x === 'object') {
      return Object.fromEntries(Object.keys(x).sort((a, b) => (Number.isNaN(+a) || Number.isNaN(+b) ? (a < b ? -1 : a > b ? 1 : 0) : +a - +b)).map((k) => [k, sort((x as Record<string, unknown>)[k])]));
    }
    return x;
  };
  return JSON.stringify(sort(v));
}

export const SPECIES_BUCKET = 100;
export const speciesBucketFile = (speciesId: number) => `species/s${String(Math.floor((speciesId - 1) / SPECIES_BUCKET)).padStart(2, '0')}.json`;

export interface SpriteListing { tree: { path: string; type: string }[] }

/** Referências (nunca imagens): ids de variedade com sprite padrão frontal na revisão fixada. */
export function spriteRefs(listing: SpriteListing, meta: { revision: string; urlTemplate: string; license: string }) {
  const ids = listing.tree.filter((t) => t.type === 'blob' && /^\d+\.png$/.test(t.path)).map((t) => Number(t.path.slice(0, -4))).sort((a, b) => a - b);
  return { ...meta, defaultFront: ids };
}

/** Arquivos de dados IMPORTADOS (conteúdo textual por caminho relativo). Detalhes ficam em shards sob demanda. */
export function buildFiles(n: Normalized, sprites: ReturnType<typeof spriteRefs>): Map<string, string> {
  const files = new Map<string, string>();
  const put = (path: string, value: unknown) => files.set(path, stableStringify(value));

  put('core.json', n.core);
  put('index.json', { columns: INDEX_COLUMNS, rows: n.index });
  const buckets = new Map<string, Record<number, unknown>>();
  for (const s of n.species.values()) {
    const f = speciesBucketFile(s.id);
    const b = buckets.get(f) ?? {};
    b[s.id] = { evolvesFrom: s.evolvesFrom, evolvesTo: s.evolvesTo, varieties: s.varieties };
    buckets.set(f, b);
  }
  for (const [f, b] of [...buckets].sort()) put(f, b);
  for (const [gen, bySpecies] of [...n.encounters].sort((a, b) => a[0] - b[0])) {
    put(`encounters/g${gen}.json`, Object.fromEntries(bySpecies));
  }
  for (const [gen, byPokemon] of [...n.learnsets].sort((a, b) => a[0] - b[0])) {
    put(`learnsets/g${gen}.json`, Object.fromEntries(byPokemon));
  }
  put('moves.json', { columns: ['id', 'identifier', 'name', 'generationId'], rows: n.moves });
  put('abilities.json', { columns: ['id', 'identifier', 'name', 'generationId', 'mainSeries'], rows: n.abilities });
  put('locations.json', { locationColumns: ['id', 'identifier', 'name', 'regionId'], areaColumns: ['id', 'locationId', 'identifier'], locations: n.locations.locations, areas: n.locations.areas });
  put('sprites.json', sprites);
  return files;
}
