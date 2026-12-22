import { describe, expect, it } from 'vitest';
import {
  EMPTY_CACHE, EMPTY_STATE, GO_HOME_BLOCKED, goMissingSearch, distillPvpoke, isAvailable, buildEntries, chunkBoxes, isDue, lastSlot, nextSlot, planGoBulk, dexFromImage, distillPokedex, distillReleased, goProgress, mergeSeen, nextOverride, normalizeState, releaseOf, sightingsFrom, planNotifications, evolutionCost, missingDexes, EMPTY_NOTIFY, distillEdges, expandHits, formFromImage, wayLabel, groupNow, groupSoon,
  type GoCache,
} from '../src/domain/go-dex';

// Fixtures SINTÉTICAS (formato das APIs; valores inventados só para teste).
const gm = (n: number, icon: boolean, name = `P${n}`) => ({ dexNr: n, names: { English: name }, assets: icon ? { image: `x/pm${n}.icon.png` } : null });
const pokedex = [...Array.from({ length: 120 }, (_, i) => gm(i + 1, i + 1 <= 100)), gm(7, true, 'Alt'), gm(500, false, 'Novo')];
const cacheWith = (over: Partial<GoCache> = {}): GoCache => ({ ...EMPTY_CACHE, species: distillPokedex(pokedex), ...over });

describe('go-dex: destilação', () => {
  it('une formas por espécie e marca ícone se alguma tiver', () => {
    const s = distillPokedex([...pokedex, gm(110, true)]);
    expect(s.find((x) => x.d === 110)?.a).toBe(true);
    expect(s.find((x) => x.d === 500)).toEqual({ d: 500, n: 'Novo', a: false });
    expect(s.filter((x) => x.d === 7)).toHaveLength(1);
  });
  it('Mítico só com ícone (fora do pogoapi) não conta como lançado; aparição ou correção prevalecem', () => {
    const myth = (n: number) => ({ ...gm(n, true, `M${n}`), pokemonClass: 'POKEMON_CLASS_MYTHIC' });
    const c = cacheWith({ species: distillPokedex([...pokedex, myth(493), myth(50)]), released2: [50, ...Array.from({ length: 99 }, (_, i) => i + 1)] });
    expect(c.species.find((x) => x.d === 493)).toMatchObject({ a: true, m: true });
    expect(releaseOf(493, c, EMPTY_STATE).status).toBe('unreleased');
    expect(releaseOf(50, c, EMPTY_STATE).status).toBe('released');
    expect(releaseOf(493, { ...c, active: [493] }, EMPTY_STATE).status).toBe('released');
    expect(releaseOf(493, c, { ...EMPTY_STATE, overrides: { '493': 'released' } }).status).toBe('released');
  });
  it('pvpoke: espécie lançada sem ícone nem pogoapi (Minior) conta; forma não lançada não anula outra lançada', () => {
    const pv = [...Array.from({ length: 500 }, (_, i) => ({ dex: i + 1, released: true })), { dex: 900, released: false }, { dex: 774, released: true }, { dex: 774, released: false }];
    const ids = distillPvpoke(pv);
    expect(ids).toContain(774);
    expect(ids).not.toContain(900);
    expect(() => distillPvpoke([{ dex: 1, released: true }])).toThrow();
    const c = cacheWith({ released2: [1], released3: ids });
    expect(releaseOf(774, c, EMPTY_STATE)).toMatchObject({ status: 'released', reason: 'Lançada segundo o pvpoke' });
    expect(releaseOf(900, c, EMPTY_STATE).status).toBe('unreleased');
    expect(releaseOf(774, { ...c, released3: null }, EMPTY_STATE).status).toBe('unreleased');
  });
  it('espécies bloqueadas na transferência GO→HOME não ficam disponíveis nem podem ser marcadas', () => {
    expect(Object.keys(GO_HOME_BLOCKED).map(Number)).toEqual([327, 718, 890]);
    const c = cacheWith({ released2: Array.from({ length: 100 }, (_, i) => i + 1) });
    const open = { ...c, species: [...c.species, { d: 327, n: 'Spinda', a: true }], released2: [...(c.released2 ?? []), 327] };
    const r = releaseOf(327, open, EMPTY_STATE);
    expect(r).toMatchObject({ status: 'released', blocked: true });
    expect(isAvailable(r)).toBe(false);
    expect(isAvailable(releaseOf(1, open, EMPTY_STATE))).toBe(true);
    expect(planGoBulk(EMPTY_STATE, open, { kind: 'sent', on: true }, [327, 1])).toMatchObject({ changed: 1, skipped: 1 });
    const sent = { ...EMPTY_STATE, sent: [327] };
    expect(planGoBulk(sent, open, { kind: 'sent', on: false }, [327]).changed).toBe(1);
  });
  it('não lançada com pré-evolução lançada fica disponível (evolui fora do GO); correção manual e bloqueio prevalecem', () => {
    const c = cacheWith({ released2: Array.from({ length: 100 }, (_, i) => i + 1) });
    const evo = new Map([[500, 5], [501, 500], [502, 400]]); // 5 é lançado ("likely"/released); 400 não
    const r = releaseOf(500, c, EMPTY_STATE, evo);
    expect(r).toMatchObject({ status: 'unreleased', viaEvolution: 5 });
    expect(isAvailable(r)).toBe(true);
    expect(releaseOf(501, c, EMPTY_STATE, evo).viaEvolution).toBe(5); // linha de duas evoluções
    expect(isAvailable(releaseOf(502, c, EMPTY_STATE, evo))).toBe(false);
    expect(isAvailable(releaseOf(500, c, EMPTY_STATE))).toBe(false); // sem o mapa, comportamento anterior
    expect(isAvailable(releaseOf(500, c, { ...EMPTY_STATE, overrides: { '500': 'unreleased' } }, evo))).toBe(false);
    expect(planGoBulk(EMPTY_STATE, c, { kind: 'sent', on: true }, [500], evo)).toMatchObject({ changed: 1, skipped: 0 });
    expect(goProgress([{ dex: 500, name: 'Novo', known: true }], c, EMPTY_STATE, evo).available).toBe(1);
  });
  it('busca do GO: números dos faltantes (disponíveis e não enviados), em ordem, sem bloqueados nem não lançados', () => {
    const c = cacheWith({ released2: Array.from({ length: 100 }, (_, i) => i + 1) });
    const entries = [1, 2, 3, 4, 500].map((dex) => ({ dex, name: `P${dex}`, known: true }));
    expect(goMissingSearch(entries, c, { ...EMPTY_STATE, sent: [2] })).toBe('1,3,4'); // 500 não lançado
    expect(goMissingSearch(entries, c, { ...EMPTY_STATE, sent: [1, 2, 3, 4] })).toBe('');
    expect(goMissingSearch(entries, c, EMPTY_STATE, new Map([[500, 1]]))).toBe('1,2,3,4,500'); // evolui fora do GO
  });
  it('rejeita respostas inválidas ou pequenas', () => {
    expect(() => distillPokedex({})).toThrow();
    expect(() => distillPokedex([gm(1, true)])).toThrow();
    expect(() => distillReleased({ 1: { id: 1 } })).toThrow();
  });
  it('extrai o número nacional de URLs de ícone', () => {
    expect(dexFromImage('https://x/pm58.fHISUIAN.icon.png')).toBe(58);
    expect(dexFromImage('https://x/pokemon_icon_252_00_shiny.png')).toBe(252);
    expect(dexFromImage('https://x/foo.png')).toBeNull();
  });
});

describe('go-dex: lançamento', () => {
  const rel = Array.from({ length: 100 }, (_, i) => i + 1);
  it('duas fontes = released; uma = likely; nenhuma = unreleased', () => {
    const c = cacheWith({ released2: rel.filter((n) => n !== 5).concat(110) });
    expect(releaseOf(1, c, EMPTY_STATE).status).toBe('released');
    expect(releaseOf(5, c, EMPTY_STATE).status).toBe('likely');
    expect(releaseOf(110, c, EMPTY_STATE).status).toBe('likely');
    expect(releaseOf(500, c, EMPTY_STATE).status).toBe('unreleased');
  });
  it('sem segunda fonte, o ícone basta; sem espécie na API é não lançado', () => {
    const c = cacheWith({ released2: null });
    expect(releaseOf(1, c, EMPTY_STATE).status).toBe('released');
    expect(releaseOf(101, c, EMPTY_STATE).status).toBe('unreleased');
    expect(releaseOf(900, c, EMPTY_STATE).status).toBe('unreleased');
  });
  it('visto em jogo conta como lançado; correção do usuário prevalece e cicla', () => {
    const c = cacheWith({ released2: rel });
    const seen = normalizeState({ seen: { '500': { last: '2026-12-01', src: 'raid' } } });
    expect(releaseOf(500, c, seen).status).toBe('released');
    const ov = normalizeState({ overrides: { '1': 'unreleased', '500': 'released' } });
    expect(releaseOf(1, c, ov)).toMatchObject({ status: 'unreleased', overridden: true });
    expect(releaseOf(500, c, ov).status).toBe('released');
    expect([nextOverride(undefined), nextOverride('released'), nextOverride('unreleased')]).toEqual(['released', 'unreleased', undefined]);
  });
});

describe('go-dex: aparições', () => {
  const today = '2026-12-18';
  const ev = (id: string, start: string | null, end: string | null, dex: number[]) => ({
    eventID: id, name: id, start, end, extraData: { generic: { hasSpawns: true }, spotlight: { list: dex.map((d) => ({ name: 'x', image: `https://c/pokemon_icons/pm${d}.icon.png` })) } },
  });
  const r = sightingsFrom([{ image: 'https://c/pokemon_icons/pm58.fHISUIAN.icon.png' }], [{ image: 'https://c/pokemon_icons_crop/pm1.icon.png' }], [
    ev('a2026-12-10', '2026-12-10T10:00:00.000', '2026-12-12T20:00:00.000', [10]),
    ev('b', '2026-12-17T10:00:00.000', '2026-12-20T20:00:00.000', [20]),
    ev('spotlight2026-12-24', null, null, [30]),
    ev('c', '2026-12-30T10:00:00.000', '2026-12-31T10:00:00.000', [40]),
  ], today);
  it('reides/ovos/eventos em andamento = agora; passados = data de término; futuros = em breve', () => {
    expect(r.active).toEqual([1, 20, 58]);
    expect(r.seen.find((s) => s.dex === 10)).toEqual({ dex: 10, date: '2026-12-12', src: 'event' });
    expect(r.upcoming.map((u) => [u.dex, u.date])).toEqual([[30, '2026-12-24'], [40, '2026-12-30']]);
  });
  it('mergeSeen nunca regride uma data', () => {
    const m = mergeSeen({ '10': { last: '2026-12-15', src: 'raid' } }, r.seen);
    expect(m['10']).toEqual({ last: '2026-12-15', src: 'raid' });
    expect(m['58']?.last).toBe(today);
  });
});

describe('go-dex: lista, caixas e progresso', () => {
  it('espécies novas da API entram na lista; caixas de 30', () => {
    const e = buildEntries([{ id: 1, name: 'Bulba' }, { id: 2, name: 'Ivy' }], [{ d: 2, n: 'x', a: true }, { d: 3, n: 'Novo', a: false }]);
    expect(e.map((x) => [x.dex, x.name, x.known])).toEqual([[1, 'Bulba', true], [2, 'Ivy', true], [3, 'Novo', false]]);
    expect(chunkBoxes(Array.from({ length: 61 }, (_, i) => i)).map((b) => b.length)).toEqual([30, 30, 1]);
  });
  it('progresso só conta lançados no denominador', () => {
    const c = cacheWith({ released2: null });
    const entries = buildEntries(Array.from({ length: 120 }, (_, i) => ({ id: i + 1, name: `P${i + 1}` })), c.species);
    const p = goProgress(entries, c, normalizeState({ sent: [1, 2, 110] }));
    expect(p).toMatchObject({ sent: 2, available: 100 });
  });
  it('normaliza estado inválido sem lançar', () => {
    expect(normalizeState('x')).toEqual(EMPTY_STATE);
    expect(normalizeState({ sent: [3, 3, 'a', -1], overrides: { x: 'released', '2': 'zzz' }, seen: { '1': { last: 'ontem', src: 'raid' } } })).toEqual({ version: 1, sent: [3], overrides: {}, seen: {} });
  });
});

describe("go-dex: edição em massa", () => {
  const c = cacheWith({ released2: null });
  it("marca só lançadas, informa ignoradas e é idempotente", () => {
    const r = planGoBulk(EMPTY_STATE, c, { kind: "sent", on: true }, [1, 2, 110, 500]);
    expect(r).toMatchObject({ changed: 2, skipped: 2 });
    expect(r.state.sent).toEqual([1, 2]);
    expect(planGoBulk(r.state, c, { kind: "sent", on: true }, [1, 2]).state).toBe(r.state);
    expect(planGoBulk(r.state, c, { kind: "sent", on: false }, [2, 3]).state.sent).toEqual([1]);
  });
  it("corrige o lançamento em lote e permite marcar depois de corrigir", () => {
    const o = planGoBulk(EMPTY_STATE, c, { kind: "release", value: "released" }, [110, 111]);
    expect(o.state.overrides).toEqual({ "110": "released", "111": "released" });
    expect(planGoBulk(o.state, c, { kind: "sent", on: true }, [110]).state.sent).toEqual([110]);
    expect(planGoBulk(o.state, c, { kind: "release", value: null }, [110, 111]).state.overrides).toEqual({});
  });
});

describe("go-dex: atualização diária às 10h01", () => {
  const at = (h: number, m: number, day = 18) => new Date(2026, 11, day, h, m, 0);
  it("o último horário de atualização é hoje 10h01 depois dele, ontem antes dele", () => {
    expect(lastSlot(at(10, 1)).getTime()).toBe(at(10, 1).getTime());
    expect(lastSlot(at(10, 0)).getTime()).toBe(at(10, 1, 17).getTime());
    expect(nextSlot(at(15, 0)).getTime()).toBe(at(10, 1, 19).getTime());
  });
  it("devida só se a última atualização for anterior ao último 10h01", () => {
    expect(isDue(null, at(12, 0))).toBe(true);
    expect(isDue(at(10, 5).toISOString(), at(23, 0))).toBe(false);
    expect(isDue(at(9, 59).toISOString(), at(10, 2))).toBe(true);
    expect(isDue(at(9, 59).toISOString(), at(10, 0))).toBe(false);
    expect(isDue(at(10, 2, 17).toISOString(), at(10, 2))).toBe(true);
    expect(isDue("lixo", at(12, 0))).toBe(true);
  });
});

describe('go-dex: faltantes em jogo, avisos e como obter', () => {
  const names = new Map([[1, 'A'], [2, 'B'], [3, 'C']]);
  const cache = cacheWith({ sources: [{ dex: 1, src: 'raid', detail: 'Reide: 5-Star Raids' }, { dex: 2, src: 'event', detail: 'Evento X', end: '2026-12-20' }], upcoming: [{ dex: 3, date: '2026-12-30', event: 'Evento Y' }] });
  it('avisa só faltantes, sem repetir; espécie nova só depois da linha de base', () => {
    const p1 = planNotifications(new Set([1, 3]), new Set([1, 2, 3]), cache, EMPTY_NOTIFY, names);
    expect(p1.lines).toHaveLength(2);
    expect(p1.lines[0]).toContain('A está disponível agora');
    expect(p1.lines[1]).toContain('C chega em 30/12');
    expect(planNotifications(new Set([1, 3]), new Set([1, 2, 3]), cache, p1.memory, names).lines).toEqual([]);
    const p3 = planNotifications(new Set([1, 3, 4]), new Set([1, 2, 3, 4]), cache, p1.memory, names);
    expect(p3.lines).toEqual(['#4 (#4) foi adicionado ao jogo']);
  });
  it('sightingsFrom registra a origem (tier, ovo, evento)', () => {
    const r = sightingsFrom([{ tier: '5-Star Raids', image: 'https://c/pm1.icon.png' }], [{ eggType: '10 km', image: 'https://c/pm4.icon.png' }], [], '2026-12-18');
    expect(r.sources).toEqual([{ dex: 1, src: 'raid', detail: 'Reide: 5-Star Raids' }, { dex: 4, src: 'egg', detail: 'Ovo de 10 km' }]);
  });
  it('evolutionCost encontra o filho pelo nome', () => {
    const j = { evolutions: [{ id: 'MR_MIME', candies: 50, item: null, quests: [] }, { id: 'ESPEON', candies: 25, item: null, quests: [{ names: { English: 'Walk 10 km' } }] }] };
    expect(evolutionCost(j, 'Espeon')).toEqual({ candies: 25, item: null, quests: ['Walk 10 km'] });
    expect(evolutionCost(j, 'Mr. Mime')?.candies).toBe(50);
    expect(evolutionCost(j, 'Zzz')).toBeNull();
    expect(missingDexes([{ dex: 1, name: 'A', known: true }], cache, { ...EMPTY_STATE, sent: [1] }).size).toBe(0);
  });
});

describe('go-dex: linha evolutiva e formas regionais', () => {
  const raw = [
    { id: 'CLOBBOPUS', dexNr: 852, evolutions: [{ id: 'GRAPPLOCT', formId: 'GRAPPLOCT' }] }, { id: 'GRAPPLOCT', dexNr: 853, evolutions: [] },
    { id: 'WOOPER', dexNr: 194, evolutions: [{ id: 'QUAGSIRE', formId: 'QUAGSIRE_NORMAL' }], regionForms: { WOOPER_PALDEA: { formId: 'WOOPER_PALDEA', evolutions: [{ id: 'CLODSIRE', formId: 'CLODSIRE' }] } } },
    { id: 'QUAGSIRE', dexNr: 195, evolutions: [] }, { id: 'CLODSIRE', dexNr: 980, evolutions: [] },
    { id: 'GROWLITHE', dexNr: 58, evolutions: [{ id: 'ARCANINE', formId: 'ARCANINE_NORMAL' }], regionForms: { GROWLITHE_HISUIAN: { formId: 'GROWLITHE_HISUIAN', evolutions: [{ id: 'ARCANINE', formId: 'ARCANINE_HISUIAN' }] } } },
    { id: 'ARCANINE', dexNr: 59, evolutions: [] },
  ];
  const edges = distillEdges(raw);
  const hit = (dex: number, form: '' | 'PALDEA' | 'HISUIAN' = '') => expandHits([{ dex, form }], edges).map((x) => x.dex).sort((a, b) => a - b);
  it('Clobbopus alcança Grapploct', () => expect(hit(852)).toEqual([852, 853]));
  it('Wooper normal → Quagsire; Wooper de Paldea → Clodsire, nunca Quagsire', () => {
    expect(hit(194)).toEqual([194, 195]);
    expect(hit(194, 'PALDEA')).toEqual([194, 980]);
  });
  it('forma regional que mantém a espécie segue a forma; sem arestas só vale a própria espécie', () => {
    expect(hit(58, 'HISUIAN')).toEqual([58, 59]);
    expect(expandHits([{ dex: 852 }], null).map((x) => x.dex)).toEqual([852]);
    expect(formFromImage('https://x/pm58.fHISUIAN.icon.png')).toBe('HISUIAN');
    expect(formFromImage('https://x/pm227.fMEGA.icon.png')).toBe('');
  });
  it('sightingsFrom guarda a forma regional', () => {
    const r = sightingsFrom([{ tier: '1-Star Raids', image: 'https://c/pm58.fHISUIAN.icon.png' }], [], [], '2026-12-18');
    expect(r.sources[0]).toMatchObject({ dex: 58, form: 'HISUIAN' });
  });
});

describe('formas de obter agrupadas', () => {
  it('encurta o nível da reide sem perder o tipo', () => {
    expect(wayLabel({ src: 'raid', detail: 'Reide: 5-Star Raids' })).toBe('Reide 5★');
    expect(wayLabel({ src: 'raid', detail: 'Reide: 1-Star Shadow Raids' })).toBe('Reide 1★ Shadow');
    expect(wayLabel({ src: 'raid', detail: 'Reide: Mega Raids' })).toBe('Reide Mega');
    expect(wayLabel({ src: 'egg', detail: 'Ovo de 10 km' })).toBe('Ovo de 10 km');
  });
  it('junta a aparição própria e a da pré-evolução numa linha', () => {
    expect(groupNow([{ dex: 2, src: 'egg', detail: 'Ovo de 2 km' }, { dex: 2, src: 'egg', detail: 'Ovo de 2 km', via: 1 }, { dex: 2, src: 'egg', detail: 'Ovo de 2 km', via: 1 }]))
      .toEqual([{ src: 'egg', label: 'Ovo de 2 km', direct: true, via: [1] }]);
    expect(groupSoon([{ dex: 2, date: '2027-01-02', event: 'B' }, { dex: 2, date: '2027-01-01', event: 'A', via: 1 }]).map((w) => [w.label, w.direct])).toEqual([['A', false], ['B', true]]);
  });
});
