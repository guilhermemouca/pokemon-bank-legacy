import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import abRaw from '../src/catalog/ab/abilities.json';
import mvRaw from '../src/catalog/mv/moves.json';
import { parseAbCatalog } from '../src/catalog/ab';
import { parseMvCatalog } from '../src/catalog/mv';
import { classifyForm, isBlocked } from '../src/catalog/home-forms';
import { abilityNeedsBank, abilityRowOf, buildAbilityViews, type AbilityView } from '../src/domain/abilitydex';
import { addSources, addWild, baseVg, coveredBy, easiest, easiestByGame, hopsToHome, normalCounts, planCombos, rankHolders, rankLearners, speciesFacts, wildKindOf, type ComboSource, type EaseEnv, type WildIndex } from '../src/domain/easiest';
import { SWITCH_VGS, buildViews, hasBit, learnOptions, moveNeedsBank, moveRowOf } from '../src/domain/movedex';
import type { LearnSet } from '../src/importer/types';

const readJson = <T = any>(p: string): T => JSON.parse(readFileSync(`public/data/v1/${p}`, 'utf8'));
const core = readJson('core.json'), forms = readJson('forms.json'), index = readJson('index.json').rows, table = readJson('pokemon.json').rows;
const species = index.map((r: any) => ({ id: r[0], identifier: r[1], name: r[2], evolvesFromId: r[4], flags: r[6] }));
const byId = new Map<number, any>(species.map((s: any) => [s.id, s]));
const blocked = new Set<number>();
for (const [id, info] of Object.entries<any>(forms.species)) for (const [key, pid, kind] of info.f) if (pid !== Number(id) && isBlocked(classifyForm(byId.get(Number(id)).identifier, key, kind))) blocked.add(pid);
const storable = new Map<number, number>(table.filter((r: any) => !blocked.has(r[0])).map((r: any) => [r[0], r[1]]));
const wild: WildIndex = new Map();
const versions = new Map<number, number>(core.versions.map((v: any) => [v.id, v.versionGroupId]));
const methodName = new Map<number, string>(core.encounterMethods.map((m: any) => [m.id, m.identifier]));
for (let g = 3; g <= 8; g++) addWild(wild, readJson(`encounters/g${g}.json`), versions, (id) => wildKindOf(methodName.get(id)!));
const env: EaseEnv = { species: speciesFacts(species), wild, covered: coveredBy(wild), ownedSpecies: new Set(), ownedGames: null };
const moves = buildViews(readJson('moves.json').rows.map(moveRowOf), parseMvCatalog(mvRaw));
const abilities = buildAbilityViews({
  rows: readJson('abilities.json').rows.map(abilityRowOf), map: readJson('abilitymap.json'), pokemon: table, forms, speciesBank: readJson('speciesbank.json'), cat: parseAbCatalog(abRaw),
  speciesName: new Map(species.map((s: any) => [s.id, s])), vgGeneration: new Map(core.versionGroups.map((g: any) => [g.id, g.generationId])),
});
const normals = normalCounts(abilities);
const move = (ident: string) => moves.find((m) => m.row.identifier === ident)!;
const optionsOf = (ident: string) => { const id = move(ident).row.id; return learnOptions(readJson(`movelearn/m${String(Math.floor(id / 25)).padStart(2, '0')}.json`)[id], 1); };

function sourcesFor(onlyBank: boolean) {
  const m = new Map(moves.filter((v) => v.eligibility === 'eligible' && (!onlyBank || moveNeedsBank(v))).map((v) => [v.row.id, !SWITCH_VGS.some((g) => hasBit(v.row.vgMask, g - 1))]));
  const wanted = abilities.filter((v) => v.eligibility === 'eligible' && (!onlyBank || abilityNeedsBank(v)));
  const a = new Map(wanted.map((v) => [v.key, v.bank !== 'switch']));
  const holders = new Map<number, AbilityView[]>();
  for (const v of wanted) for (const id of new Set(v.routes.flatMap((r) => r.holder?.pokemonId ?? []))) holders.set(id, [...(holders.get(id) ?? []), v]);
  const out: ComboSource[] = [];
  for (const g of onlyBank ? [3, 4, 5, 6, 7] : [3, 4, 5, 6, 7, 8, 9]) addSources(out, readJson<LearnSet>(`learnsets/g${g}.json`), { moves: m, abilities: a }, holders, normals, storable, env);
  return { sources: out, missing: { moves: new Set(m.keys()), abilities: new Set(a.keys()) } };
}

describe('Mais fáceis de obter', () => {
  it('conta as transferências até o HOME e junta expansões ao jogo-base', () => {
    expect([20, 25, 30, 18, 15, 14, 10, 7, 13, 32].map(hopsToHome)).toEqual([0, 0, 0, 1, 1, 2, 3, 4, 5, null]);
    expect([22, 27, 31, 18].map(baseVg)).toEqual([20, 25, 30, 18]);
  });
  it('soma só os níveis do mesmo lugar e não trata presente como selvagem', () => {
    const w: WildIndex = new Map();
    addWild(w, { 1: [[10, 1, 5, 1, 3, 3, 20, []], [10, 1, 5, 1, 4, 6, 15, []], [10, 1, 6, 1, 2, 2, 30, []], [11, 1, 5, 9, 5, 5, 100, []], [12, 1, 5, 8, 5, 5, 100, []], [12, 1, 5, 9, 9, 9, 100, []], [13, 1, 5, 7, 5, 5, 100, []]] }, new Map([[1, 20]]), (m) => (m === 9 ? 'fixed' : m === 8 ? 'raid' : m === 7 ? null : 'wild'));
    expect(w.get('10|20')).toEqual({ kind: 'wild', chance: 35, max: 6, versions: [1] });
    expect(w.get('11|20')).toEqual({ kind: 'fixed', chance: null, max: 5, versions: [1] });
    expect(w.get('12|20')).toEqual({ kind: 'raid', chance: null, max: 5, versions: [1] });
    expect(w.has('13|20')).toBe(false); // distribuição encerrada
    expect(['walk', 'static', 'max-raid', 'pokemon-ranger'].map(wildKindOf)).toEqual(['wild', 'fixed', 'raid', null]);
  });
  it('prefere jogo de Switch; sem ele, o caminho mais curto pelo Bank; e nunca repete a espécie', () => {
    const thunder = easiest(rankLearners(optionsOf('thunderbolt'), storable, env), 6);
    expect(thunder.every((p) => p.hops === 0)).toBe(true);
    expect(new Set(thunder.map((p) => p.speciesId)).size).toBe(6);
    const heal = easiest(rankLearners(optionsOf('heal-order'), storable, env), 3);
    expect(heal.map((p) => p.speciesId)).toEqual([416]); // só Vespiquen
    expect(heal[0]!.hops).toBe(1);
    for (const g of easiestByGame(rankLearners(optionsOf('thunderbolt'), storable, env), 3)) { expect(g.picks.length).toBeLessThanOrEqual(3); expect(g.picks.every((p) => p.base === g.base)).toBe(true); }
  });
  it('ter a espécie só ajuda em jogo de Switch: o HOME não devolve Pokémon ao 3DS', () => {
    const own = { ...env, ownedSpecies: new Set([416, 150]) };
    expect(rankLearners(optionsOf('heal-order'), storable, own).some((p) => p.owned)).toBe(false);
    const mewtwo = (e: EaseEnv) => rankLearners(optionsOf('thunderbolt'), storable, e).find((p) => p.speciesId === 150)!;
    expect(mewtwo(own)).toMatchObject({ owned: true, hops: 0 });
    expect(mewtwo(own).cost).toBeLessThan(mewtwo(env).cost);
  });
  it('habilidade de jogo antigo só cita o jogo em que o Pokémon tem encontro registrado', () => {
    for (const v of abilities.filter((x) => x.eligibility === 'eligible')) for (const p of rankHolders(v, normals, storable, env)) if (p.hops > 0) expect(wild.has(`${p.pokemonId}|${p.base}`)).toBe(true);
  });
});

describe('Combos: um exemplar, vários faltantes', () => {
  it.each([true, false])('cobre sem repetir, com até 4 movimentos e 1 habilidade (só Bank: %s)', (onlyBank) => {
    const { sources, missing } = sourcesFor(onlyBank);
    const t0 = performance.now();
    const combos = planCombos(sources, missing, env);
    const ms = performance.now() - t0;
    const got = combos.flatMap((c) => c.moves.map((m) => m.id)), ab = combos.flatMap((c) => (c.ability ? [c.ability.key] : []));
    expect(new Set(got).size).toBe(got.length);
    expect(new Set(ab).size).toBe(ab.length);
    expect(combos.every((c) => c.moves.length <= 4 && storable.has(c.pokemonId))).toBe(true);
    // todo movimento com aprendiz no recorte é resolvido por alguém
    const teachable = new Set(sources.flatMap((s) => s.moves.map((m) => Math.floor(m / 2048))));
    expect(new Set(got)).toEqual(teachable);
    const aprende = new Map(combos.map((c) => [c, sources.find((s) => s.pokemonId === c.pokemonId && s.base === c.base)!]));
    for (const [c, s] of aprende) for (const m of c.moves) expect(s.moves.some((x) => Math.floor(x / 2048) === m.id)).toBe(true);
    expect(ms).toBeLessThan(3000);
    if (onlyBank) expect(got.length).toBe(missing.moves.size);
  });
  it('movimento que existe em jogo de Switch nunca puxa um jogo antigo; o filtro de jogo é respeitado', () => {
    const { sources, missing } = sourcesFor(false);
    const combos = planCombos(sources, missing, env, 25);
    expect(combos.length).toBeGreaterThan(0);
    expect(combos.every((c) => c.base === 25)).toBe(true);
    const old = new Set(sources.filter((s) => hopsToHome(s.base)! > 0).flatMap((s) => s.moves.map((m) => Math.floor(m / 2048))));
    for (const id of old) expect(SWITCH_VGS.some((g) => hasBit(moves.find((v) => v.row.id === id)!.row.vgMask, g - 1))).toBe(false);
  });
});
