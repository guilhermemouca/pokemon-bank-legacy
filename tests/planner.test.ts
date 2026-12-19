import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import {
  buildOpportunities, commonLearnVg, effectiveBank, emptyNeed, filterOpportunities, groupOpportunities, levelFor, mergeNeeds, mergeOrigin, NO_PLANNER_FILTERS,
  planSpecimens, sortOpportunities, urgencyOf, type LearnOpt, type Objective, type Opportunity, type RouteInfo,
} from '../src/domain/planner';
import {
  DEFAULT_PLANNER_PREFS, EMPTY_TASKS, PLANNER_PREFS_KEY, PLANNER_TASKS_KEY, makeSteps, newTaskId, normalizePlannerPrefs, normalizeTasks,
} from '../src/progress/planner-store';
import { openProgressDb } from '../src/progress/db';
import { makeBackup, parseBackup } from '../src/progress/backup';
import { candidateDraft, originTaskKey, taskEncounterSummary, taskSelectionKey } from '../src/planner/task-drafts';

const BEFORE = '2026-12-17T12:00:00Z', AFTER = '2027-03-01T00:00:00Z';
const obj = (id: string, o: Partial<Objective> = {}): Objective => ({
  id, module: 'origin-living-dex', title: id, assessment: 'confirmed', species: 'pikachu', form: null, need: emptyNeed(), bank: 'none', availability: 'available', grade: 'documented', gaps: [], alternatives: [], ...o,
});
const learn = (...vgs: number[]): LearnOpt[] => vgs.map((vg) => ({ vg, level: null, method: 4 }));
const mv = (m: string, l: Record<string, LearnOpt[]>, bank: Objective['bank'] = 'required'): Objective =>
  obj(`mv:${m}`, { module: 'move-dex', species: null, move: m, learners: l, need: { ...emptyNeed(), moves: [m] }, bank });
const names = { nameOf: (s: string) => s };

describe('Compatibilidade de exigências', () => {
  it('origens: interseção de grupos; jogo exato exige grupo compatível', () => {
    expect(mergeOrigin({ groups: ['group:a', 'group:b'] }, { groups: ['group:b'] })).toEqual({ groups: ['group:b'] });
    expect(mergeOrigin({ groups: ['group:a'] }, { groups: ['group:b'] })).toBeNull();
    expect(mergeOrigin(undefined, { groups: ['group:b'] })).toEqual({ groups: ['group:b'] });
  });
  it('OT próprio × OT fixo, habilidades diferentes e mais de 4 movimentos são conflitos', () => {
    expect(mergeNeeds({ ...emptyNeed(), ot: 'own' }, { ...emptyNeed(), ot: 'fixed' }).need).toBeNull();
    expect(mergeNeeds({ ...emptyNeed(), ot: 'own' }, { ...emptyNeed(), ot: 'any' }).need?.ot).toBe('own');
    expect(mergeNeeds({ ...emptyNeed(), ability: 'a' }, { ...emptyNeed(), ability: 'b' }).need).toBeNull();
    expect(mergeNeeds({ ...emptyNeed(), moves: ['a', 'b', 'c'] }, { ...emptyNeed(), moves: ['d', 'e'] }).need).toBeNull();
    expect(mergeNeeds({ ...emptyNeed(), level: 20 }, { ...emptyNeed(), level: 50 }).need?.level).toBe(50);
  });
  it('OT desconhecido não conflita, mas gera ressalva (não presume)', () => {
    const m = mergeNeeds({ ...emptyNeed(), ot: 'own' }, { ...emptyNeed(), ot: 'unknown' });
    expect(m.need?.ot).toBe('own');
    expect(m.caveats.length).toBe(1);
  });
  it('simultaneidade de movimentos exige grupo de versões em comum; sem dados não é presumida', () => {
    expect(commonLearnVg([learn(1, 2), learn(2, 3)])).toBe(2);
    expect(commonLearnVg([learn(1), learn(3)])).toBeNull();
    expect(commonLearnVg([learn(1), []])).toBeNull();
    expect(levelFor([[{ vg: 2, level: 10, method: 1 }], [{ vg: 2, level: 30, method: 1 }]], 2)).toBe(30);
  });
});

describe('Exemplares planejados', () => {
  it('Dex + Special + HC compatíveis compartilham um exemplar; OT fixo exige outro', () => {
    const dex = obj('dex:pikachu', { need: { ...emptyNeed(), ot: 'own' } });
    const hc = obj('hc:x:0', { module: 'home-challenges', need: { ...emptyNeed(), origin: { groups: ['group:lgpe'], games: ['game:lets-go-pikachu'] } } });
    const sp = obj('sp:event', { module: 'special-pokemon', need: { ...emptyNeed(), ot: 'fixed', otName: 'Ash' } });
    const { plans } = planSpecimens('pikachu', [dex, hc, sp], [], []);
    expect(plans).toHaveLength(2);
    const shared = plans.find((p) => p.objectives.length === 2)!;
    expect(shared.objectives.map((o) => o.id).sort()).toEqual(['dex:pikachu', 'hc:x:0']);
    expect(plans.find((p) => p.objectives[0]!.id === 'sp:event')!.objectives).toHaveLength(1);
  });
  it('regras do Dex (OT próprio) não vazam: movimentos/HC sem OT aceitam qualquer exemplar', () => {
    const hc = obj('hc:a', { module: 'home-challenges' });
    const move = mv('tackle', { pikachu: learn(5) });
    const { plans } = planSpecimens('pikachu', [hc], [move], []);
    expect(plans).toHaveLength(1);
    expect(plans[0]!.need.ot).toBe('any');
  });
  it('máximo de 4 movimentos por exemplar; o 5º exige exemplar distinto', () => {
    const moves = ['a', 'b', 'c', 'd', 'e'].map((m) => mv(m, { pikachu: learn(7) }));
    const { plans } = planSpecimens('pikachu', [obj('dex:pikachu')], moves, []);
    expect(plans).toHaveLength(2);
    expect(plans[0]!.need.moves).toHaveLength(4);
    expect(plans[1]!.distinct).toBe(true);
  });
  it('movimentos aprendidos em jogos diferentes não são presumidos simultâneos', () => {
    const { plans } = planSpecimens('pikachu', [obj('dex:pikachu')], [mv('a', { pikachu: learn(5) }), mv('b', { pikachu: learn(8) })], []);
    expect(plans).toHaveLength(2);
  });
  it('habilidades distintas exigem exemplares distintos', () => {
    const ab = (k: string) => obj(`ab:${k}`, { module: 'ability-dex', species: null, ability: k, holders: { pikachu: [{ hidden: false, variety: 'pikachu' }] }, need: { ...emptyNeed(), ability: k } });
    const { plans } = planSpecimens('pikachu', [obj('dex:pikachu')], [], [ab('static'), ab('lightning-rod')]);
    expect(plans).toHaveLength(2);
  });
  it('formas diferentes nunca compartilham exemplar', () => {
    const { plans } = planSpecimens('pikachu', [obj('a', { form: 'pikachu/cap' }), obj('b')], [], []);
    expect(plans).toHaveLength(2);
  });
});

describe('Oportunidades', () => {
  it('movimento só entra em espécie âncora ou possuída; sem hospedeiro fica aberto', () => {
    const dex = obj('dex:pikachu');
    const m1 = mv('thunderbolt', { pikachu: learn(5), raichu: learn(5) });
    const m2 = mv('surf', { squirtle: learn(5) });
    const r = buildOpportunities([dex, m1, m2], names);
    expect(r.opportunities).toHaveLength(1);
    expect(r.opportunities[0]!.objectives.map((o) => o.id).sort()).toEqual(['dex:pikachu', 'mv:thunderbolt']);
    expect(r.openObjectives.map((o) => o.id)).toEqual(['mv:surf']);
  });
  it('espécie possuída hospeda movimento sem âncora (Pokémon já possuído)', () => {
    const r = buildOpportunities([mv('surf', { squirtle: learn(5) })], { ...names, owned: (s) => (s === 'squirtle' ? [{ key: 'squirtle', species: 'squirtle', kind: 'same', state: 'obtained', originSatisfied: 'unknown', actions: [] }] : []) });
    expect(r.opportunities).toHaveLength(1);
    expect(r.opportunities[0]!.owned).toHaveLength(1);
  });
  it('um movimento nunca é contado em duas espécies', () => {
    const r = buildOpportunities([obj('d1', { species: 'a' }), obj('d2', { species: 'b' }), mv('x', { a: learn(1), b: learn(1) })], names);
    expect(r.opportunities.flatMap((o) => o.objectives).filter((o) => o.id === 'mv:x')).toHaveLength(1);
  });
  it('pendência confirmada e não avaliada ficam separadas; a oportunidade é confirmada se algum objetivo for', () => {
    const r = buildOpportunities([obj('a', { assessment: 'not-assessed' }), obj('b', { species: 'eevee', assessment: 'not-assessed' })], names);
    expect(r.opportunities.every((o) => o.assessment === 'not-assessed')).toBe(true);
    const mixed = buildOpportunities([obj('a', { assessment: 'not-assessed' }), obj('c')], names);
    expect(mixed.opportunities[0]!.assessment).toBe('confirmed');
  });
});

const route = (p: Partial<RouteInfo>): RouteInfo => ({ status: 'resolved', start: 'game:x', startLabel: 'X', hops: [], hopLabels: [], steps: 2, bank: 'none', methodStatus: 'available', methods: [], ownedGame: null, alternatives: 0, caveats: [], encounterMethods: [], ...p });
const opp = (id: string, objs: Objective[], r?: RouteInfo, extra: Partial<Opportunity> = {}): Opportunity => ({
  id, species: id, form: null, speciesName: id, objectives: objs, need: emptyNeed(), learnVg: null, caveats: [], distinct: false, specimensForSpecies: 1, owned: [], assessment: 'confirmed', ...(r ? { route: r } : {}), ...extra,
});

describe('Urgência e ordenação', () => {
  it('Bank exigido é o mais urgente; depois do prazo vira inalcançável (rank 4), não urgente', () => {
    const o = opp('a', [obj('1', { bank: 'required' })]);
    expect(urgencyOf(o, BEFORE)).toBe(0);
    expect(urgencyOf(o, AFTER)).toBe(4);
    expect(urgencyOf(opp('b', [obj('2', { bank: 'none' })]), BEFORE)).toBe(3);
  });
  it('rota futura/histórica que dispensa o Bank NÃO elimina a urgência; rota atual sem Bank, sim', () => {
    const base = [obj('1', { bank: 'required', alternatives: ['Alternativa anunciada'] })];
    expect(effectiveBank(opp('a', base, route({ bank: 'none', methodStatus: 'future' })))).toBe('required');
    expect(effectiveBank(opp('b', base, route({ bank: 'none', methodStatus: 'historical' })))).toBe('required');
    expect(effectiveBank(opp('c', base, route({ bank: 'none', methodStatus: 'available' })))).toBe('none');
    expect(effectiveBank(opp('d', base, route({ bank: 'required', methodStatus: 'available' })))).toBe('required');
    expect(effectiveBank(opp('e', [obj('9', { bank: 'none' })], route({ bank: 'required', methodStatus: 'conditional' })))).toBe('required');
    expect(effectiveBank(opp('f', base, route({ bank: 'required', methodStatus: 'available', bankFree: true })))).toBe('optional');
  });
  const list = [
    opp('x', [obj('1', { bank: 'none' })], route({ steps: 4, ownedGame: false }), { encounter: { status: 'ready', lines: [], bestChance: 10 } }),
    opp('y', [obj('2', { bank: 'required' }), obj('3', { bank: 'none' })], route({ steps: 1, ownedGame: true, bank: 'required' }), { specimensForSpecies: 2, encounter: { status: 'ready', lines: [], bestChance: 40 } }),
    opp('z', [obj('4', { bank: 'optional' })], undefined),
  ];
  it('ordena por cada critério; valores desconhecidos vão para o fim e nada é estimado', () => {
    const ids = (s: Parameters<typeof sortOpportunities>[1]) => sortOpportunities(list, s, BEFORE).map((o) => o.id);
    expect(ids('urgency')).toEqual(['y', 'z', 'x']);
    expect(ids('objectives')[0]).toBe('y');
    expect(ids('specimens')[0]).not.toBe('y');
    expect(ids('chance')).toEqual(['y', 'x', 'z']);
    expect(ids('steps')).toEqual(['y', 'x', 'z']);
    expect(ids('resources')).toEqual(['y', 'x', 'z']);
  });
  it('filtros e agrupamentos', () => {
    expect(filterOpportunities(list, { ...NO_PLANNER_FILTERS, bank: 'required' }).map((o) => o.id)).toEqual(['y']);
    expect(filterOpportunities(list, { ...NO_PLANNER_FILTERS, game: 'game:x' })).toHaveLength(2);
    expect(filterOpportunities(list, { ...NO_PLANNER_FILTERS, query: 'z' }).map((o) => o.id)).toEqual(['z']);
    const g = groupOpportunities(list, 'urgency', BEFORE, (x) => x);
    expect(g.map((b) => b.key)).toEqual(['0', '1', '3']);
    const byGame = groupOpportunities(list, 'game', BEFORE, (x) => x);
    expect(byGame.at(-1)!.label).toBe('Rota ainda não calculada');
    expect(groupOpportunities(list, 'objective', BEFORE, (x) => x)[0]?.items.map((o) => o.id)).toEqual(['x', 'y', 'z']);
  });
  it('combina jogo possuído e origem compatível sem assumir fatos ausentes', () => {
    const owned = [{ key: 'fixture', species: 'fixture', kind: 'same', state: 'obtained', originSatisfied: 'yes', actions: [] }] as const;
    const candidates = [list[0]!, { ...list[1]!, owned: [{ ...owned[0], actions: [] }] }, list[2]!];
    expect(filterOpportunities(candidates, { ...NO_PLANNER_FILTERS, ownedGameOnly: true, ownedOriginOnly: true }).map((o) => o.id)).toEqual(['y']);
    expect(filterOpportunities(list, { ...NO_PLANNER_FILTERS, ownedOriginOnly: true })).toEqual([]);
  });
});

describe('Rascunhos da lista pessoal', () => {
  it('conserva a forma do objetivo e distingue candidatos alternativos', () => {
    expect(originTaskKey('fixture', ['dex:fixture/form', 'mv:move'])).toBe('fixture/form');
    expect(originTaskKey('fixture', ['mv:move'])).toBe('fixture');
    expect(taskSelectionKey('fixture', ['b', 'a', 'a'])).toBe(taskSelectionKey('fixture', ['a', 'b']));
    expect(taskSelectionKey('fixture', ['a'])).not.toBe(taskSelectionKey('alternative', ['a']));
  });
  it('mantém ressalvas quando um candidato sintético vira tarefa', () => {
    const draft = candidateDraft({ name: 'Exemplo', species: 'fixture', owned: false, objectiveIds: ['mv:a', 'ab:b'], moveIds: ['move'], ability: 'ability', hiddenAbility: true, needsBreeding: true, level: 20, learnVg: null, simultaneity: 'unverified', bank: 'unknown', routeStatus: 'unverified', caveats: ['Rota em verificação.'], score: 0 }, (id) => id);
    expect(draft.summary).toContain('Rota em verificação.');
    expect(draft.steps.every((step) => !step.done)).toBe(true);
    expect(draft.steps.some((step) => step.text.includes('habilidade oculta'))).toBe(true);
  });
  it('usa até três encontros consultados, sem duplicar e sem supor o local', () => {
    const line = { location: 'Área de teste', area: 'Zona', method: 'Método de teste', minLevel: 2, maxLevel: 4, chance: null, conditions: ['Condição de teste'], wild: true };
    const encounters = { status: 'ready', lines: [line, line, ...['B', 'C', 'D'].map((area) => ({ ...line, area }))], bestChance: null } as const;
    const ready = { ...encounters, lines: [...encounters.lines] };
    expect(taskEncounterSummary(undefined, ready)).toEqual([]);
    const summary = taskEncounterSummary(route({ startLabel: 'Jogo de teste' }), ready);
    expect(summary).toHaveLength(4);
    expect(summary[0]).toContain('nível 2–4 · Condição de teste');
    expect(summary[3]).toContain('demais encontros');
  });
});

describe('Lista pessoal: persistência, backup e isolamento', () => {
  it('normalização tolera dados corrompidos', () => {
    expect(normalizeTasks(null)).toEqual(EMPTY_TASKS);
    expect(normalizeTasks({ tasks: [{ id: 'a', title: 1, steps: [{ text: 'x' }, 5] }, { id: 'a' }, null] }).tasks).toHaveLength(1);
    expect(normalizePlannerPrefs({ modules: ['move-dex', 'x'], sort: 'zzz' })).toMatchObject({ modules: ['move-dex'], sort: 'urgency', includeNotAssessed: false });
    expect(normalizePlannerPrefs(undefined)).toEqual(DEFAULT_PLANNER_PREFS);
  });
  it('exporta, restaura e persiste entre reaberturas, em banco isolado', async () => {
    const factory = new IDBFactory();
    const db = await openProgressDb(factory);
    const t = { version: 1 as const, tasks: [{ id: newTaskId([]), title: 'Pikachu', summary: ['s'], species: 'pikachu', objectiveIds: ['dex:pikachu'], note: 'nota', steps: makeSteps(['a', 'b']), done: false, createdAt: 't', updatedAt: 't' }] };
    await db.setSetting(PLANNER_TASKS_KEY, t);
    await db.setSetting(PLANNER_PREFS_KEY, { ...DEFAULT_PLANNER_PREFS, sort: 'steps' });
    const snap = await db.snapshot('x');
    const parsed = parseBackup(JSON.stringify(makeBackup(snap.progress, snap.settings, new Date(BEFORE))));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const target = await openProgressDb(new IDBFactory());
    await target.replaceAll(parsed.backup.data, parsed.backup.settings);
    expect(normalizeTasks(await target.getSetting(PLANNER_TASKS_KEY))).toEqual(t);
    expect(normalizePlannerPrefs(await target.getSetting(PLANNER_PREFS_KEY)).sort).toBe('steps');
    db.close(); target.close();
  });
  it('backup antigo, sem chaves do planejador, restaura e usa os padrões', async () => {
    const db = await openProgressDb(new IDBFactory());
    const snap = await db.snapshot('x');
    const old = parseBackup(JSON.stringify(makeBackup(snap.progress, {}, new Date(BEFORE))));
    expect(old.ok).toBe(true);
    if (!old.ok) return;
    await db.replaceAll(old.backup.data, old.backup.settings);
    expect(normalizeTasks(await db.getSetting(PLANNER_TASKS_KEY))).toEqual(EMPTY_TASKS);
    expect(normalizePlannerPrefs(await db.getSetting(PLANNER_PREFS_KEY))).toEqual(DEFAULT_PLANNER_PREFS);
    db.close();
  });
});
