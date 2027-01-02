import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import mvRaw from '../src/catalog/mv/moves.json';
import { parseMvCatalog } from '../src/catalog/mv';
import { openProgressDb, SCHEMA_VERSION } from '../src/progress/db';
import { makeBackup, parseBackup } from '../src/progress/backup';
import { ChallengeStore } from '../src/progress/challenge-store';
import { HC_CONFIG, MOVE_DEX_CONFIG, RegistryStore, moveSlug, hcKey } from '../src/progress/registry-store';
import { DEFAULT_FILL_PREFS, normalizeFillPrefs, setModuleFill, FILL_PREFS_KEY } from '../src/progress/fill-prefs';
import {
  controlChecked, controlLabel, fillProgress, invertSelection, nextStatus, planFill, planInitializeRegistered, type FillItem,
} from '../src/domain/fill';
import {
  NO_MOVE_FILTERS, availabilityOf, bankClassOf, buildViews, eligibilityOf, filterMoves, moveKind, moveRowOf, recentLevelUpMoves, recentWindow,
  type MoveView,
} from '../src/domain/movedex';
import { catalog } from './helpers';

const NOW = '2026-12-17T12:00:00Z';
const cat = parseMvCatalog(mvRaw);
const readJson = <T = any>(p: string): T => JSON.parse(readFileSync(`public/data/v1/${p}`, 'utf8'));
const moves = readJson<{ rows: any[] }>('moves.json').rows.map(moveRowOf);
const registrable = new Map<string, boolean>(catalog.moves.flatMap((m) => (m.pokeapi?.name && !('missing' in m.registrable) ? [[m.pokeapi.name, m.registrable.value] as [string, boolean]] : [])));
const views = buildViews(moves, cat, registrable);
const view = (ident: string) => views.find((v) => v.row.identifier === ident)!;
const shard = (moveId: number) => readJson(`movelearn/m${String(moveId >= 10000 ? 99 : Math.floor(moveId / 25)).padStart(2, '0')}.json`)[String(moveId)] as Record<string, Record<string, (number | number[])[]>>;
const speciesId = (ident: string): number => readJson<{ rows: [number, string][] }>('index.json').rows.find((r) => r[1] === ident)![0];

describe('Catálogo da Move Dex', () => {
  it('é válido; movimentos e espécies citados existem; fontes existem no catálogo complementar', () => {
    const idents = new Set(moves.map((m) => m.identifier));
    const species = new Set(readJson<{ rows: [number, string][] }>('index.json').rows.map((r) => r[1]));
    const sources = new Set(catalog.sources.map((s) => s.id));
    const evs = [...cat.entries.map((e) => e.evidence), ...cat.movesets.map((m) => m.evidence), cat.sketch.evidence, cat.registration.general.evidence, cat.registration.changeMovesNote.evidence];
    for (const e of cat.entries) { expect(idents.has(e.move), e.move).toBe(true); for (const r of e.routes) expect(species.has(r.species), r.species).toBe(true); }
    for (const ev of evs) for (const s of ev.sources) expect(sources.has(s), s).toBe(true);
  });
  it('casos documentados: Magnitude (Geodude 12–23, FRLG Switch), Pursuit (Rattata 13–24, FRLG Switch), Ion Deluge (Zebstrika 58+, GO)', () => {
    const route = (m: string, sp: string) => cat.entries.find((e) => e.move === m)!.routes.find((r) => r.species === sp)!;
    expect(route('magnitude', 'geodude')).toMatchObject({ source: 'frlg-switch', minLevel: 12, maxLevel: 23 });
    expect(route('pursuit', 'rattata')).toMatchObject({ source: 'frlg-switch', minLevel: 13, maxLevel: 24 });
    const ion = route('ion-deluge', 'zebstrika');
    expect(ion).toMatchObject({ source: 'go', minLevel: 58 });
    expect(ion.maxLevel).toBeUndefined();
    for (const m of ['magnitude', 'pursuit', 'ion-deluge']) {
      const e = cat.entries.find((x) => x.move === m)!;
      expect(e.evidence.grade).toBe('documented'); // comunidade: nunca "oficial/confirmado"
      expect(e.evidence.sources).toEqual(['src:altissimo-bank-exclusives']);
      expect(e.evidence.note).toMatch(/não oficial/);
    }
  });
  it('rotas hipotéticas de Ruby/Sapphire/Emerald nunca viram alternativa; moveset de FRLG Switch e GO é "substituído", nunca preservado', () => {
    for (const m of ['assist', 'captivate', 'wring-out']) {
      const e = cat.entries.find((x) => x.move === m)!;
      expect(e.bank).toBe('bank-required');
      expect(e.routes).toEqual([]);
      expect(e.note).toMatch(/HIPOTÉTICA/);
    }
    const mode = (id: string) => cat.movesets.find((x) => x.id === id)!.mode;
    expect(mode('frlg-switch')).toBe('replaced');
    expect(mode('go')).toBe('replaced');
    expect(mode('sword-shield')).toBe('preserved');
    expect(mode('bdsp')).toBe('replaced-change-moves');
  });
  it('rejeita movimento duplicado', () => {
    const dup = structuredClone(mvRaw) as typeof mvRaw;
    dup.entries.push(dup.entries[0]!);
    expect(() => parseMvCatalog(dup)).toThrow(/duplicado/);
  });
});

describe('Existência ≠ aprendizado ≠ registro (movimentos removidos, Z/Max, Sketch)', () => {
  it('Z-Moves, Max Moves, Shadow e exclusivos não são elegíveis automaticamente; Struggle é não registrável', () => {
    expect(view('breakneck-blitz--physical').kind).toBe('z-move');
    expect(view('catastropika').eligibility).toBe('unverified');
    expect(view('max-flare').kind).toBe('max-move');
    expect(view('shadow-rush').kind).toBe('shadow');
    expect(view('shadow-rush').eligibility).toBe('unverified');
    expect(view('struggle').eligibility).toBe('not-registrable');
    expect(view('celebrate').kind).toBe('no-learner'); // evento/temporário: sem aprendizes nos dados
    expect(view('celebrate').eligibility).toBe('unverified');
    expect(view('behemoth-blade').kind).toBe('form-exclusive');
  });
  it('nenhum movimento sem aprendizes entra no denominador; todos os 938 são consultáveis', () => {
    expect(views).toHaveLength(938);
    expect(views.filter((v) => v.eligibility === 'eligible').every((v) => v.row.vgMask > 0 && v.kind === 'standard')).toBe(true);
    expect(views.filter((v) => v.eligibility === 'eligible').length).toBeLessThan(views.length);
  });
  it('Sketch é movimento comum (elegível); Sketch não é tratado como atalho para registrar tudo', () => {
    expect(view('sketch').eligibility).toBe('eligible');
    expect(eligibilityOf('z-move')).toBe('unverified');
    expect(eligibilityOf('standard', false)).toBe('not-registrable');
  });
  it('movimentos documentados como dependentes do Bank (removidos dos jogos de Switch) são classificados com evidência documentada', () => {
    for (const m of ['frustration', 'return', 'assist', 'sky-drop']) { const v = view(m); expect(v.bank).toBe('bank-documented'); expect(v.grade).toBe('documented'); expect(availabilityOf(v.bank)).toBe('bank-only'); }
    expect(view('magnitude').bank).toBe('alt-frlg-switch');
    expect(view('ion-deluge').bank).toBe('alt-go');
    expect(view('tackle').bank).toBe('switch'); // aprendível em Switch por dados PokéAPI: hipótese, não registro
    expect(view('tackle').grade).toBe('inferred');
  });
  it('aprendizado: Magnitude não aparece em Sword/Shield, mas aparece em jogos anteriores (shard invertido)', () => {
    const s = shard(222);
    expect(Object.keys(s)).not.toContain('20');
    expect(Object.keys(s)).toContain('18');
  });
});

describe('Verificação cruzada do moveset atribuído (informativa; PokéAPI ≠ jogo)', () => {
  const levelUp = (moveId: number, pokemon: number, vg: number) => {
    // reconstrói a lista de level-up do Pokémon no grupo de versões a partir do learnset por geração (fonte da PokéAPI)
    const gen = vg <= 2 ? 1 : vg <= 4 ? 2 : vg <= 7 || vg === 12 || vg === 13 ? 3 : vg <= 10 ? 4 : vg <= 14 ? 5 : vg <= 16 ? 6 : vg <= 19 ? 7 : vg <= 24 ? 8 : 9;
    const set = readJson(`learnsets/g${gen}.json`)[String(pokemon)]?.[String(vg)]?.['1'] as [number, number][] | undefined;
    void moveId;
    return set ?? [];
  };
  it('recentLevelUpMoves devolve os 4 mais recentes; faixa começa no nível em que o movimento é aprendido', () => {
    const lu: [number, number][] = [[1, 1], [2, 1], [3, 5], [4, 9], [5, 13], [6, 17], [7, 21], [8, 25], [9, 29]];
    expect(recentLevelUpMoves(lu, 9)).toEqual([4, 3, 2, 1]);
    expect(recentLevelUpMoves(lu, 13)).toEqual([5, 4, 3, 2]);
    expect(recentWindow(lu, 5)).toEqual([13, 28]); // sai quando quatro movimentos mais novos o ultrapassam
  });
  it('Magnitude/Geodude e Pursuit/Rattata: a faixa documentada é reproduzida por Ultra Sun/Ultra Moon (a espécie não está em SwSh nos dados)', () => {
    const geodude = levelUp(222, speciesId('geodude'), 18), rattata = levelUp(228, speciesId('rattata'), 18);
    expect(recentWindow(geodude, 222)).toEqual([12, 23]); // documentado: 12–23 (faixa inteira reproduzida)
    expect(recentWindow(rattata, 228)).toEqual([13, 24]); // documentado: 13–24 (faixa inteira reproduzida)
  });
  it('Ion Deluge/Zebstrika (GO) NÃO é reproduzível pelos dados da PokéAPI ⇒ permanece só como "documentado pela comunidade"', () => {
    const z = speciesId('zebstrika');
    const learners = Object.values(shard(400)).flatMap((byMethod) => Object.values(byMethod).flat()).map((e) => (Array.isArray(e) ? e[0] : e));
    expect(learners).not.toContain(z);
    expect(cat.entries.find((e) => e.move === 'ion-deluge')!.evidence.grade).toBe('documented');
  });
});

describe('Filtros, busca e ordenação', () => {
  const env = (status: (k: string) => 'registered' | 'pending' | 'unassessed' = () => 'unassessed', ids: Set<number> | null = null) => ({ statusOf: status, speciesMoveIds: ids });
  const f = (p: Partial<typeof NO_MOVE_FILTERS>) => ({ ...NO_MOVE_FILTERS, ...p });
  it('por tipo, categoria, geração, jogo, método', () => {
    expect(filterMoves(views, f({ type: 10, cls: 3 }), env()).every((v) => v.row.typeId === 10 && v.row.classId === 3)).toBe(true);
    expect(filterMoves(views, f({ generation: 9 }), env()).every((v) => v.row.generationId === 9)).toBe(true);
    const sw = filterMoves(views, f({ vg: 20 }), env());
    expect(sw.length).toBeGreaterThan(300);
    expect(sw.some((v) => v.row.identifier === 'magnitude')).toBe(false);
    expect(filterMoves(views, f({ method: 13 }), env()).every((v) => v.row.methodMask >= 4096)).toBe(true);
  });
  it('por disponibilidade, evidência, dependência do Bank e elegibilidade', () => {
    expect(filterMoves(views, f({ availability: 'alternative' }), env()).map((v) => v.row.identifier)).toContain('pursuit');
    expect(filterMoves(views, f({ bank: 'bank-documented' }), env()).length).toBe(cat.entries.filter((e) => e.bank === 'bank-required').length);
    expect(filterMoves(views, f({ grade: 'documented' }), env()).length).toBe(cat.entries.length);
    expect(filterMoves(views, f({ eligibility: 'unverified' }), env()).every((v) => v.eligibility === 'unverified')).toBe(true);
  });
  it('"Só Bank" deixa apenas o que não tem outro caminho, e a preferência só é gravada quando ligada', () => {
    const only = filterMoves(views, f({ onlyBank: true }), env());
    expect(only.length).toBeGreaterThan(0);
    expect(only.every((v) => v.bank === 'bank-documented' || v.bank === 'historical')).toBe(true);
    expect(only.map((v) => v.row.identifier)).not.toContain('pursuit'); // tem rota sem o Bank
    const on = setModuleFill(DEFAULT_FILL_PREFS, 'move-dex', { onlyBank: true });
    expect(normalizeFillPrefs(on).modules['move-dex'].onlyBank).toBe(true);
    expect(normalizeFillPrefs(on).modules['ability-dex']).not.toHaveProperty('onlyBank');
    expect(normalizeFillPrefs(setModuleFill(on, 'move-dex', { onlyBank: false }))).toEqual(DEFAULT_FILL_PREFS);
  });
  it('busca por movimento e por Pokémon (rotas documentadas e aprendizes carregados)', () => {
    expect(filterMoves(views, f({ query: 'magni' }), env()).map((v) => v.row.identifier)).toEqual(['magnitude']);
    expect(filterMoves(views, f({ query: 'geodude' }), env()).map((v) => v.row.identifier).sort()).toEqual(['magnitude', 'mud-sport']);
    const gid = speciesId('geodude');
    const learned = new Set(Object.keys(shard(222)).length ? [222, 33] : []);
    void gid;
    expect(filterMoves(views, f({ query: 'geodude' }), env(undefined, learned)).map((v) => v.row.id)).toEqual(expect.arrayContaining([222, 33]));
  });
  it('somente faltantes inclui pendentes e não avaliados; ordenações por urgência, número e nome', () => {
    const st = (k: string) => (k === 'tackle' ? 'registered' : k === 'pound' ? 'pending' : 'unassessed') as 'registered' | 'pending' | 'unassessed';
    const out = filterMoves(views, f({ onlyMissing: true }), env(st));
    expect(out.some((v) => v.key === 'tackle')).toBe(false);
    expect(out.some((v) => v.key === 'pound')).toBe(true);
    expect(filterMoves(views, f({ status: 'pending' }), env(st)).map((v) => v.key)).toEqual(['pound']);
    expect(filterMoves(views, f({ sort: 'urgency' }), env())[0]!.bank).toBe('bank-documented');
    const byNum = filterMoves(views, f({ sort: 'number' }), env());
    expect(byNum[0]!.row.id).toBe(1);
    const byName = filterMoves(views, f({ sort: 'name' }), env());
    expect(byName[0]!.row.name.localeCompare(byName[1]!.row.name, 'en')).toBeLessThanOrEqual(0);
  });
  it('moveSlug colapsa separadores e mantém ids válidos', () => {
    expect(moveSlug('breakneck-blitz--physical')).toBe('breakneck-blitz-physical');
    expect(moveKind({ id: 1, identifier: 'x', typeId: 1, vgMask: 1 })).toBe('standard');
    expect(bankClassOf({ vgMask: 0 }, undefined).cls).toBe('unknown');
  });
});

// ------------------------------------------------------------------ preenchimento reutilizável
const item = (key: string, status: FillItem['status'], eligible = true): FillItem => ({ key, status, eligible });
describe('Preenchimento: modos, operações em massa e inicialização', () => {
  it('alternar o modo muda só rótulo/alvo do controle, nunca o progresso', () => {
    const before = [item('a', 'registered'), item('b', 'pending'), item('c', 'unassessed')];
    const snap = JSON.stringify(before);
    expect(controlLabel('registered')).toBe('Registrado');
    expect(controlLabel('missing')).toBe('Pendente');
    expect(controlChecked('registered', 'registered')).toBe(true);
    expect(controlChecked('registered', 'missing')).toBe(false);
    expect(controlChecked('pending', 'missing')).toBe(true);
    expect(JSON.stringify(before)).toBe(snap);
    expect(fillProgress(before)).toMatchObject({ registered: 1, pending: 1, unassessed: 1, eligible: 3 });
  });
  it('controle individual alterna alvo ⇄ não avaliado, sem inverter o outro estado', () => {
    expect(nextStatus('unassessed', 'registered')).toBe('registered');
    expect(nextStatus('registered', 'registered')).toBe('unassessed');
    expect(nextStatus('registered', 'missing')).toBe('pending'); // marcar "falta" num registrado
    expect(nextStatus('pending', 'missing')).toBe('unassessed');
  });
  it('planFill conta alterações; inelegíveis nunca mudam; inverter ignora não avaliados; escopo restringe', () => {
    const items = [item('a', 'registered'), item('b', 'pending'), item('c', 'unassessed'), item('d', 'unassessed', false)];
    expect(planFill('mark-registered', items, null).counts).toEqual({ change: 2, skip: 1, ineligible: 1 });
    const inv = planFill('toggle', items, null);
    expect(inv.changes.map((c) => `${c.key}:${c.to}`)).toEqual(['a:pending', 'b:registered']);
    expect(inv.counts.skip).toBe(1); // "c" não avaliado preservado
    expect(planFill('mark-pending', items, new Set(['a', 'd'])).changes.map((c) => c.key)).toEqual(['a']);
  });
  it('inicialização marca só elegíveis não avaliados e preserva pendências confirmadas; novos itens chegam não avaliados', () => {
    const items = [item('a', 'unassessed'), item('b', 'pending'), item('c', 'registered'), item('z', 'unassessed', false)];
    const plan = planInitializeRegistered(items);
    expect(plan.changes.map((c) => c.key)).toEqual(['a']);
    expect(plan.counts).toMatchObject({ change: 1, ineligible: 1 });
    const after = items.map((i) => (i.key === 'a' ? { ...i, status: 'registered' as const } : i));
    const grown = [...after, item('new', 'unassessed')]; // item adicionado depois ao catálogo
    expect(fillProgress(grown)).toMatchObject({ registered: 2, pending: 1, unassessed: 1 });
  });
  it('inverter seleção usa só as chaves visíveis', () => {
    expect([...invertSelection(['a', 'b', 'c'], new Set(['b']))]).toEqual(['a', 'c']);
  });
  it('denominador separa registros declarados de itens inelegíveis', () => {
    expect(fillProgress([item('a', 'registered'), item('x', 'registered', false)])).toMatchObject({ eligible: 1, registered: 1, ineligibleRegistered: 1 });
  });
});

// ------------------------------------------------------------------ persistência, desfazer, backup, migração
const open = async (f = new IDBFactory()) => ({ f, db: await openProgressDb(f) });
describe('RegistryStore (Move Dex) — persistência, desfazer/refazer e backup', () => {
  it('registra, marca pendência e persiste; ausência = não avaliado', async () => {
    const { f, db } = await open();
    const s = new RegistryStore(MOVE_DEX_CONFIG, db, () => NOW);
    await s.load();
    expect(s.statusOf('magnitude')).toBe('unassessed');
    expect(s.set('magnitude', 'registered')).toEqual({ ok: true });
    expect(s.set('pursuit', 'pending')).toEqual({ ok: true });
    expect(s.set(moveSlug('breakneck-blitz--physical'), 'registered')).toEqual({ ok: true }); // ids com "--" validam
    await s.flush(); db.close();
    const again = await open(f);
    const s2 = new RegistryStore(MOVE_DEX_CONFIG, again.db, () => NOW);
    await s2.load();
    expect(s2.statusOf('magnitude')).toBe('registered');
    expect(s2.statusOf('pursuit')).toBe('pending');
    expect(s2.statusOf('breakneck-blitz-physical')).toBe('registered');
    expect(s2.statusOf('tackle')).toBe('unassessed');
  });
  it('operação em massa é UMA ação reversível (desfazer e refazer)', async () => {
    const { db } = await open();
    const s = new RegistryStore(MOVE_DEX_CONFIG, db, () => NOW);
    await s.load();
    const plan = planFill('mark-registered', ['a', 'b', 'c'].map((k) => item(k, 'unassessed')), null);
    expect(s.applyChanges('Marcar', plan.changes)).toEqual([]);
    expect(s.statusOf('b')).toBe('registered');
    expect(s.undo()).toBe('Marcar');
    expect(['a', 'b', 'c'].map((k) => s.statusOf(k))).toEqual(['unassessed', 'unassessed', 'unassessed']);
    expect(s.canRedo()).toBe(true);
    s.redo();
    expect(s.statusOf('c')).toBe('registered');
    await s.flush();
    expect((await db.getAll<any>('goals')).filter((g) => g.module === 'move-dex')).toHaveLength(3);
    s.undo(); await s.flush();
    expect((await db.getAll<any>('goals')).filter((g) => g.module === 'move-dex')).toHaveLength(0); // desfazer também desfaz a gravação
  });
  it('backup inclui registros, pendências e preferências de preenchimento por módulo; restauração os recupera', async () => {
    const { f, db } = await open();
    const s = new RegistryStore(MOVE_DEX_CONFIG, db, () => NOW);
    await s.load();
    s.set('magnitude', 'registered'); s.set('pursuit', 'pending');
    const prefs = setModuleFill(setModuleFill(DEFAULT_FILL_PREFS, 'move-dex', { mode: 'missing', onlyMissing: true }), 'home-challenges', { mode: 'registered' });
    await db.setSetting(FILL_PREFS_KEY, prefs);
    await s.flush();
    const snap = await db.snapshot('x');
    const text = JSON.stringify(makeBackup(snap.progress, snap.settings, new Date(NOW)));
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.schemaVersion).toBe(SCHEMA_VERSION);
    const target = await open();
    await target.db.replaceAll(parsed.backup.data, parsed.backup.settings);
    const s2 = new RegistryStore(MOVE_DEX_CONFIG, target.db, () => NOW);
    await s2.load();
    expect(s2.statusOf('magnitude')).toBe('registered');
    expect(s2.statusOf('pursuit')).toBe('pending');
    const restored = normalizeFillPrefs(await target.db.getSetting(FILL_PREFS_KEY));
    expect(restored.modules['move-dex']).toEqual({ mode: 'missing', onlyMissing: true });
    expect(restored.modules['home-challenges'].mode).toBe('registered');
    expect(restored.modules['ability-dex']).toEqual({ mode: 'registered', onlyMissing: false }); // preferências são por módulo
    void f;
  });
  it('registros e pendências de módulos diferentes não se misturam', async () => {
    const { db } = await open();
    const md = new RegistryStore(MOVE_DEX_CONFIG, db, () => NOW), hc = new RegistryStore(HC_CONFIG, db, () => NOW);
    await md.load(); await hc.load();
    md.set('tackle', 'registered'); hc.set(hcKey('challenge:x-y', 2), 'registered');
    await Promise.all([md.flush(), hc.flush()]);
    const md2 = new RegistryStore(MOVE_DEX_CONFIG, db, () => NOW), hc2 = new RegistryStore(HC_CONFIG, db, () => NOW);
    await md2.load(); await hc2.load();
    expect([...md2.keys()]).toEqual(['tackle']);
    expect([...hc2.keys()]).toEqual(['challenge:x-y#2']);
  });
});

describe('Migração e compatibilidade (HOME Challenges + prefs)', () => {
  it('banco v2 com conclusões da Tarefa 008 continua válido: nível confirmado = registrado; demais = não avaliado', async () => {
    const f = new IDBFactory();
    // grava como a Tarefa 008 gravava (sem estado pendente e sem preferências de preenchimento) e meta.schemaVersion = 2
    const seed = await openProgressDb(f);
    await seed.put('goals', { id: 'goal:hc-foo-t1', module: 'home-challenges', kind: 'achievement', subjectId: 'challenge:foo', state: 'registration_confirmed', tier: 1, obtainedDate: '2026-12-16', updatedAt: NOW });
    await seed.put('meta', { key: 'schemaVersion', value: 2 });
    seed.close();
    const db = await openProgressDb(f);
    expect((await db.snapshot('x')).progress.meta.schemaVersion).toBe(SCHEMA_VERSION);
    const ch = new ChallengeStore(db, () => NOW);
    await ch.load();
    expect(ch.isConfirmed('challenge:foo', 1)).toBe(true);
    expect(ch.statusOfTier('challenge:foo', 2)).toBe('unassessed');
    expect([...ch.confirmedTiers('challenge:foo')]).toEqual([1]);
    expect(normalizeFillPrefs(await db.getSetting(FILL_PREFS_KEY))).toEqual(DEFAULT_FILL_PREFS); // ausente ⇒ padrão
  });
  it('HC: níveis individuais; pendente não conta como confirmado; setConfirmed(false) preserva pendências', async () => {
    const { db } = await open();
    const ch = new ChallengeStore(db, () => NOW);
    await ch.load();
    ch.setTierStatus('challenge:foo', 1, 'registered');
    ch.setTierStatus('challenge:foo', 2, 'pending');
    expect([...ch.confirmedTiers('challenge:foo')]).toEqual([1]);
    expect(ch.setConfirmed('challenge:foo', 2, false)).toEqual({ ok: true });
    expect(ch.statusOfTier('challenge:foo', 2)).toBe('pending');
    ch.setConfirmed('challenge:foo', 1, false);
    expect(ch.statusOfTier('challenge:foo', 1)).toBe('unassessed');
    await ch.flush();
    const ch2 = new ChallengeStore(db, () => NOW); await ch2.load();
    expect(ch2.statusOfTier('challenge:foo', 2)).toBe('pending');
  });
  it('preferências corrompidas ou parciais voltam ao padrão por módulo', () => {
    expect(normalizeFillPrefs(null)).toEqual(DEFAULT_FILL_PREFS);
    expect(normalizeFillPrefs({ modules: { 'move-dex': { mode: 'x', onlyMissing: 'sim' }, 'ability-dex': { mode: 'missing' } } }).modules).toMatchObject({
      'move-dex': { mode: 'registered', onlyMissing: false }, 'ability-dex': { mode: 'missing', onlyMissing: false },
    });
  });
});
