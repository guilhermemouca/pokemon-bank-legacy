import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { NAMED_FORM_SPRITES } from '../src/catalog/sprite-variants';
import { namedFormSprite, spriteSource } from '../src/modules/origin-dex/Sprite';
import { MARKS, markIconUrl, MARK_ICON_REVISION, type MarkId } from '../src/domain/origin-marks';
import { suggestCandidates, urgencyWeight, pickMoves, type CandidateCtx, type OpenPool } from '../src/domain/planner-candidates';
import { emptyNeed, type LearnOpt, type Objective } from '../src/domain/planner';
import { BREEDING_GAME_GROUPS, breedingFor, makeBreedingIndex, type VersionPresence } from '../src/domain/breeding';
import type { BreedingData } from '../src/importer/breeding';
import { loadMoveLearnMany, moveShardFile } from '../src/data/catalog';
import { planFill, type FillItem } from '../src/domain/fill';
import { RegistryStore, HC_CONFIG, hcKey } from '../src/progress/registry-store';
import { buildLayout, type FormsIndex, type SpeciesRef } from '../src/domain/boxes';
import { openProgressDb } from '../src/progress/db';
import { ProgressStore } from '../src/progress/store';
import { planBulk, keysToApply } from '../src/domain/bulk';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../public/data/v1/${p}`, import.meta.url), 'utf8'));

describe('Sprites de formas (PokeAPI/sprites, commit fixado)', () => {
  it('formas cosméticas nomeadas resolvem para sprite próprio; sem arquivo ⇒ substituto rotulado', () => {
    expect(NAMED_FORM_SPRITES.has('201-b')).toBe(true);
    expect(namedFormSprite(201, 'b')).toBe('201-b');
    expect(namedFormSprite(666, 'icy-snow')).toBe('666-icy-snow');
    expect(namedFormSprite(664, 'polar')).toBeNull(); // Scatterbug: sem arquivo no commit fixado
    const ids = new Set([201]);
    expect(spriteSource(ids, 201, 201, true, false, 'b')).toBe('own');
    expect(spriteSource(ids, 664, 664, true, false, 'polar')).toBe('none');
    expect(spriteSource(new Set([664]), 664, 664, true, false, 'polar')).toBe('species-fallback');
  });
  it('das formas que compartilhavam o id da espécie, a maioria passa a ter sprite próprio', () => {
    const f = read('forms.json') as FormsIndex, s = read('sprites.json') as { defaultFront: number[] };
    const ids = new Set(s.defaultFront);
    let fallback = 0, resolved = 0;
    for (const [sp, e] of Object.entries(f.species)) for (const [k, pid] of e.f) { if (ids.has(pid) && pid > 10000) continue; fallback++; if (namedFormSprite(Number(sp), k)) resolved++; }
    expect(fallback).toBe(236);
    expect(resolved).toBeGreaterThanOrEqual(188);
  });
});

describe('Origin Marks: símbolos de referência', () => {
  it('só marcas com imagem verificada têm URL (commit fixado); as demais mantêm o fallback textual', () => {
    for (const m of ['game-boy', 'pentagon', 'clover', 'lets-go', 'galar', 'sinnoh', 'hisui', 'go'] as MarkId[]) expect(markIconUrl(m)).toContain(MARK_ICON_REVISION);
    expect(markIconUrl('paldea')).toMatch(/\/Markings\/gen_sv\.png$/);
    for (const m of ['lumiose', 'game-boy-advance', 'none', 'unknown'] as MarkId[]) expect(markIconUrl(m)).toBeNull();
    expect(MARKS.none.short).toBe('—');
  });
});

const obj = (id: string, bank: Objective['bank']): Objective => ({ id, module: 'move-dex', title: id, assessment: 'confirmed', species: null, form: null, need: emptyNeed(), move: id.slice(3), bank, availability: 'available', grade: 'inferred', gaps: [], alternatives: [] } as Objective);
const L = (vg: number, level = 1, method = 1): LearnOpt => ({ vg, level, method });
const ctx: CandidateCtx = { owned: () => false, obtainability: () => ({ status: 'unverified', bank: 'unknown' }), nameOf: (s) => s };

describe('Capture Planner: movimentos simultâneos e prioridade', () => {
  it('escolhe o grupo de versões com MAIS objetivos (não a ordem alfabética) e a urgência desempata', () => {
    const a = obj('mv:a', 'none'), b = obj('mv:b', 'none'), c = obj('mv:c', 'required'), d = obj('mv:d', 'required'), e = obj('mv:e', 'required');
    // a,b só no grupo 5; c,d,e no grupo 7 (a ordem alfabética começaria por a e b)
    const learn: Record<string, LearnOpt[]> = { 'mv:a': [L(5)], 'mv:b': [L(5)], 'mv:c': [L(7)], 'mv:d': [L(7)], 'mv:e': [L(7)] };
    const r = pickMoves([a, b, c, d, e], (o) => learn[o.id]!);
    expect(r.vg).toBe(7);
    expect(r.picked.map((o) => o.id).sort()).toEqual(['mv:c', 'mv:d', 'mv:e']);
    expect(urgencyWeight(c)).toBeGreaterThan(urgencyWeight(a));
  });
  it('com mais de 4 compatíveis, escolhe os 4 mais urgentes; resultado é compatibilidade preliminar com ressalva explícita', () => {
    const objs = [obj('mv:a', 'none'), obj('mv:b', 'none'), obj('mv:c', 'required'), obj('mv:d', 'required'), obj('mv:e', 'required'), obj('mv:f', 'optional')];
    const pool: OpenPool = { moves: new Map(objs.map((o) => [o.id, { s1: [L(7)] }])), abilities: new Map() };
    const r = suggestCandidates(objs, pool, ctx);
    const top = r.combined[0]!;
    expect(top.moveIds.sort()).toEqual(['mv:c', 'mv:d', 'mv:e', 'mv:f']);
    expect(top.simultaneity).toBe('preliminary');
    expect(top.caveats.join(' ')).toMatch(/preliminar.*NÃO confirma/);
    expect(r.combinedTotal).toBe(1);
  });
  it('a lista combinada informa o total real quando é truncada (nada some em silêncio)', () => {
    const o1 = obj('mv:a', 'none'), o2 = obj('mv:b', 'none');
    const sp: Record<string, LearnOpt[]> = {};
    const m1: Record<string, LearnOpt[]> = {}, m2: Record<string, LearnOpt[]> = {};
    for (let i = 0; i < 40; i++) { m1[`s${i}`] = [L(7)]; m2[`s${i}`] = [L(7)]; }
    void sp;
    const r = suggestCandidates([o1, o2], { moves: new Map([[o1.id, m1], [o2.id, m2]]), abilities: new Map() }, ctx);
    expect(r.combined.length).toBe(25);
    expect(r.combinedTotal).toBe(40);
  });
});

describe('Carga de shards do Move Dex', () => {
  it('cada shard é requisitado uma única vez para vários movimentos', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => { calls.push(String(url)); return { ok: true, json: async () => ({ '1': { '7': { '1': [[25, 1]] } }, '2': {}, '26': {} }) }; });
    const ids = [1, 2, 3, 4, 5, 26, 27];
    const out = await loadMoveLearnMany(ids);
    expect(out.size).toBe(ids.length);
    expect(new Set(calls.map((c) => c.split('/').pop())).size).toBe(calls.length);
    expect(calls.length).toBe(new Set(ids.map(moveShardFile)).size);
    vi.unstubAllGlobals();
  });
  it('é cancelável e shard indisponível deixa o movimento fora do mapa (lacuna comunicada)', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 500, json: async () => ({}) }));
    expect((await loadMoveLearnMany([1, 30])).size).toBe(0);
    const calls: number[] = [];
    vi.stubGlobal('fetch', async () => { calls.push(1); return { ok: true, json: async () => ({}) }; });
    await loadMoveLearnMany([1, 30, 60, 90], { signal: { aborted: true } });
    expect(calls.length).toBe(0);
    vi.unstubAllGlobals();
  });
});

describe('Reprodução com dados reais importados', () => {
  const data = read('breeding.json') as BreedingData;
  const ix = makeBreedingIndex(data);
  const pres = (present: string[], ditto: boolean): VersionPresence => ({ present: new Set(present), ditto, maleByGroup: new Set() });
  it('jogos com reprodução vêm da lista explícita; golpes de ovo são só verificação cruzada (contidos na lista)', () => {
    const vg = read('core.json').versionGroups as { id: number; identifier: string }[];
    expect(data.breedingVersionGroups).toEqual(vg.filter((g) => BREEDING_GAME_GROUPS.includes(g.identifier)).map((g) => g.id).sort((a, b) => a - b));
    for (const g of data.eggMoveVersionGroups) expect(data.breedingVersionGroups).toContain(g);
    for (const none of ['red-blue', 'colosseum', 'xd', 'lets-go-pikachu-lets-go-eevee', 'legends-arceus', 'legends-za']) expect(BREEDING_GAME_GROUPS).not.toContain(none);
  });
  it('Manaphy não é obtido por reprodução; Phione exige Manaphy + Ditto; espécies indescobertas e Ditto não geram ovo', () => {
    expect(breedingFor(ix, 'manaphy', pres(['manaphy'], true), 4).ok).toBe(false);
    expect(breedingFor(ix, 'phione', pres(['manaphy'], true), 4).ok).toBe(true);
    expect(breedingFor(ix, 'phione', pres(['phione'], true), 4).ok).toBe(false);
    expect(breedingFor(ix, 'ditto', pres(['ditto'], true), 4).ok).toBe(false);
    expect(breedingFor(ix, 'mewtwo', pres(['mewtwo'], true), 4).ok).toBe(false);
  });
  it('incenso: Marill nasce sem incenso e Azurill exige Sea Incense entre as Gerações III e VI', () => {
    const a = breedingFor(ix, 'azurill', pres(['marill'], true), 4), m = breedingFor(ix, 'marill', pres(['marill'], true), 4);
    expect(a.ok && a.requires).toEqual(['incense:Sea Incense']);
    expect(m.ok && m.requires).toEqual([]);
    const g7 = breedingFor(ix, 'azurill', pres(['marill'], true), 7);
    expect(g7.ok && g7.requires).toEqual([]);
  });
  it('candidatos gerados: Manaphy sem reprodução; Phione condicional; nenhum jogo sem Day Care gera ovo', () => {
    const idx = read('index.json') as { rows: [number, string][] };
    const rowsOf = (n: string) => { const id = idx.rows.find((r) => r[1] === n)![0]; const f = read(`origins/s${String(Math.floor((id - 1) / 100)).padStart(2, '0')}.json`); const cols: string[] = f.columns; return (f.species[n] as unknown[][]).map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]]))) as Record<string, any>[]; };
    expect(rowsOf('manaphy').some((r) => r.acquisition === 'breeding')).toBe(false);
    const phione = rowsOf('phione').filter((r) => r.acquisition === 'breeding');
    expect(phione.length).toBeGreaterThan(0);
    expect(phione[0]!.notes).toContain('breeding-exception:phione');
    const noDayCare = ['red', 'blue', 'yellow', 'colosseum', 'xd', 'lets-go-pikachu', 'lets-go-eevee', 'legends-arceus'];
    for (const n of ['pikachu', 'eevee', 'togepi', 'riolu']) for (const r of rowsOf(n).filter((x) => x.acquisition === 'breeding')) expect(noDayCare.some((g) => String(r.start).includes(`game:${g}`))).toBe(false);
  });
});

describe('Seleção múltipla: List e HOME Challenges reutilizam edição em massa e histórico', () => {
  it('HC: o escopo "Selecionados" altera só níveis elegíveis dos desafios escolhidos; não avaliados são preservados na inversão', () => {
    const items: FillItem[] = [
      { key: hcKey('challenge:a', 1), status: 'unassessed', eligible: true }, { key: hcKey('challenge:a', 2), status: 'registered', eligible: true },
      { key: hcKey('challenge:b', 1), status: 'pending', eligible: false }, { key: hcKey('challenge:c', 1), status: 'pending', eligible: true },
    ];
    const scope = new Set([hcKey('challenge:a', 1), hcKey('challenge:a', 2), hcKey('challenge:b', 1)]);
    const reg = planFill('mark-registered', items, scope);
    expect(reg.changes.map((c) => c.key)).toEqual([hcKey('challenge:a', 1)]);
    expect(reg.counts).toMatchObject({ ineligible: 1, skip: 1 });
    const toggle = planFill('toggle', items, scope);
    expect(toggle.changes.map((c) => c.key)).toEqual([hcKey('challenge:a', 2)]); // a#1 não avaliado: preservado
  });
  it('HC: aplicação em massa é uma ação desfazível/refazível e não toca fora do escopo', async () => {
    const db = await openProgressDb(new IDBFactory());
    const st = new RegistryStore(HC_CONFIG, db, () => '2026-12-17T00:00:00Z');
    await st.load();
    const k1 = hcKey('challenge:a', 1), k2 = hcKey('challenge:a', 2), other = hcKey('challenge:c', 1);
    st.set(other, 'pending');
    st.applyChanges('Marcar', [{ key: k1, from: 'unassessed', to: 'registered' }, { key: k2, from: 'unassessed', to: 'registered' }]);
    expect([st.statusOf(k1), st.statusOf(k2), st.statusOf(other)]).toEqual(['registered', 'registered', 'pending']);
    st.undo();
    expect([st.statusOf(k1), st.statusOf(k2), st.statusOf(other)]).toEqual(['unassessed', 'unassessed', 'pending']);
    st.redo();
    expect(st.statusOf(k1)).toBe('registered');
    await st.flush();
    db.close();
  });
  it('Living Dex (List): edição em massa por chaves não altera as posições físicas das caixas; desfazer restaura', async () => {
    const index = read('index.json') as { rows: [number, string, string][] };
    const sp: SpeciesRef[] = index.rows.map(([id, identifier, name]) => ({ id, identifier, name }));
    const forms = read('forms.json') as FormsIndex;
    const before = JSON.stringify(buildLayout(sp, forms).boxes.map((b) => b.slots.map((s) => s?.key ?? null)));
    const db = await openProgressDb(new IDBFactory());
    const s = new ProgressStore(db, () => '2026-12-17T00:00:00Z');
    await s.load();
    const keys = ['bulbasaur', 'ivysaur', 'venusaur'];
    const plan = planBulk({ kind: 'state', state: 'obtained' }, keys.map((k) => ({ key: k, goal: s.get(k) })));
    expect(s.applyBulk({ kind: 'state', state: 'obtained' }, keysToApply(plan), 'Registrar obtenção (3)')).toEqual([]);
    expect(keys.map((k) => s.stateOf(k))).toEqual(['obtained', 'obtained', 'obtained']);
    expect(JSON.stringify(buildLayout(sp, forms).boxes.map((b) => b.slots.map((x) => x?.key ?? null)))).toBe(before);
    s.undo();
    expect(keys.map((k) => s.stateOf(k))).toEqual(['pending', 'pending', 'pending']);
    await s.flush();
    db.close();
  });
});

import { normalizePlannerPrefs as _np } from '../src/progress/planner-store';
describe('Tarefa 017: preferências do planner', () => {
  it('hideDone persiste e o padrão é falso', () => {
    expect(_np({}).hideDone).toBe(false);
    expect(_np({ hideDone: true }).hideDone).toBe(true);
    expect(_np('lixo').hideDone).toBe(false);
  });
});
