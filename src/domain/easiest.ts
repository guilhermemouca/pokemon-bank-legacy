import type { EncounterRow, IndexRow, LearnSet } from '../importer/types';
import type { AbilityView, RouteMethod } from './abilitydex';
import { SWITCH_VGS, type LearnOption } from './movedex';

/**
 * Pokémon mais fáceis para um movimento ou habilidade, e combos que resolvem vários faltantes com um só exemplar. Domínio puro.
 * "Fácil" é uma ESTIMATIVA do app, feita só de dados importados: caminho até o HOME, encontro no próprio jogo, forma de aprender e raridade
 * da espécie. Não afirma que o conjunto de movimentos seja legal nem que sobreviva a cada transferência.
 */

// ---------------------------------------------------------------- jogos
const BASE: Record<number, number> = { 21: 20, 22: 20, 26: 25, 27: 25, 31: 30 };
/** Expansões contam junto do jogo-base. */
export const baseVg = (vg: number) => BASE[vg] ?? vg;
/** Transferências até o HOME: 0 = direto; 1 = Bank; 2 = Transporter e Bank; 3+ = gerações anteriores. `null` = sem caminho conhecido. */
export function hopsToHome(vg: number): number | null {
  if (SWITCH_VGS.includes(vg)) return 0;
  if (vg >= 15 && vg <= 18) return 1;
  if ((vg >= 1 && vg <= 4) || vg === 11 || vg === 14) return 2;
  if (vg >= 8 && vg <= 10) return 3;
  if (vg >= 5 && vg <= 7) return 4;
  return vg === 12 || vg === 13 ? 5 : null;
}

// ---------------------------------------------------------------- encontros
/** Selvagem comum; Max Raid ou Dynamax Adventure; presente, encontro fixo ou troca com NPC. */
export type WildKind = 'wild' | 'raid' | 'fixed';
const KIND_RANK: Record<WildKind, number> = { wild: 2, raid: 1, fixed: 0 };
const RAIDS = new Set(['max-raid', 'dynamax-adventure']);
const FIXED = new Set(['gift', 'gift-egg', 'static', 'only-one', 'npc-trade', 'snag', 'snag-rematch']);
/** Distribuições encerradas não ajudam ninguém hoje. */
const ENDED = new Set(['colosseum-bonus-disc-us', 'colosseum-bonus-disc-jpn', 'pokemon-channel-pal', 'pokemon-ranger', 'pokemon-battle-revolution', 'new-york-pokecenter-wish-eggs']);
export const wildKindOf = (method: string): WildKind | null => (ENDED.has(method) ? null : RAIDS.has(method) ? 'raid' : FIXED.has(method) ? 'fixed' : 'wild');

export interface Wild { kind: WildKind; /** Melhor chance de aparição em um mesmo lugar; só para `wild`, e `null` quando não informada. */ chance: number | null; max: number; /** Edições em que isso vale: muitos são exclusivos de uma. */ versions: number[] }
export type WildIndex = Map<string, Wild>;
export const wildKey = (pokemonId: number, base: number) => `${pokemonId}|${base}`;

/** Resume os encontros de uma geração por variedade e jogo, só com o tipo mais simples. Só soma níveis do mesmo lugar, método e condição. */
export function addWild(index: WildIndex, shard: Record<string, EncounterRow[]>, vgOfVersion: ReadonlyMap<number, number>, kindOf: (methodId: number) => WildKind | null): void {
  const places = new Map<string, number | null>();
  for (const rows of Object.values(shard)) for (const [pokemonId, version, area, method, , max, chance, conditions] of rows) {
    const vg = vgOfVersion.get(version), kind = kindOf(method);
    if (vg === undefined || kind === null) continue;
    const key = wildKey(pokemonId, baseVg(vg)), cur = index.get(key);
    if (cur && KIND_RANK[cur.kind] > KIND_RANK[kind]) continue;
    const next: Wild = cur?.kind === kind ? cur : { kind, chance: null, max: 0, versions: [] };
    next.max = Math.max(next.max, max);
    if (!next.versions.includes(version)) next.versions.push(version);
    if (kind === 'wild') {
      const place = `${key}|${version}|${area}|${method}|${[...conditions].sort().join('+')}`;
      const before = places.get(place);
      const sum = before === null || chance === null ? null : (before ?? 0) + chance;
      places.set(place, sum);
      if (sum !== null && sum <= 100) next.chance = Math.max(next.chance ?? 0, sum);
    }
    index.set(key, next);
  }
}

// ---------------------------------------------------------------- facilidade
export interface EaseEnv {
  species: ReadonlyMap<number, { flags: number; stage: number }>;
  wild: WildIndex;
  /** Jogos com algum encontro nos dados: fora deles, a ausência não quer dizer nada. */
  covered: ReadonlySet<number>;
  ownedSpecies: ReadonlySet<number>;
  /** Jogos do usuário; `null` = não informados. */
  ownedGames: ReadonlySet<number> | null;
}
/** Estágio evolutivo (0 = não evolui de ninguém) e raridade por espécie. */
export function speciesFacts(rows: readonly { id: IndexRow[0]; evolvesFromId: number; flags: number }[]): EaseEnv['species'] {
  const from = new Map(rows.map((r) => [r.id, r.evolvesFromId]));
  const stage = (id: number): number => { const p = from.get(id); return p ? 1 + stage(p) : 0; };
  return new Map(rows.map((r) => [r.id, { flags: r.flags, stage: stage(r.id) }]));
}
export const coveredBy = (wild: WildIndex): Set<number> => new Set([...wild.keys()].map((k) => Number(k.slice(k.indexOf('|') + 1))));

const LEGENDARY = 2, MYTHICAL = 4;
/** Custo de ter a espécie naquele jogo e levá-la ao HOME. Menor = mais fácil. */
export function speciesCost(pokemonId: number, speciesId: number, base: number, env: EaseEnv): number {
  const hops = hopsToHome(base) ?? 9;
  let cost = hops * 10 + (env.ownedGames && !env.ownedGames.has(base) ? 15 : 0);
  // um exemplar que já está no HOME não volta ao 3DS: só ajuda nos jogos de Switch
  if (hops === 0 && env.ownedSpecies.has(speciesId)) return cost;
  const { flags, stage } = env.species.get(speciesId) ?? { flags: 0, stage: 0 };
  const w = env.wild.get(wildKey(pokemonId, base));
  cost += w ? (w.kind === 'wild' ? ((w.chance ?? 0) >= 20 ? 0 : (w.chance ?? 0) >= 5 ? 1 : 2) : 3) : (env.covered.has(base) ? 4 : 2) + stage * 2;
  return cost + (flags & MYTHICAL ? 20 : flags & LEGENDARY ? 8 : 0);
}
const LEVEL_UP = 1;
/** TM, Move Tutor, ovo, Move Reminder e mudança de forma; o resto é raro ou encerrado. */
const METHOD_COST: Record<number, number> = { 2: 7, 3: 4, 4: 2, 10: 6, 13: 3 };
export const learnCost = (method: number, level: number, caughtAt: number) => (method === LEVEL_UP ? Math.max(0, level - caughtAt) / 5 : METHOD_COST[method] ?? 15);

export interface Pick<M = number> {
  pokemonId: number; speciesId: number; base: number; method: M; level: number | null;
  wild: Wild | undefined; owned: boolean; hops: number; cost: number;
}
/** Só a melhor opção de cada variedade em cada jogo. */
function best<M>(picks: Iterable<Pick<M>>): Pick<M>[] {
  const out = new Map<string, Pick<M>>();
  for (const p of picks) { const k = wildKey(p.pokemonId, p.base), cur = out.get(k); if (!cur || p.cost < cur.cost) out.set(k, p); }
  return [...out.values()].sort((a, b) => a.cost - b.cost || a.speciesId - b.speciesId || a.pokemonId - b.pokemonId || b.base - a.base);
}
/** Variedade → espécie, só para as que podem ir ao HOME. */
export type Storable = ReadonlyMap<number, number>;

function pickOf<M>(pokemonId: number, speciesId: number, base: number, method: M, level: number | null, extra: number, env: EaseEnv): Pick<M> {
  const hops = hopsToHome(base)!;
  return { pokemonId, speciesId, base, method, level, wild: env.wild.get(wildKey(pokemonId, base)), owned: hops === 0 && env.ownedSpecies.has(speciesId), hops, cost: speciesCost(pokemonId, speciesId, base, env) + extra };
}
export function rankLearners(options: readonly LearnOption[], storable: Storable, env: EaseEnv): Pick[] {
  return best(options.flatMap((o) => {
    const speciesId = storable.get(o.pokemonId), base = baseVg(o.vg);
    if (speciesId === undefined || hopsToHome(base) === null) return [];
    const caughtAt = env.wild.get(wildKey(o.pokemonId, base))?.max ?? 5;
    return [pickOf(o.pokemonId, speciesId, base, o.method, o.level || null, learnCost(o.method, o.level ?? 1, caughtAt), env)];
  }));
}

/** Habilidades comuns atuais por variedade: com uma só, todo exemplar sem Hidden Ability a tem. */
export function normalCounts(views: readonly AbilityView[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const v of views) for (const h of v.holders) if (!h.hidden && h.untilGeneration === 0) out.set(h.pokemonId, (out.get(h.pokemonId) ?? 0) + 1);
  return out;
}
/** Max Raid vem depois do Patch: os dados não dizem quais espécies trazem a Hidden Ability. */
const ABILITY_COST: Partial<Record<RouteMethod, number>> = { capture: 0, 'capture-legacy': 0, patch: 8, 'max-raid': 9, 'hidden-legacy': 10, 'fused-form': 12 };
const abilityCost = (method: RouteMethod, pokemonId: number, normals: ReadonlyMap<number, number>) => {
  const c = ABILITY_COST[method];
  return c === undefined ? null : c === 0 && (normals.get(pokemonId) ?? 1) > 1 ? 2 : c;
};
/** Sem presença confirmada em jogo anterior (os dados só dizem "algum jogo"), exige encontro registrado naquele jogo. */
export function rankHolders(view: AbilityView, normals: ReadonlyMap<number, number>, storable: Storable, env: EaseEnv): Pick<RouteMethod>[] {
  return best(view.routes.flatMap((r) => {
    const h = r.holder, extra = h ? abilityCost(r.method, h.pokemonId, normals) : null;
    if (!h || extra === null || !storable.has(h.pokemonId)) return [];
    return [...new Set(r.games.map(baseVg))].filter((b) => hopsToHome(b) === 0 || (hopsToHome(b) !== null && env.wild.has(wildKey(h.pokemonId, b))))
      .map((b) => pickOf(h.pokemonId, h.speciesId, b, r.method, null, extra, env));
  }));
}

/** Os `n` mais fáceis, uma vez cada espécie. */
export function easiest<M>(picks: readonly Pick<M>[], n: number): Pick<M>[] {
  const seen = new Set<number>();
  return picks.filter((p) => !seen.has(p.speciesId) && seen.add(p.speciesId)).slice(0, n);
}
/** Os `n` mais fáceis de cada jogo; primeiro o jogo com a melhor opção. */
export function easiestByGame<M>(picks: readonly Pick<M>[], n: number): { base: number; picks: Pick<M>[] }[] {
  const games = new Map<number, Pick<M>[]>();
  for (const p of picks) games.set(p.base, [...(games.get(p.base) ?? []), p]);
  return [...games].map(([base, list]) => ({ base, picks: easiest(list, n) }));
}

// ---------------------------------------------------------------- combos
export const MAX_MOVES = 4;
export interface ComboMove { id: number; method: number; level: number | null }
export interface ComboAbility { key: string; method: RouteMethod; hidden: boolean }
/** Um Pokémon de um jogo e tudo o que ele resolve. `moves` guarda id, método e nível em um número: são centenas de milhares. */
export interface ComboSource { pokemonId: number; speciesId: number; base: number; moves: number[]; abilities: (ComboAbility & { cost: number })[]; cost: number }
export interface Combo { pokemonId: number; speciesId: number; base: number; hops: number; moves: ComboMove[]; ability: ComboAbility | null; /** Outros faltantes que ele também aprende, trocando os movimentos. */ more: number; wild: Wild | undefined; owned: boolean; cost: number }

const pack = (id: number, method: number, level: number) => id * 2048 + method * 128 + level;
const unpack = (n: number): ComboMove => ({ id: Math.floor(n / 2048), method: Math.floor(n / 128) % 16, level: n % 128 || null });

export interface ComboTargets { /** Movimento → só existe por quem passa pelo Bank. */ moves: ReadonlyMap<number, boolean>; /** Habilidade → idem. */ abilities: ReadonlyMap<string, boolean> }

/**
 * Lê uma geração de learnsets. Jogos antigos só entram pelo que DEPENDE do Bank: o resto sai mais fácil de um jogo de Switch.
 * `holders`: habilidades procuradas de cada variedade.
 */
export function addSources(out: ComboSource[], learn: LearnSet, targets: ComboTargets, holders: ReadonlyMap<number, AbilityView[]>, normals: ReadonlyMap<number, number>, storable: Storable, env: EaseEnv): void {
  for (const [id, byVg] of Object.entries(learn)) {
    const pokemonId = Number(id), speciesId = storable.get(pokemonId);
    if (speciesId === undefined) continue;
    const games = new Map<number, Map<number, [cost: number, packed: number]>>();
    for (const [vgKey, byMethod] of Object.entries(byVg)) {
      const vg = Number(vgKey), base = baseVg(vg), hops = hopsToHome(vg);
      if (hops === null) continue;
      const found = games.get(base) ?? new Map<number, [number, number]>();
      games.set(base, found);
      const caughtAt = env.wild.get(wildKey(pokemonId, base))?.max ?? 5;
      for (const [methodKey, list] of Object.entries(byMethod)) for (const e of list) {
        const [move, level] = Array.isArray(e) ? e : [e, 0], bank = targets.moves.get(move);
        if (bank === undefined || (hops > 0 && !bank)) continue;
        const method = Number(methodKey), cost = learnCost(method, level, caughtAt), cur = found.get(move);
        if (!cur || cost < cur[0]) found.set(move, [cost, pack(move, method, level)]);
      }
    }
    for (const [base, found] of games) {
      const abilities: ComboSource['abilities'] = [];
      for (const view of holders.get(pokemonId) ?? []) {
        if (hopsToHome(base)! > 0 && !targets.abilities.get(view.key)) continue;
        let top: ComboSource['abilities'][number] | null = null;
        for (const r of view.routes) {
          if (r.holder?.pokemonId !== pokemonId || !r.games.some((g) => baseVg(g) === base)) continue;
          const cost = abilityCost(r.method, pokemonId, normals);
          if (cost !== null && (!top || cost < top.cost)) top = { key: view.key, method: r.method, hidden: r.holder.hidden, cost };
        }
        if (top) abilities.push(top);
      }
      if (!found.size && !abilities.length) continue;
      out.push({ pokemonId, speciesId, base, moves: [...found.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[1]), abilities: abilities.sort((a, b) => a.cost - b.cost || a.key.localeCompare(b.key)), cost: speciesCost(pokemonId, speciesId, base, env) });
    }
  }
}

/**
 * Menor lista de exemplares que o app consegue montar: a cada passo escolhe quem resolve mais faltantes ainda sem dono (até 4 movimentos e
 * 1 habilidade). 50 pontos de custo valem um faltante, então um caminho muito mais longo só compensa se render mais.
 */
export function planCombos(sources: readonly ComboSource[], missing: { moves: ReadonlySet<number>; abilities: ReadonlySet<string> }, env: EaseEnv, game: number | null = null): Combo[] {
  const moves = new Set(missing.moves), abilities = new Set(missing.abilities);
  const list = game === null ? sources : sources.filter((s) => s.base === game);
  const take = (s: ComboSource) => {
    const picked: number[] = [];
    for (const m of s.moves) if (moves.has(Math.floor(m / 2048))) { picked.push(m); if (picked.length === MAX_MOVES) break; }
    return { picked, ability: s.abilities.find((a) => abilities.has(a.key)) ?? null };
  };
  const scoreOf = (s: ComboSource) => {
    const { picked, ability } = take(s), gain = picked.length + (ability ? 1 : 0);
    if (!gain) return -Infinity;
    const learning = picked.reduce((n, m) => { const u = unpack(m); return n + learnCost(u.method, u.level ?? 0, env.wild.get(wildKey(s.pokemonId, s.base))?.max ?? 5); }, 0);
    return gain - (s.cost + learning / MAX_MOVES + (ability?.cost ?? 0)) / 50;
  };
  // o ganho só diminui conforme os faltantes acabam, então a nota antiga é um teto: basta reavaliar quem está na frente
  const score = list.map(scoreOf);
  const out: Combo[] = [];
  for (;;) {
    let top = -1;
    for (let i = 0; i < score.length; i++) if (score[i]! > -Infinity && (top < 0 || score[i]! > score[top]!)) top = i;
    if (top < 0) break;
    const s = list[top]!, now = scoreOf(s);
    if (now < score[top]! - 1e-9) { score[top] = now; continue; }
    const { picked, ability } = take(s), hops = hopsToHome(s.base)!;
    for (const m of picked) moves.delete(Math.floor(m / 2048));
    if (ability) abilities.delete(ability.key);
    const chosen = new Set(picked);
    out.push({
      pokemonId: s.pokemonId, speciesId: s.speciesId, base: s.base, hops, moves: picked.map(unpack), ability: ability && { key: ability.key, method: ability.method, hidden: ability.hidden },
      more: s.moves.filter((m) => !chosen.has(m) && missing.moves.has(Math.floor(m / 2048))).length, wild: env.wild.get(wildKey(s.pokemonId, s.base)), owned: hops === 0 && env.ownedSpecies.has(s.speciesId), cost: s.cost,
    });
    score[top] = scoreOf(s);
  }
  const gain = (c: Combo) => c.moves.length + (c.ability ? 1 : 0);
  // primeiro o que tem prazo: o Bank encerra, os jogos de Switch não
  return out.sort((a, b) => Number(b.hops > 0) - Number(a.hops > 0) || gain(b) - gain(a) || a.cost - b.cost || a.speciesId - b.speciesId);
}
