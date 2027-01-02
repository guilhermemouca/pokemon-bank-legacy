import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import abRaw from '../src/catalog/ab/abilities.json';
import { parseAbCatalog } from '../src/catalog/ab';
import { openProgressDb } from '../src/progress/db';
import { makeBackup, parseBackup } from '../src/progress/backup';
import { ABILITY_DEX_CONFIG, MOVE_DEX_CONFIG, RegistryStore } from '../src/progress/registry-store';
import { planFill, planInitializeRegistered, type FillItem } from '../src/domain/fill';
import {
  ABILITY_SWITCH_VGS, NO_ABILITY_FILTERS, abilityRowOf, buildAbilityViews, filterAbilities, ownedChangeRoutes, type AbilityView,
} from '../src/domain/abilitydex';
import { catalog } from './helpers';

const NOW = '2026-12-17T12:00:00Z';
const cat = parseAbCatalog(abRaw);
const readJson = <T = any>(p: string): T => JSON.parse(readFileSync(`public/data/v1/${p}`, 'utf8'));
const index = readJson<{ rows: [number, string, string][] }>('index.json').rows;
const core = readJson('core.json');
const views: AbilityView[] = buildAbilityViews({
  rows: readJson<{ rows: any[] }>('abilities.json').rows.map(abilityRowOf), map: readJson('abilitymap.json'), pokemon: readJson('pokemon.json').rows, forms: readJson('forms.json'),
  speciesBank: readJson('speciesbank.json'), cat,
  speciesName: new Map(index.map((r) => [r[0], { identifier: r[1], name: r[2] }])),
  vgGeneration: new Map(core.versionGroups.map((g: any) => [g.id, g.generationId])),
});
const view = (id: string) => views.find((v) => v.row.identifier === id)!;
const count = (f: (v: AbilityView) => boolean) => views.filter(f).length;

const item = (key: string, status: FillItem['status'], eligible = true): FillItem => ({ key, status, eligible });

describe('Catálogo da Ability Dex', () => {
  it('é válido; habilidades, espécies e fontes citadas existem', () => {
    const idents = new Set(views.map((v) => v.row.identifier));
    const species = new Set(index.map((r) => r[1]));
    const sources = new Set(catalog.sources.map((x) => x.id));
    for (const sp of cat.specials) expect(idents.has(sp.ability), sp.ability).toBe(true);
    for (const r of cat.hiddenBank.rows) expect(species.has(r.species), r.species).toBe(true);
    const evs = [cat.registration.general.evidence, cat.hiddenBank.evidence, ...cat.items.map((x) => x.evidence), ...cat.methods.map((x) => x.evidence), ...cat.specials.flatMap((x) => [x.evidence, ...x.routes.map((r) => r.evidence)])];
    for (const ev of evs) for (const sid of ev.sources) expect(sources.has(sid), sid).toBe(true);
    expect(cat.registration.general.evidence.grade).toBe('inferred'); // nenhuma fonte define as habilidades registráveis
  });
  it('rejeita itens duplicados', () => {
    const bad = structuredClone(abRaw) as any;
    bad.specials.push(bad.specials[0]);
    expect(() => parseAbCatalog(bad)).toThrow(/duplicado/);
  });
});

describe('Existência, elegibilidade e identificadores', () => {
  it('375 habilidades importadas; identificadores únicos; nem todas elegíveis', () => {
    expect(views).toHaveLength(375);
    expect(new Set(views.map((v) => v.key)).size).toBe(375);
    const eligible = count((v) => v.eligibility === 'eligible');
    expect(eligible).toBeGreaterThan(250);
    expect(eligible).toBeLessThan(375);
    expect(count((v) => !v.row.mainSeries && v.eligibility !== 'not-registrable')).toBe(0);
    expect(count((v) => v.eligibility === 'eligible' && v.currentStorable.length === 0 && !v.pastOnly)).toBe(0);
  });
  it('As One (Glastrier) e As One (Spectrier) são independentes (mesmo nome, ids, chaves, rótulos e registros distintos)', async () => {
    const g = view('as-one-glastrier'), sp = view('as-one-spectrier');
    expect(g.row.name).toBe(sp.row.name);
    expect(g.row.id).not.toBe(sp.row.id);
    expect(g.key).not.toBe(sp.key);
    expect(g.name).toBe('As One (Glastrier)');
    expect(sp.name).toBe('As One (Spectrier)');
    expect(g.holders.map((h) => h.identifier)).toEqual(['calyrex-ice']);
    expect(sp.holders.map((h) => h.identifier)).toEqual(['calyrex-shadow']);
    const db = await openProgressDb(new IDBFactory());
    const s = new RegistryStore(ABILITY_DEX_CONFIG, db, () => NOW);
    await s.load();
    s.set(g.key, 'registered');
    expect(s.statusOf(sp.key)).toBe('unassessed');
    await s.flush();
  });
  it('habilidade só de Mega/forma de batalha tem Pokémon, mas não é elegível; sem Pokémon também não', () => {
    const mega = views.filter((v) => v.category === 'temporary');
    expect(mega.length).toBeGreaterThan(0);
    for (const v of mega) { expect(v.eligibility).toBe('unverified'); expect(v.holders.every((h) => !h.storable)).toBe(true); expect(v.routes).toEqual([]); }
    expect(view('delta-stream').eligibility).toBe('unverified');
    expect(views.filter((v) => v.holders.length === 0).every((v) => v.eligibility !== 'eligible')).toBe(true);
  });
});

describe('Habilidades comuns e ocultas; Capsule e Patch', () => {
  it('Hidden Ability só tem Patch/raid/legado, nunca Capsule; Capsule só entre duas comuns', () => {
    const imp = view('imposter');
    expect(imp.category).toBe('hidden-only');
    expect(imp.methods).toContain('patch');
    expect(imp.methods).not.toContain('capsule');
    const caps = views.flatMap((v) => v.routes.filter((r) => r.method === 'capsule'));
    expect(caps.length).toBeGreaterThan(0);
    for (const r of caps) { expect(r.holder!.hidden).toBe(false); expect(r.changesOwned).toBe(true); }
  });
  it('Patch só em Sword/Shield, BDSP e Scarlet/Violet; volta à comum só em Scarlet/Violet; jogos sem habilidade ativa nunca geram rota', () => {
    const all = views.flatMap((v) => v.routes);
    const patch = all.filter((r) => r.method === 'patch');
    expect(patch.length).toBeGreaterThan(0);
    for (const r of patch) { expect(r.holder!.hidden).toBe(true); for (const g of r.games) expect(ABILITY_SWITCH_VGS).toContain(g); }
    const back = all.filter((r) => r.method === 'patch-return');
    expect(back.length).toBeGreaterThan(0);
    for (const r of back) { expect(r.holder!.hidden).toBe(false); for (const g of r.games) expect([25, 26, 27]).toContain(g); }
    for (const r of all.filter((x) => x.method === 'capture')) for (const g of r.games) expect([19, 24, 30, 31]).not.toContain(g);
  });
  it('habilidade substituída em geração nova não gera rota em jogos mais novos', () => {
    const gen = new Map<number, number>(core.versionGroups.map((g: any) => [g.id, g.generationId]));
    const past = views.flatMap((v) => v.routes).filter((r) => r.holder && r.holder.untilGeneration > 0 && r.method === 'capture');
    for (const r of past) for (const g of r.games) expect(gen.get(g)!).toBeLessThanOrEqual(r.holder!.untilGeneration);
    expect(views.some((v) => v.holders.some((h) => h.untilGeneration > 0))).toBe(true);
  });
});

describe('Casos especiais', () => {
  it('Battle Bond: rota própria (demo de Sun/Moon e Bank), sem Capsule/Patch, forma Ash não armazenável, habilidade registrável', () => {
    const v = view('battle-bond');
    expect(v.category).toBe('special');
    expect(v.eligibility).toBe('eligible');
    expect(v.bank).toBe('bank-documented');
    expect(v.special!.forbids).toEqual(['ability-capsule', 'ability-patch']);
    const demo = v.routes.find((r) => r.id === 'special:sm-demo')!;
    expect(demo).toMatchObject({ bank: 'bank-required', games: [17, 18], grade: 'documented' });
    expect(v.routes.some((r) => ['capsule', 'patch', 'patch-return'].includes(r.method))).toBe(false);
    const ash = v.holders.find((h) => h.identifier === 'greninja-ash')!;
    const bb = v.holders.find((h) => h.identifier === 'greninja-battle-bond')!;
    expect(ash.storable).toBe(false);
    expect(bb.storable).toBe(true);
  });
  it('Power Construct: forma Complete não é armazenável, mas a habilidade é registrável pelas formas 10%/50%', () => {
    const v = view('power-construct');
    expect(v.holders.find((h) => h.identifier === 'zygarde-complete')!.storable).toBe(false);
    expect(v.holders.filter((h) => h.storable).map((h) => h.identifier).sort()).toEqual(['zygarde-10-power-construct', 'zygarde-50-power-construct']);
    expect(v.eligibility).toBe('eligible');
    expect(v.routes.every((r) => r.holder?.storable)).toBe(true);
  });
  it('formas fundidas e Own Tempo: sem Patch para exclusivas; Rockruff Own Tempo é lacuna sem rota afirmada', () => {
    for (const id of ['as-one-glastrier', 'as-one-spectrier']) {
      const v = view(id);
      expect(v.special!.kind).toBe('fused-form');
      expect(v.routes.every((r) => r.method === 'fused-form' && r.grade !== 'documented')).toBe(true);
    }
    const ot = view('own-tempo');
    expect(ot.special!.routes).toEqual([]);
    expect(ot.special!.evidence.grade).toBe('unverified');
    expect(ot.holders.some((h) => h.identifier === 'rockruff')).toBe(false);
  });
  it('só Battle Bond é dependente documentada do Bank; Hidden Ability rara não vira Bank automaticamente', () => {
    expect(views.filter((v) => v.bank === 'bank-documented').map((v) => v.row.identifier)).toEqual(['battle-bond']);
    const withTable = new Set(cat.hiddenBank.rows.map((r) => r.species));
    const hidden = views.filter((v) => v.category === 'hidden-only' && v.holders.some((h) => withTable.has(h.speciesIdentifier)));
    expect(hidden.length).toBeGreaterThan(0);
    expect(hidden.some((v) => v.bank === 'switch')).toBe(true);
    for (const v of views.filter((x) => x.bank === 'bank-inferred')) expect(v.grade).toBe('inferred');
  });
});

describe('Filtros e prioridade de exemplares possuídos', () => {
  const env = (owned: string[] = []) => ({ statusOf: () => 'unassessed' as const, ownedSpecies: new Set(owned) });
  it('busca por habilidade e por Pokémon', () => {
    expect(filterAbilities(views, { ...NO_ABILITY_FILTERS, query: 'battle bond' }, env()).map((v) => v.row.identifier)).toContain('battle-bond');
    expect(filterAbilities(views, { ...NO_ABILITY_FILTERS, query: 'greninja' }, env()).map((v) => v.row.identifier)).toContain('battle-bond');
    expect(filterAbilities(views, { ...NO_ABILITY_FILTERS, bank: 'bank-documented' }, env())).toHaveLength(1);
    const onlyBank = filterAbilities(views, { ...NO_ABILITY_FILTERS, onlyBank: true }, env());
    expect(onlyBank.map((v) => v.row.identifier)).toContain('battle-bond');
    expect(onlyBank.some((v) => v.bank === 'switch' || v.bank === 'unknown')).toBe(false);
    expect(filterAbilities(views, { ...NO_ABILITY_FILTERS, method: 'patch' }, env()).every((v) => v.methods.includes('patch'))).toBe(true);
    expect(filterAbilities(views, { ...NO_ABILITY_FILTERS, vg: 25 }, env()).every((v) => v.games.includes(25))).toBe(true);
  });
  it('só considera exemplar possuído com rota de alteração; não presume a habilidade atual', () => {
    expect(filterAbilities(views, { ...NO_ABILITY_FILTERS, ownedChange: true }, env())).toEqual([]);
    const res = filterAbilities(views, { ...NO_ABILITY_FILTERS, ownedChange: true }, env(['ditto']));
    expect(res.map((v) => v.row.identifier)).toContain('imposter'); // Patch altera um Ditto possuído
    expect(res.every((v) => ownedChangeRoutes(v, new Set(['ditto'])).length > 0)).toBe(true);
    expect(res.some((v) => v.row.identifier === 'battle-bond')).toBe(false);
  });
});

describe('Preenchimento, persistência e backups', () => {
  const open = async (f = new IDBFactory()) => ({ f, db: await openProgressDb(f) });
  it('inicialização em massa só marca elegíveis; inversa (faltantes) e pendências preservadas', () => {
    const items = views.map((v) => item(v.key, v.key === 'intimidate' ? 'pending' : 'unassessed', v.eligibility === 'eligible'));
    const plan = planInitializeRegistered(items);
    expect(plan.counts.change).toBe(count((v) => v.eligibility === 'eligible') - 1);
    expect(plan.changes.some((c) => c.key === 'intimidate' || c.key === 'delta-stream')).toBe(false);
    const missing = planFill('mark-pending', items, new Set(['battle-bond', 'delta-stream']));
    expect(missing.changes.map((c) => c.key)).toEqual(['battle-bond']);
    expect(missing.counts.ineligible).toBe(1);
  });
  it('persiste registros e pendências sem tocar na Move Dex; desfazer/refazer', async () => {
    const { f, db } = await open();
    const s = new RegistryStore(ABILITY_DEX_CONFIG, db, () => NOW), md = new RegistryStore(MOVE_DEX_CONFIG, db, () => NOW);
    await s.load(); await md.load();
    s.set('battle-bond', 'registered'); s.set('as-one-spectrier', 'pending'); md.set('tackle', 'registered');
    await s.flush(); await md.flush(); db.close();
    const again = await open(f);
    const s2 = new RegistryStore(ABILITY_DEX_CONFIG, again.db, () => NOW), md2 = new RegistryStore(MOVE_DEX_CONFIG, again.db, () => NOW);
    await s2.load(); await md2.load();
    expect(s2.statusOf('battle-bond')).toBe('registered');
    expect(s2.statusOf('as-one-spectrier')).toBe('pending');
    expect(s2.statusOf('as-one-glastrier')).toBe('unassessed');
    expect(s2.statusOf('tackle')).toBe('unassessed');
    expect(md2.statusOf('battle-bond')).toBe('unassessed');
    expect(md2.statusOf('tackle')).toBe('registered');
    s2.applyChanges('Lote', planFill('mark-registered', [item('a', 'unassessed'), item('b', 'unassessed')], null).changes);
    expect(s2.undo()).toBe('Lote');
    expect(s2.statusOf('a')).toBe('unassessed');
    expect(s2.redo()).toBe('Lote');
    expect(s2.statusOf('b')).toBe('registered');
  });
  it('backup exportado e restaurado preserva os registros da Ability Dex', async () => {
    const { db } = await open();
    const s = new RegistryStore(ABILITY_DEX_CONFIG, db, () => NOW);
    await s.load();
    s.set('battle-bond', 'registered'); s.set('as-one-glastrier', 'pending');
    await s.flush();
    const snap = await db.snapshot('x');
    const parsed = parseBackup(JSON.stringify(makeBackup(snap.progress, snap.settings, new Date(NOW))));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const target = await open();
    await target.db.replaceAll(parsed.backup.data, parsed.backup.settings);
    const s2 = new RegistryStore(ABILITY_DEX_CONFIG, target.db, () => NOW);
    await s2.load();
    expect(s2.statusOf('battle-bond')).toBe('registered');
    expect(s2.statusOf('as-one-glastrier')).toBe('pending');
  });
});
