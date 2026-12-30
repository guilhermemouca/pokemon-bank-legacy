import { describe, expect, it } from 'vitest';
import {
  EMPTY_CACHE, EMPTY_NOTIFY, EMPTY_STATE, GO_HOME_BLOCKED, buildEntries, chunkBoxes, dexFromImage, distillEdges, distillPokedex, distillPvpoke, distillReleased, evolutionCosts,
  expandHits, formFromImage, goAt, goMissingSearch, goProgress, hitIndex, isAvailable, isCostume, isDue, lastSlot, mergeSeen, nextBoundary, nextSlot, normalizeCache, normalizeState,
  opportunities, plainText, planGoBulk, planNotifications, releaseOf, sightingsFrom, situationOf, uselessFor, wayLabel, waysNow, waysSoon, whenText,
  type GoCache, type GoData, type GoState, type NotifyMemory, type Spot,
} from '../src/domain/go-dex';

// Fixtures SINTÉTICAS (formato das APIs; valores inventados só para teste).
const gm = (n: number, icon: boolean, name = `P${n}`) => ({ dexNr: n, names: { English: name }, assets: icon ? { image: `x/pm${n}.icon.png` } : null });
const pokedex = [...Array.from({ length: 120 }, (_, i) => gm(i + 1, i + 1 <= 100)), gm(7, true, 'Alt'), gm(500, false, 'Novo')];
const NOW = new Date('2026-12-18T12:00:00'); // hora local
const cacheWith = (over: Partial<GoCache> = {}): GoData => goAt({ ...EMPTY_CACHE, species: distillPokedex(pokedex), ...over }, NOW);
const spot = (dex: number, over: Partial<Spot> = {}): Spot => ({ dex, src: 'raid', detail: 'Reide: 5-Star Raids', ...over });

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
    expect(releaseOf(493, goAt({ ...c, spots: [spot(493)] }, NOW), EMPTY_STATE).status).toBe('released');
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
    expect(r).toMatchObject({ status: 'released', blocked: true, reason: GO_HOME_BLOCKED[327] });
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
    expect(goMissingSearch(entries, c, EMPTY_STATE, new Map([[500, 1]]))).toBe('1,2,3,4'); // 500 só evolui fora do GO: vale o nº da pré-evolução
    expect(goMissingSearch(entries, c, { ...EMPTY_STATE, sent: [1, 2, 3, 4] }, new Map([[500, 1]]))).toBe('1');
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
  it('visto em jogo conta como lançado; correção do usuário prevalece', () => {
    const c = cacheWith({ released2: rel });
    const seen = normalizeState({ seen: { '500': { last: '2026-12-01', src: 'raid' } } });
    expect(releaseOf(500, c, seen).status).toBe('released');
    const ov = normalizeState({ overrides: { '1': 'unreleased', '500': 'released' } });
    expect(releaseOf(1, c, ov)).toMatchObject({ status: 'unreleased', overridden: true });
    expect(releaseOf(500, c, ov).status).toBe('released');
  });
});

const icon = (f: string) => `https://c/pokemon_icons/${f}`;
const event = (id: string, start: string | null, end: string | null, extraData: object, name = id) => ({ eventID: id, name, start, end, extraData: { generic: { hasSpawns: true }, ...extraData } });
const spotlight = (dex: number[]) => ({ spotlight: { list: dex.map((d) => ({ name: 'x', image: icon(`pm${d}.icon.png`) })) } });

describe('go-dex: aparições', () => {
  const r = sightingsFrom([{ name: 'Hisuian Growlithe', tier: '1-Star Raids', image: icon('pm58.fHISUIAN.icon.png') }], [{ eggType: '10 km', image: icon('pm1.icon.png') }], [
    event('a2026-12-10', '2026-12-10T10:00:00.000', '2026-12-12T20:00:00.000', spotlight([10])),
    event('b', '2026-12-17T10:00:00.000', '2026-12-20T20:00:00.000', spotlight([20])),
    event('spotlight2026-12-24', null, null, spotlight([30])),
    event('c', '2026-12-18T18:00:00.000', '2026-12-18T19:00:00.000', spotlight([40])),
  ], NOW);
  const at = (iso: string) => goAt({ ...EMPTY_CACHE, spots: r.spots }, new Date(iso));
  const dexes = (l: readonly Spot[]) => l.map((x) => x.dex);
  it('separa agora e em breve pela hora, não só pelo dia; encerrados saem', () => {
    expect(dexes(at('2026-12-18T12:00:00').now)).toEqual([1, 20, 58]);
    expect(dexes(at('2026-12-18T12:00:00').soon)).toEqual([40, 30]); // 18h de hoje ainda não começou
    expect(dexes(at('2026-12-18T18:30:00').now)).toEqual([1, 20, 40, 58]);
    expect(dexes(at('2026-12-18T19:00:00').now)).toEqual([1, 20, 58]);
    expect(dexes(at('2026-12-20T21:00:00').now)).toEqual([1, 58]); // cache antigo não mantém evento encerrado
  });
  it('horário com Z é UTC; sem Z é local', () => {
    const z = sightingsFrom([], [], [event('z', '2026-12-18T21:00:00.000Z', '2026-12-19T21:00:00.000Z', spotlight([5]))], NOW).spots;
    const start = Date.UTC(2026, 11, 18, 21);
    expect(goAt({ ...EMPTY_CACHE, spots: z }, new Date(start - 1000)).now).toEqual([]);
    expect(dexes(goAt({ ...EMPTY_CACHE, spots: z }, new Date(start)).now)).toEqual([5]);
  });
  it('próximo limite é o início ou fim mais próximo', () => {
    expect(nextBoundary(r.spots, NOW)).toEqual(new Date('2026-12-18T18:00:00'));
    expect(nextBoundary([spot(1)], NOW)).toBeNull();
  });
  it('visto por último: hoje se em andamento, dia do término se encerrado; nunca regride', () => {
    expect(r.seen.find((s) => s.dex === 10)).toEqual({ dex: 10, date: '2026-12-12', src: 'event' });
    expect(r.seen.some((s) => s.dex === 40)).toBe(false);
    const m = mergeSeen({ '10': { last: '2026-12-15', src: 'raid' } }, r.seen);
    expect(m['10']).toEqual({ last: '2026-12-15', src: 'raid' });
    expect(m['58']?.last).toBe('2026-12-18');
    expect(mergeSeen(m, r.seen)).toBe(m); // sem novidade, nada a gravar
  });
  it('Shadow vem no nome, não no nível; fantasia e Origin Forme não servem para o HOME', () => {
    const x = sightingsFrom([
      { name: 'Shadow Dratini', tier: '1-Star Raids', image: icon('pm147.icon.png') },
      { name: 'Party Top Hat Pikachu', tier: '1-Star Raids', image: icon('pm25.cJAN_2023_NOEVOLVE.icon.png') },
      { name: 'Origin Forme Dialga', tier: '5-Star Raids', image: icon('pm483.fORIGIN.icon.png') },
    ], [], [], NOW).spots;
    expect(x.find((s) => s.dex === 147)).toMatchObject({ shadow: true, detail: 'Reide: 1-Star Shadow Raids' });
    expect(x.find((s) => s.dex === 25)?.noHome).toBe('costume');
    expect(x.find((s) => s.dex === 483)?.noHome).toBe('form');
    expect(isCostume('Hoothoot wearing an outfit', icon('pm163.icon.png'))).toBe(true);
    expect(isCostume('', icon('pokemon_icon_025_00_15.png'))).toBe(true);
    expect(isCostume('Pikachu', icon('pokemon_icon_025_00_shiny.png'))).toBe(false);
    expect(isCostume('Alolan Raichu', icon('pm26.fALOLA.icon.png'))).toBe(false);
  });
  it('a reide da lista assume a janela do evento dela e sai quando ele termina', () => {
    const boss = (n: string, d: number, shinies: number[] = []) => ({ raidbattles: { bosses: [{ name: n, image: icon(`pokemon_icon_${d}_00.png`) }], shinies: shinies.map((q) => ({ name: 'x', image: icon(`pokemon_icon_${q}_00_shiny.png`) })) } });
    const raid = (name: string, d: number, file = `pm${d}.icon.png`) => ({ name, tier: '5-Star Raids', image: icon(file) });
    const x = sightingsFrom([raid('Lugia', 249), raid('Shadow Dialga', 483), raid('Latios', 381)], [], [
      event('l', '2026-12-10T06:00:00.000', '2026-12-17T22:00:00.000', boss('Lugia', 249), 'Lugia in 5-star Raid Battles'),
      event('d', '2026-12-10T06:00:00.000', '2026-12-25T22:00:00.000', boss('Dialga', 483), 'Shadow Dialga in Shadow Raids'),
      event('m', '2026-12-24T06:00:00.000', '2026-12-30T22:00:00.000', boss('Mega Latios', 381, [381]), 'Mega Latios in Mega Raids'),
    ], NOW);
    expect(x.spots.some((s) => s.dex === 249)).toBe(false);
    expect(x.seen.find((s) => s.dex === 249)?.date).toBe('2026-12-17');
    expect(x.spots.filter((s) => s.dex === 483)).toEqual([expect.objectContaining({ detail: 'Reide: 5-Star Shadow Raids', end: '2026-12-25T22:00:00.000', shadow: true })]);
    // Latios normal não herda a janela da Mega, que ainda não começou.
    expect(x.spots.filter((s) => s.dex === 381).map((s) => [s.detail, s.start])).toEqual([['Reide: 5-Star Raids', undefined], ['Reide: Mega Raids', '2026-12-24T06:00:00.000']]);
  });
  it('vários chefes só aparecem em shinies; no Community Day, shinies não viram aparição', () => {
    const shiny = (d: number) => ({ name: 'x', image: icon(`pokemon_icon_${d}_00_shiny.png`) });
    const x = sightingsFrom([], [], [
      event('t', '2026-12-18T06:00:00.000', '2026-12-25T22:00:00.000', { raidbattles: { bosses: [], shinies: [shiny(641), shiny(642)] } }, 'Tornadus and Thundurus in 5-star Raid Battles'),
      event('cd', '2027-01-02T14:00:00.000', '2027-01-02T17:00:00.000', { communityday: { spawns: [{ name: 'Treecko', image: icon('pokemon_icon_252_00.png') }], shinies: [shiny(252), shiny(253)] } }),
    ], NOW).spots;
    expect(x.map((s) => [s.dex, s.src])).toEqual([[252, 'event'], [641, 'raid'], [642, 'raid']]);
  });
  it('datas curtas: hoje e amanhã com hora', () => {
    expect(whenText('2026-12-18T18:00:00', NOW)).toBe('hoje, 18h');
    expect(whenText('2026-12-19T06:30:00', NOW)).toBe('amanhã, 6h30');
    expect(whenText('2027-01-05T22:00:00', NOW)).toBe('05/01');
  });
});

describe('go-dex: pesquisas de campo', () => {
  const reward = (name: string, file: string) => ({ name, image: icon(file) });
  const tasks = [
    { text: '<span>Make 3 Great &amp; Curveball Throws</span>', type: 'throw', rewards: [reward('Kabuto', 'pm140.icon.png'), reward('Omanyte', 'pm138.icon.png'), reward('Stardust', 'stardust.png')] },
    { text: '<span>Spin 5 PokéStops</span>', rewards: [reward('Blipbug', 'poke_capture_0824_000_mf_n_00000000_f_n.png')] },
    { text: 'x', rewards: [reward('Galarian Slowpoke', 'pm79.fGALARIAN.icon.png'), reward('Pikachu', 'pm25.cJAN_2023.icon.png')] },
  ];
  const r = sightingsFrom([], [], [], NOW, tasks);
  it('lê a tarefa sem marcação e quantas recompensas ela pode dar', () => {
    expect(r.spots.find((s) => s.dex === 140)).toEqual({ dex: 140, src: 'research', detail: 'Make 3 Great & Curveball Throws', pool: 2 });
    expect(r.spots.find((s) => s.dex === 824)).toMatchObject({ detail: 'Spin 5 PokéStops', pool: 1 });
    expect(r.spots.find((s) => s.dex === 79)?.form).toBe('GALARIAN');
    expect(r.spots.find((s) => s.dex === 25)?.noHome).toBe('costume');
    expect(plainText('<b>Catch</b> 5&nbsp;Pok&#233;mon &foo;')).toBe('Catch 5 Pokémon &foo;');
  });
  it('conta como vista hoje e vale até a próxima leitura', () => {
    expect(r.seen.find((s) => s.dex === 140)).toEqual({ dex: 140, date: '2026-12-18', src: 'research' });
    expect(normalizeState({ seen: { '140': { last: '2026-12-18', src: 'research' } } }).seen['140']?.src).toBe('research');
    expect(goAt({ ...EMPTY_CACHE, spots: r.spots }, NOW).now).toHaveLength(5);
  });
  it('formato inesperado não derruba reides, ovos e eventos', () => {
    for (const bad of [null, {}, 'x', [1, null, {}, { text: 5, rewards: 'x' }]]) expect(sightingsFrom([{ name: 'Lugia', tier: '5-Star Raids', image: icon('pm249.icon.png') }], [], [], NOW, bad).spots).toHaveLength(1);
  });
  it('ordem: reide, pesquisa com menos recompensas possíveis, ovo', () => {
    const task = (detail: string, pool: number) => spot(2, { src: 'research', detail, pool });
    expect(waysNow([spot(2, { src: 'egg', detail: 'Ovo de 2 km' }), task('A', 9), task('B', 2), spot(2)]).map((w) => w.label)).toEqual(['Reide 5★', 'Pesquisa: B', 'Pesquisa: A', 'Ovo de 2 km']);
  });
});

describe('go-dex: cache', () => {
  it('formato 1 mantém os lançamentos e pede nova leitura; formato 2 vai e volta igual', () => {
    const old = { version: 1, catalogAt: '2026-12-18T12:00:00Z', sightingsAt: '2026-12-18T12:00:00Z', species: [{ d: 1, n: 'A', a: true }], released2: null, released3: [1], active: [1], upcoming: [], sources: [], edges: [] };
    expect(normalizeCache(old)).toEqual({ ...EMPTY_CACHE, species: [{ d: 1, n: 'A', a: true }], released3: [1], edges: [] });
    const cur: GoCache = { ...EMPTY_CACHE, sightingsAt: '2026-12-18T12:00:00Z', spots: [spot(1, { end: '2026-12-20T22:00:00.000', shadow: true }), spot(550, { form: 'WHITE_STRIPED' })] };
    expect(normalizeCache(JSON.parse(JSON.stringify(cur)))).toEqual(cur);
    // Formato 2 não tinha pesquisas: mantém catálogo e aparições, mas pede nova leitura delas.
    expect(normalizeCache({ ...cur, version: 2, catalogAt: '2026-12-18T12:00:00Z' })).toEqual({ ...cur, catalogAt: '2026-12-18T12:00:00Z', sightingsAt: null });
    expect(normalizeCache({ ...cur, spots: [{ dex: 1, src: 'raid', detail: 'x', end: 'lixo' }, { dex: 'a' }] }).spots).toEqual([]);
    expect(normalizeCache('x')).toBe(EMPTY_CACHE);
  });
});

describe('go-dex: lista, caixas e progresso', () => {
  it('espécies novas da API entram na lista; caixas de 30', () => {
    const e = buildEntries([{ id: 1, name: 'Bulba' }, { id: 2, name: 'Ivy' }], [{ d: 2, n: 'x', a: true }, { d: 3, n: 'Novo', a: false }]);
    expect(e.map((x) => [x.dex, x.name, x.known])).toEqual([[1, 'Bulba', true], [2, 'Ivy', true], [3, 'Novo', false]]);
    expect(chunkBoxes(Array.from({ length: 61 }, (_, i) => i)).map((b) => b.length)).toEqual([30, 30, 1]);
  });
  it('progresso conta o que já foi enviado ou pode ser enviado', () => {
    const c = cacheWith({ released2: null });
    const entries = buildEntries(Array.from({ length: 120 }, (_, i) => ({ id: i + 1, name: `P${i + 1}` })), c.species);
    const p = goProgress(entries, c, normalizeState({ sent: [1, 2, 110] }));
    expect(p).toMatchObject({ sent: 3, available: 101, missing: 98, unreleased: 20 }); // 110 já enviado conta, mesmo sem lançamento nas fontes
    expect(p.sent + p.missing + p.unreleased + p.blocked).toBe(entries.length);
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

/** Tudo o que a tela deriva de um cache, para testes de ponta a ponta do domínio. */
const view = (over: Partial<GoCache>, state: GoState = EMPTY_STATE, evo: ReadonlyMap<number, number> = new Map(), dexes = [1, 2, 3, 4, 500, 501]) => {
  const data = cacheWith({ released2: Array.from({ length: 100 }, (_, i) => i + 1), ...over });
  const info = new Map(dexes.map((d) => [d, releaseOf(d, data, state, evo)]));
  const hits = hitIndex(data, info, evo), sent = new Set(state.sent);
  return { data, info, hits, sent, ...opportunities(hits, info, sent) };
};

describe('go-dex: situação e oportunidades', () => {
  it('cada espécie está em uma situação; enviado prevalece', () => {
    const c = cacheWith({ released2: null });
    expect(situationOf(releaseOf(1, c, EMPTY_STATE), false)).toBe('missing');
    expect(situationOf(releaseOf(110, c, EMPTY_STATE), false)).toBe('unreleased');
    expect(situationOf(releaseOf(327, c, EMPTY_STATE), false)).toBe('blocked');
    for (const d of [1, 110, 327]) expect(situationOf(releaseOf(d, c, EMPTY_STATE), true)).toBe('sent');
  });
  it('agora e em breve só com o que falta; estreia anunciada entra em breve', () => {
    const v = view({ spots: [spot(1), spot(2), spot(3, { start: '2026-12-20T10:00:00' }), spot(500, { start: '2026-12-22T10:00:00' })] }, { ...EMPTY_STATE, sent: [2] });
    expect(v.now.map((x) => x.dex)).toEqual([1]);
    expect(v.soon.map((x) => [x.dex, x.debut])).toEqual([[3, false], [500, true]]);
    const fixed = view({ spots: [spot(500, { start: '2026-12-22T10:00:00' })] }, { ...EMPTY_STATE, overrides: { '500': 'unreleased' } });
    expect(fixed.soon).toEqual([]);
  });
  it('o que tem prazo vem antes; ovos e evoluções depois', () => {
    const v = view({ edges: [[1, '', 4, '']], spots: [spot(1, { src: 'egg', detail: 'Ovo de 2 km' }), spot(2, { end: '2026-12-25T22:00:00' }), spot(3), spot(500, { end: '2026-12-19T22:00:00' })] });
    expect(v.now.map((x) => x.dex)).toEqual([500, 2, 3, 1, 4]);
  });
  it('quem só evolui fora do GO aproveita a aparição da pré-evolução', () => {
    const evo = new Map([[500, 5]]);
    const v = view({ spots: [spot(5)] }, EMPTY_STATE, evo, [5, 500]);
    expect(v.now.map((x) => x.dex)).toEqual([5, 500]);
    expect(waysNow(v.hits.now.get(500)!)[0]).toMatchObject({ direct: false, via: [{ dex: 5, form: '', outside: true }] });
  });
  it('Basculegion: só Basculin White-Striped serve', () => {
    const evo = new Map([[902, 550]]), dexes = [550, 902], over = { released3: [550], edges: [] };
    const white = view({ ...over, spots: [spot(550, { form: 'WHITE_STRIPED' })] }, EMPTY_STATE, evo, dexes);
    expect(white.now.map((x) => x.dex)).toEqual([550, 902]);
    expect(uselessFor(902, white.data, evo)).toEqual([]);
    const red = view({ ...over, spots: [spot(550)] }, EMPTY_STATE, evo, dexes);
    expect(red.now.map((x) => x.dex)).toEqual([550]);
    expect(uselessFor(902, red.data, evo)).toEqual([{ dex: 550, form: '', why: 'branch' }]);
  });
});

describe('go-dex: avisos', () => {
  const names = new Map([[1, 'A'], [2, 'B'], [3, 'C']]);
  const plan = (v: ReturnType<typeof view>, m: NotifyMemory) => planNotifications(v.hits, v.info, v.sent, m, names, NOW);
  const spots = [spot(1), spot(1, { src: 'egg', detail: 'Ovo de 2 km' }), spot(2), spot(3, { src: 'event', detail: 'Evento Y', start: '2026-12-30T10:00:00' })];
  const sent = { ...EMPTY_STATE, sent: [2] };
  it('uma linha por espécie, só faltantes, sem repetir enquanto durar', () => {
    const p = plan(view({ spots }, sent), EMPTY_NOTIFY);
    expect(p.lines).toEqual(['A está disponível agora — Reide 5★, Ovo de 2 km', 'C chega em 30/12 — Evento Y']);
    expect(plan(view({ spots }, sent), p.memory).lines).toEqual([]);
  });
  it('volta a avisar quando a espécie sai e reaparece', () => {
    const first = plan(view({ spots: [spot(1)] }), EMPTY_NOTIFY);
    const gone = plan(view({ spots: [] }), first.memory);
    expect(gone.memory.keys).toEqual([]);
    expect(plan(view({ spots: [spot(1)] }), gone.memory).lines).toHaveLength(1);
  });
  it('pesquisas: um aviso por espécie, mesmo que a tarefa mude', () => {
    const task = (detail: string) => spot(1, { src: 'research', detail, pool: 1 });
    const first = plan(view({ spots: [task('A')] }), EMPTY_NOTIFY);
    expect(first.lines).toEqual(['A está disponível agora — Pesquisa: A']);
    expect(plan(view({ spots: [task('B'), task('C')] }), first.memory).lines).toEqual([]);
    expect(plan(view({ spots: [task('A'), spot(1)] }), first.memory).lines).toEqual(['A está disponível agora — Reide 5★']);
  });
  it('espécie nova só depois da linha de base; correção manual não é novidade', () => {
    const base = plan(view({}), EMPTY_NOTIFY);
    expect(base.lines).toEqual([]);
    expect(plan(view({ released3: [500] }), base.memory).lines).toEqual(['#500 (#500) foi adicionado ao jogo']);
    expect(plan(view({}, { ...EMPTY_STATE, overrides: { '500': 'released' } }), base.memory).lines).toEqual([]);
  });
});

describe('go-dex: linha evolutiva e formas', () => {
  const region = (id: string, form: string, evolutions: object[]) => ({ [form]: { id, formId: form, evolutions } });
  const raw = [
    { id: 'CLOBBOPUS', dexNr: 852, evolutions: [{ id: 'GRAPPLOCT', formId: 'GRAPPLOCT' }] }, { id: 'GRAPPLOCT', dexNr: 853, evolutions: [] },
    { id: 'WOOPER', dexNr: 194, evolutions: [{ id: 'QUAGSIRE', formId: 'QUAGSIRE_NORMAL', candies: 50 }], regionForms: region('WOOPER', 'WOOPER_PALDEA', [{ id: 'CLODSIRE', formId: 'CLODSIRE', candies: 50 }]) },
    { id: 'QUAGSIRE', dexNr: 195, evolutions: [] }, { id: 'CLODSIRE', dexNr: 980, evolutions: [] },
    { id: 'GROWLITHE', dexNr: 58, evolutions: [{ id: 'ARCANINE', formId: 'ARCANINE_NORMAL' }], regionForms: region('GROWLITHE', 'GROWLITHE_HISUIAN', [{ id: 'ARCANINE', formId: 'ARCANINE_HISUIAN' }]) },
    { id: 'ARCANINE', dexNr: 59, evolutions: [] },
    { id: 'DEERLING', dexNr: 585, evolutions: [], regionForms: { ...region('DEERLING', 'DEERLING_SPRING', [{ id: 'SAWSBUCK', formId: 'SAWSBUCK_SPRING' }]), ...region('DEERLING', 'DEERLING_WINTER', [{ id: 'SAWSBUCK', formId: 'SAWSBUCK_WINTER' }]) } },
    { id: 'SAWSBUCK', dexNr: 586, evolutions: [] },
  ];
  const edges = distillEdges(raw);
  const hit = (over: Partial<Spot> & { dex: number }) => expandHits([spot(over.dex, over)], edges).map((x) => x.dex).sort((a, b) => a - b);
  it('Clobbopus alcança Grapploct', () => expect(hit({ dex: 852 })).toEqual([852, 853]));
  it('Wooper normal → Quagsire; Wooper de Paldea → Clodsire, nunca Quagsire', () => {
    expect(hit({ dex: 194 })).toEqual([194, 195]);
    expect(hit({ dex: 194, form: 'PALDEA' })).toEqual([194, 980]);
  });
  it('estações de Deerling contam como a forma normal', () => {
    expect(edges.filter((e) => e[0] === 585)).toEqual([[585, '', 586, '']]);
    expect(hit({ dex: 585 })).toEqual([585, 586]);
  });
  it('fantasia não serve nem para a evolução', () => expect(hit({ dex: 852, noHome: 'costume' })).toEqual([]));
  it('forma regional que mantém a espécie segue a forma; sem arestas só vale a própria espécie', () => {
    expect(hit({ dex: 58, form: 'HISUIAN' })).toEqual([58, 59]);
    expect(expandHits([spot(852)], null).map((x) => x.dex)).toEqual([852]);
    expect(formFromImage('https://x/pm58.fHISUIAN.icon.png')).toBe('HISUIAN');
    expect(formFromImage('https://x/pm550.fWHITE_STRIPED.icon.png')).toBe('WHITE_STRIPED');
    expect(formFromImage('https://x/pm227.fMEGA.icon.png')).toBe('');
  });
  it('explica o que não serve, sem afirmar o que a fonte não informa', () => {
    const evo = new Map([[195, 194], [980, 194], [853, 852], [899, 234]]);
    const seen = (spots: Spot[], e = edges) => goAt({ ...EMPTY_CACHE, edges: e, spots }, NOW);
    expect(uselessFor(980, seen([spot(194)]), evo)).toEqual([{ dex: 194, form: '', why: 'branch' }]);
    expect(uselessFor(195, seen([spot(194, { form: 'PALDEA' })]), evo)).toEqual([{ dex: 194, form: 'PALDEA', why: 'branch' }]);
    expect(uselessFor(195, seen([spot(194)]), evo)).toEqual([]);
    expect(uselessFor(853, seen([spot(852, { noHome: 'costume' })]), evo)).toEqual([{ dex: 852, form: '', why: 'costume' }]);
    expect(uselessFor(899, seen([spot(234)]), evo)).toEqual([]); // sem aresta conhecida
  });
  it('custo de evolução por forma de partida', () => {
    expect(evolutionCosts(raw[2], 'Clodsire')).toEqual([{ form: 'PALDEA', candies: 50, item: null, quests: [] }]);
    expect(evolutionCosts(raw[2], 'Quagsire')).toEqual([{ form: '', candies: 50, item: null, quests: [] }]);
    expect(evolutionCosts(raw[7], 'Sawsbuck')).toHaveLength(1); // mesma evolução nas várias estações
    const j = { evolutions: [{ id: 'MR_MIME', candies: 50, item: null, quests: [] }, { id: 'ESPEON', candies: 25, item: null, quests: [{ names: { English: 'Walk 10 km' } }] }] };
    expect(evolutionCosts(j, 'Espeon')).toEqual([{ form: '', candies: 25, item: null, quests: ['Walk 10 km'] }]);
    expect(evolutionCosts(j, 'Mr. Mime')[0]?.candies).toBe(50);
    expect(evolutionCosts(j, 'Zzz')).toEqual([]);
  });
});

describe('formas de obter agrupadas', () => {
  it('encurta o nível da reide sem perder o tipo', () => {
    expect(wayLabel({ src: 'raid', detail: 'Reide: 5-Star Raids' })).toBe('Reide 5★');
    expect(wayLabel({ src: 'raid', detail: 'Reide: 1-Star Shadow Raids' })).toBe('Reide 1★ Shadow');
    expect(wayLabel({ src: 'raid', detail: 'Reide: Mega Raids' })).toBe('Reide Mega');
    expect(wayLabel({ src: 'raid', detail: 'Reide: nível não informado' })).toBe('Reide');
    expect(wayLabel({ src: 'egg', detail: 'Ovo de 10 km' })).toBe('Ovo de 10 km');
  });
  it('junta a aparição própria e a da pré-evolução; a própria e a que não é Shadow vêm antes', () => {
    const egg = { src: 'egg' as const, detail: 'Ovo de 2 km' };
    expect(waysNow([{ ...spot(2), shadow: true, detail: 'Reide: 1-Star Shadow Raids' }, { ...spot(2, egg), via: 1 }, spot(2, egg), { ...spot(2, egg), via: 1 }]))
      .toEqual([{ src: 'egg', label: 'Ovo de 2 km', shadow: false, direct: true, via: [{ dex: 1, form: '', outside: false }] }, { src: 'raid', label: 'Reide 1★ Shadow', shadow: true, direct: true, via: [] }]);
    const ev = (detail: string, start: string) => spot(2, { src: 'event', detail, start });
    expect(waysSoon([ev('B', '2027-01-02T10:00:00'), { ...ev('A', '2027-01-01T10:00:00'), via: 1 }]).map((w) => [w.label, w.direct])).toEqual([['A', false], ['B', true]]);
  });
});
