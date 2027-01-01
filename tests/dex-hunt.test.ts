import { describe, expect, it } from 'vitest';
import { nearlyDone } from '../src/domain/box-navigation';
import type { BoxEntry, BoxLayout } from '../src/domain/boxes';
import { conditionText, joinConditions, mergeEncounters, placeName } from '../src/domain/condition-text';
import { inFocus, isFocus, needsBank, pacePerDay, pairedKeys, tallyOrigins, type FocusContext } from '../src/domain/dex-focus';
import { groupEntries, missingText, sortEntries, type OrderContext } from '../src/domain/dex-order';
import { evolutionText, evolutionsTo } from '../src/domain/evolution-text';
import { easiestFirst, mergePlaces, placesByGame, preferEvolution, relevantEvolutions } from '../src/domain/hunt-plan';
import type { Spot } from '../src/domain/rank-spots';
import type { GoalState } from '../src/progress/schema';

const entry = (key: string, speciesId: number, kind: BoxEntry['kind'] = 'species') => ({ key, speciesId, speciesIdentifier: key.split('/')[0]!, pokemonId: speciesId, kind, label: key, formKey: '' }) as unknown as BoxEntry;
const shinx = entry('shinx', 403), luxio = entry('luxio', 404), luxioF = entry('luxio/female', 404, 'female'), rotom = entry('rotom/wash', 479, 'form');
const all = [shinx, luxio, luxioF, rotom];

describe('Recortes da living dex', () => {
  const states: Record<string, GoalState> = { shinx: 'obtained', luxio: 'pending' };
  const members = [{ entry: shinx }, { entry: luxio, from: 'shinx' }, { entry: luxioF, from: 'shinx' }];
  const ctx = (over: Partial<Record<string, GoalState>> = {}) => ({ state: (k: string) => over[k] ?? states[k] ?? 'pending', origin: () => 'game:diamond', paired: pairedKeys(all),
    families: { byKey: new Map(members.map((m) => [m.entry.key, { members }])) } }) as unknown as FocusContext;
  it('“Falta evoluir” pede pré-evolução obtida e o próprio faltando', () => {
    expect(all.filter((e) => inFocus('evolve', e, ctx())).map((e) => e.key)).toEqual(['luxio', 'luxio/female']);
    expect(all.filter((e) => inFocus('evolve', e, ctx({ shinx: 'pending' })))).toEqual([]);
    expect(inFocus('evolve', luxio, ctx({ luxio: 'obtained' }))).toBe(false);
  });
  it('separa sexo, formas e o que falta levar ao HOME', () => {
    expect(all.filter((e) => inFocus('sex', e, ctx())).map((e) => e.key)).toEqual(['luxio', 'luxio/female']);
    expect(all.filter((e) => inFocus('forms', e, ctx())).map((e) => e.key)).toEqual(['rotom/wash']);
    expect(all.filter((e) => inFocus('home', e, ctx())).map((e) => e.key)).toEqual(['shinx']);
    expect(inFocus('home', shinx, ctx({ shinx: 'registration_confirmed' }))).toBe(false);
  });
  it('o Bank só conta enquanto o Pokémon não chegou ao HOME', () => {
    expect(inFocus('bank', shinx, ctx())).toBe(true);
    expect(inFocus('bank', shinx, ctx({ shinx: 'transferred' }))).toBe(false);
    expect([needsBank('game:diamond'), needsBank('game:red-vc'), needsBank('game:sword'), needsBank('game:lets-go-pikachu'), needsBank(null)]).toEqual([true, true, false, false, false]);
    expect([isFocus('bank'), isFocus('x')]).toEqual([true, false]);
  });
  it('ordena as origens pelo prazo e depois pelo que falta', () => {
    const origin: Record<string, string> = { shinx: 'game:sword', luxio: 'game:sword', 'luxio/female': 'game:diamond' };
    const t = tallyOrigins(all, (k) => origin[k] ?? null, () => true);
    expect(t.map((x) => [x.missing, x.bank])).toEqual([[1, true], [2, false]]);
    expect([pacePerDay(100, 10 * 86_400_000), pacePerDay(0, 1), pacePerDay(5, -1)]).toEqual([10, null, null]);
    expect([nearlyDone({ done: 25, total: 30 }), nearlyDone({ done: 30, total: 30 }), nearlyDone({ done: 24, total: 30 })]).toEqual([true, false, false]);
  });
});

describe('Ordem e seções', () => {
  const boxes = [{ id: 'b1', name: 'Sinnoh 1', index: 0, slots: ['luxio', 'shinx'] }, { id: 'b2', name: 'Sinnoh Females', index: 1, slots: ['luxio/female'] }];
  const at = (k: string, boxIndex: number, slot: number) => [k, [{ boxIndex, boxId: boxes[boxIndex]!.id, boxName: boxes[boxIndex]!.name, slot, row: 1, column: slot + 1 }]] as const;
  const layout = { boxes, locations: new Map([at('luxio', 0, 0), at('shinx', 0, 1), at('luxio/female', 1, 0)]), entries: new Map(all.map((e) => [e.key, e])) } as unknown as BoxLayout;
  const ctx: OrderContext = { layout, state: (k) => (k === 'shinx' ? 'obtained' : 'pending'), desired: (k) => (k === 'rotom/wash' ? null : 'game:diamond'), obtained: () => null };
  it('ordena por coluna nos dois sentidos e, sem ordem, preserva as caixas', () => {
    expect(sortEntries(all, { column: 'name', direction: 'ascending' }, ctx).map((e) => e.key)).toEqual(['luxio', 'luxio/female', 'rotom/wash', 'shinx']);
    expect(sortEntries(all, { column: 'name', direction: 'descending' }, ctx)[0]!.key).toBe('shinx');
    expect(sortEntries(all, null, ctx)).toEqual(all);
  });
  it('a seção conta também os obtidos que o filtro escondeu', () => {
    const [s] = groupEntries([luxio], [shinx, luxio], 'origin', ctx, (k) => k === 'shinx');
    expect([s!.entries.length, s!.done, s!.total]).toEqual([1, 1, 2]);
    expect(groupEntries([rotom, luxio], all, 'origin', ctx, () => false).at(-1)!.label).toBe('Sem origem definida');
  });
  it('a lista para levar diz o jogo ou a posição', () => {
    expect(missingText([luxio], 'origin', ctx)).toMatch(/\(1\)\n#0404 luxio$/);
  });
});

describe('Como pegar', () => {
  const spot = (game: string, chance: number | null, o: { conditions?: string[]; direct?: boolean; owned?: boolean; area?: string } = {}) => ({
    entry: { start: game, directness: o.direct === false ? 'indirect' : 'direct', owned: o.owned ?? null }, line: { chance, location: 'Route 1', locationSlug: 'route-1', area: o.area ?? 'Area', method: 'Walk', minLevel: 2, maxLevel: 4, conditions: o.conditions ?? [] } }) as unknown as Spot;
  it('reúne só condições simples e nunca soma chances', () => {
    const p = mergePlaces([spot('a', 20, { conditions: ['time-day'] }), spot('a', 20, { conditions: ['time-night'] }), spot('a', 20), spot('a', 10)]);
    expect(p.map((x) => [x.chance, x.conditions])).toEqual([[20, 'Dia ou noite'], [20, ''], [10, '']]);
  });
  it('junta versões com a mesma lista', () => {
    expect(placesByGame(mergePlaces([spot('gold', 20), spot('silver', 20), spot('crystal', 30)])).map((g) => g.games)).toEqual([['gold', 'silver'], ['crystal']]);
  });
  it('prefere o jogo que a pessoa tem e a captura direta que não é rara', () => {
    expect(easiestFirst([spot('x', 40, { direct: false }), spot('y', 20), spot('z', 1)]).map((s) => s.entry.start)).toEqual(['y', 'x', 'z']);
    expect(easiestFirst([spot('y', 20), spot('z', 1, { owned: true })])[0]!.entry.start).toBe('z');
  });
  it('sugere evoluir quando não há captura ou ela é rara', () => {
    const [rare, good] = mergePlaces([spot('a', 1), spot('a', 30)]);
    expect([preferEvolution(undefined, true), preferEvolution(rare, true), preferEvolution(good, true), preferEvolution(rare, false)]).toEqual([true, true, false, false]);
  });
  it('escreve o requisito de evolução e escolhe o da geração', () => {
    expect(evolutionText({ trigger: 'level-up', condition: { minLevel: 15 } })).toBe('no nível 15');
    expect(evolutionText({ trigger: 'use-item', condition: { item: 'thunder-stone' } })).toBe('com Thunder Stone');
    expect(evolutionText({ trigger: 'trade', condition: { heldItem: 'metal-coat' } })).toBe('por troca, segurando Metal Coat');
    const list = [{ to: 404, trigger: 'level-up', condition: { locationId: 1 }, versionGroupId: 4 }, { to: 404, trigger: 'level-up', condition: { locationId: 2 }, versionGroupId: 6 }];
    expect(relevantEvolutions(evolutionsTo(luxio, list), (e) => e.versionGroupId!, 6)).toEqual([list[1]]);
  });
});

describe('Condições de encontro em português', () => {
  it('aceita o identificador e o nome formatado; o desconhecido fica como está', () => {
    expect([conditionText('radar-off'), conditionText('Time Night'), conditionText('Algo Novo')]).toEqual(['Sem Poké Radar', 'Noite', 'Algo Novo']);
  });
  it('junta condições e apaga a lista quando uma linha não exige nada', () => {
    expect(joinConditions(['Com Ruby no slot de GBA', 'Com Sapphire no slot de GBA'])).toBe('Com Ruby ou Sapphire no slot de GBA');
    expect(joinConditions(['Dia', ''])).toBe('');
    expect(mergeEncounters([{ method: 'A pé', chance: 10, rest: 'Dia' }, { method: 'A pé', chance: 10, rest: '' }])).toHaveLength(2);
  });
  it('tira o “Area” vazio e escreve os andares como no jogo', () => {
    expect([placeName('Azalea Town', 'Area'), placeName('Mt. Silver', '2f'), placeName('Union Cave', 'B1f')]).toEqual(['Azalea Town', 'Mt. Silver · 2F', 'Union Cave · B1F']);
  });
});
