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
  put('moves.json', { columns: ['id', 'identifier', 'name', 'generationId', 'typeId', 'classId', 'vgMask', 'methodMask'], rows: n.moves });
  buildMoveLearn(n, put);
  put('abilities.json', { columns: ['id', 'identifier', 'name', 'generationId', 'mainSeries'], rows: n.abilities });
  put('abilitymap.json', buildAbilityMap(n));
  put('locations.json', { locationColumns: ['id', 'identifier', 'name', 'regionId'], areaColumns: ['id', 'locationId', 'identifier'], locations: n.locations.locations, areas: n.locations.areas });
  put('sprites.json', sprites);
  put('forms.json', buildForms(n));
  return files;
}

/** Primeiro grupo de versões de jogos de Switch com HOME (Let's Go = 19); a presença é guardada só a partir daqui. */
export const SWITCH_FIRST_VG = 19;
/**
 * Índice INVERTIDO de habilidades (habilidade → variedades que a possuem), para a Ability Dex abrir UM arquivo pequeno.
 * `holders[abilityId]` = `[pokemonId, oculta(0|1), até a geração (0 = atual; N = valia até a geração N inclusive)]`.
 * `presence[pokemonId]` = máscara (bit = grupo de versões − 1) dos jogos de Switch em que a variedade tem aprendizado nos dados da PokéAPI
 * (proxy de presença no jogo; NÃO prova obtenibilidade nem transferência).
 */
export function buildAbilityMap(n: Normalized) {
  const holders: Record<number, [number, 0 | 1, number][]> = {};
  const add = (a: number, row: [number, 0 | 1, number]) => { (holders[a] ??= []).push(row); };
  for (const s of [...n.species.values()].sort((a, b) => a.id - b.id)) {
    for (const v of s.varieties) {
      for (const [a, h] of v.abilities) add(a, [v.id, h, 0]);
      for (const [until, a, h] of v.pastAbilities) add(a, [v.id, h, until]);
    }
  }
  for (const rows of Object.values(holders)) rows.sort((x, y) => x[0] - y[0] || x[2] - y[2] || x[1] - y[1]);
  const presence: Record<number, number> = {};
  for (const byPokemon of n.learnsets.values()) {
    for (const [pokemon, vgs] of byPokemon) {
      for (const [vg, methods] of Object.entries(vgs)) {
        if (Number(vg) < SWITCH_FIRST_VG || !Object.values(methods).some((l) => l.length)) continue;
        const bit = 2 ** (Number(vg) - 1);
        if (Math.floor((presence[pokemon] ?? 0) / bit) % 2 === 0) presence[pokemon] = (presence[pokemon] ?? 0) + bit;
      }
    }
  }
  // Pokédex regional do jogo (estruturada) vale para a variedade padrão da espécie; demais variedades seguem o proxy por aprendizado.
  for (const [sid, mask] of n.dexPresence) {
    const def = n.species.get(sid)?.varieties.find((v) => v.isDefault);
    if (!def) continue;
    for (let vg = SWITCH_FIRST_VG; vg <= 40; vg++) {
      const bit = 2 ** (vg - 1);
      if (Math.floor(mask / bit) % 2 === 1 && Math.floor((presence[def.id] ?? 0) / bit) % 2 === 0) presence[def.id] = (presence[def.id] ?? 0) + bit;
    }
  }
  return { columns: ['pokemonId', 'hidden', 'untilGeneration'], holders, presence };
}

/** Chave estável da forma: sufixo da forma (PokéAPI) ou da variedade; vazio = forma padrão da espécie. */
export const formKeyOf = (speciesIdentifier: string, varietyIdentifier: string, formIdentifier: string) =>
  formIdentifier || (varietyIdentifier.startsWith(speciesIdentifier + '-') ? varietyIdentifier.slice(speciesIdentifier.length + 1) : '');

const FORM_KIND_CODE = { mega: 'm', 'battle-only': 'b', other: 'o', default: 'o' } as const;

/**
 * Índice compacto de formas por espécie (só espécies com variedade/forma além da padrão) e diferenças de sexo.
 * Linha: [chave, pokemonId, tipo (m = Mega, b = só em batalha, o = demais)]; `d` = chave da forma padrão da espécie.
 * NÃO classifica armazenabilidade no HOME: a seleção é feita pela especificação curada (src/catalog/boxspec.ts).
 */
export function buildForms(n: Normalized) {
  const idents = new Map(n.index.map((r) => [r[0], r[1]]));
  const species: Record<number, { d: string; f: [string, number, string][] }> = {};
  for (const s of n.species.values()) {
    const ident = idents.get(s.id)!;
    const rows: [string, number, string][] = [];
    let d = '';
    for (const v of s.varieties) {
      v.forms.forEach((f, i) => {
        const key = formKeyOf(ident, v.identifier, f.formIdentifier);
        if (v.isDefault && i === 0) { d = key; return; }
        rows.push([key, v.id, FORM_KIND_CODE[f.kind]]);
      });
    }
    if (rows.length) species[s.id] = { d, f: rows };
  }
  return { genderDifferences: n.genderDifferences, species };
}

/** Shard de movimentos: ids 1–9999 em blocos de 25 (`m00`…); ids ≥ 10000 (Shadow) em `m99`. */
export const MOVE_BUCKET = 25;
export const moveBucketFile = (moveId: number) => `movelearn/m${String(moveId >= 10000 ? 99 : Math.floor(moveId / MOVE_BUCKET)).padStart(2, '0')}.json`;

/**
 * Índice INVERTIDO da aprendizagem (movimento → grupo de versões → método → Pokémon), para o guia da Move Dex abrir UM shard por movimento.
 * Level-up: `[pokemonId, nível]`; demais métodos: `pokemonId`. `pokemon.json` mapeia variedade → espécie. Aprender ≠ registrar ≠ transferir.
 */
function buildMoveLearn(n: Normalized, put: (path: string, value: unknown) => void) {
  const byFile = new Map<string, Record<number, Record<string, Record<string, (number | [number, number])[]>>>>();
  const used = new Set<number>();
  const levelUp = n.core.learnMethods.find((m) => m.identifier === 'level-up')?.id;
  for (const byPokemon of n.learnsets.values()) {
    for (const [pokemon, vgs] of byPokemon) {
      for (const [vg, methods] of Object.entries(vgs)) {
        for (const [method, list] of Object.entries(methods)) {
          for (const entry of list) {
            const move = Array.isArray(entry) ? entry[0] : entry;
            const file = moveBucketFile(move);
            const bucket = byFile.get(file) ?? {};
            const slot = ((bucket[move] ??= {})[vg] ??= {})[method] ??= [];
            slot.push(Number(method) === levelUp && Array.isArray(entry) ? [pokemon, entry[1]] : pokemon);
            byFile.set(file, bucket);
            used.add(pokemon);
          }
        }
      }
    }
  }
  const sortKey = (x: number | [number, number]) => (Array.isArray(x) ? x[0] * 1000 + x[1] : x * 1000);
  for (const [file, bucket] of [...byFile].sort()) {
    for (const vgs of Object.values(bucket)) for (const ms of Object.values(vgs)) for (const l of Object.values(ms)) l.sort((a, b) => sortKey(a) - sortKey(b));
    put(file, bucket);
  }
  const idents = new Map(n.index.map((r) => [r[0], r[1]]));
  const rows: [number, number, string][] = [];
  for (const id of [...used].sort((a, b) => a - b)) {
    const sid = n.pokemonSpecies.get(id)!;
    let ident = '';
    for (const v of n.species.get(sid)?.varieties ?? []) if (v.id === id) ident = v.identifier;
    rows.push([id, sid, ident || idents.get(sid)!]);
  }
  put('pokemon.json', { columns: ['pokemonId', 'speciesId', 'identifier'], rows });
}
