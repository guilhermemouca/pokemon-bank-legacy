import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { decodeCandidates, type Cand } from '../src/data/origins-view';
import { buildGuide, sortGuide } from '../src/domain/guide';
import { evaluateObjective, otOutcomeOf } from '../src/domain/ot';
import { groupOf, NO_EQUIVALENCES } from '../src/domain/origin-equivalence';
import { MARKS } from '../src/domain/origin-marks';
import { DEFAULT_METHOD_PREFS, normalizeMethodPrefs } from '../src/progress/method-prefs';
import { openProgressDb } from '../src/progress/db';
import { goalSchema, type Goal } from '../src/progress/schema';
import { ProgressStore } from '../src/progress/store';
import { normalizeProfiles, profilesFor } from '../src/progress/trainer-profiles';
import { makeBackup, parseBackup } from '../src/progress/backup';
import { validate } from '../src/schema/core';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../public/data/v1/${p}`, import.meta.url), 'utf8'));
const NOW = '2026-12-17T00:00:00Z';
const mk = async () => { const db = await openProgressDb(new IDBFactory()); const store = new ProgressStore(db, () => NOW); await store.load(); return { db, store }; };

describe('Origem preferencial histórica (D-025)', () => {
  const pref = read('preferred.json') as Record<string, string>;
  it('Emolga: Unova Gen V (sem Origin Mark), não Alola', () => {
    expect(groupOf(pref.emolga!).id).toBe('group:unova-gen5');
    expect(groupOf(pref.emolga!).mark).toBe('none');
    expect(MARKS.none.evidence).toBe('rule');
  });
  it('regra geral: a preferencial é a região/geração de introdução, não a de melhor cobertura de rotas', () => {
    expect(groupOf(pref.absol!).id).toBe('group:hoenn-gen3');
    expect(groupOf(pref.zorua!).id).toBe('group:unova-gen5');
    expect(groupOf(pref.caterpie!).id).toBe('group:kanto-vc');
    // nenhuma espécie de Gen V/VI cuja primeira origem seja um jogo de geração posterior à sua introdução, exceto sem outra opção
    const genOf = (o: string) => groupOf(o).generation ?? 99;
    expect(genOf(pref.tepig!)).toBe(5);
    expect(genOf(pref.fletchling!)).toBe(6);
  });
});

describe('Origem manual × automática e preservação', () => {
  it('mudar estado não altera a origem desejada manual; a obtida automática é marcada como auto e a declarada como declared', async () => {
    const { store } = await mk();
    store.selectOrigin('emolga', 'group:alola');
    store.setState('emolga', 'obtained', { defaultObtainedOrigin: 'group:unova-gen5' });
    expect(store.get('emolga')).toMatchObject({ desiredOriginId: 'group:alola', obtainedOriginId: 'group:unova-gen5', obtainedOriginSource: 'auto' });
    store.setObtainedOrigin('emolga', 'game:black');
    expect(store.get('emolga')?.obtainedOriginSource).toBe('declared');
    store.selectOrigin('emolga', undefined); // restaurar preferencial
    expect(store.get('emolga')?.desiredOriginId).toBeUndefined();
    expect(store.get('emolga')?.obtainedOriginId).toBe('game:black');
  });
  it('dado legado (sem fonte) continua válido e preservado', () => {
    const legacy = { id: 'goal:old-x', module: 'origin-living-dex', kind: 'specimen', subjectId: 'species:x', state: 'obtained', obtainedOriginId: 'version:ultra-sun', updatedAt: NOW };
    expect(validate(goalSchema, legacy).ok).toBe(true);
  });
});

describe('OT e avaliação por dimensões', () => {
  it('métodos próprios: captura/reprodução; presentes e eventos não presumem OT próprio; troca = terceiros', () => {
    expect(otOutcomeOf('direct').outcome).toBe('own');
    expect(otOutcomeOf('breeding').outcome).toBe('conditional'); // T016: OT do ovo depende do cenário (não é o de quem recebeu por padrão)
    expect(otOutcomeOf('gift').outcome).toBe('conditional');
    expect(otOutcomeOf('distribution').outcome).toBe('fixed-possible');
    expect(otOutcomeOf('trade').outcome).toBe('third');
  });
  it('guia prioriza OT próprio quando solicitado; eventos permanecem listados', () => {
    const cands = decodeCandidates(read('origins/s00.json').species.caterpie as never) as Cand[];
    const g = buildGuide(cands, { desired: 'group:kanto-vc', prefs: { ...DEFAULT_METHOD_PREFS, showHistorical: true } });
    const sorted = sortGuide(g.entries, 'direct', { preferOwnOt: true });
    const ranks = sorted.map((e) => e.ot);
    expect(ranks[0]).toBe('own');
    expect([...ranks].sort((a, b) => ['own', 'conditional', 'fixed-possible', 'third'].indexOf(a) - ['own', 'conditional', 'fixed-possible', 'third'].indexOf(b))).toEqual(ranks);
  });
  it('dimensões independentes; exceção aceita não altera o OT registrado', () => {
    const base = { state: 'transferred' as const, desired: 'group:kanto-vc', obtained: 'game:red-vc' };
    expect(evaluateObjective({ ...base, otKind: 'own' }, NO_EQUIVALENCES).complete).toBe(true);
    expect(evaluateObjective({ ...base }, NO_EQUIVALENCES)).toMatchObject({ ot: 'unknown', complete: false });
    const ex = evaluateObjective({ ...base, otKind: 'event-fixed', otAccepted: true }, NO_EQUIVALENCES);
    expect(ex).toMatchObject({ ot: 'not-own', exceptionAccepted: true, complete: true });
    expect(evaluateObjective({ ...base, state: 'obtained', otKind: 'own' }, NO_EQUIVALENCES)).toMatchObject({ transfer: 'pending', complete: false });
    expect(evaluateObjective({ ...base, obtained: 'game:gold-vc', otKind: 'own' }, NO_EQUIVALENCES).origin).toBe('different');
  });
});

describe('Registro de Mew de Paldea (caso de teste; nada preenchido automaticamente)', () => {
  it('declara origem encerrada, marca, OT e data sem rota atual; não aparece como obtenção executável', async () => {
    const { store, db } = await mk();
    expect(store.get('mew')).toBeUndefined(); // nenhum progresso pré-preenchido
    store.setState('mew', 'obtained', {});
    const r = store.setSpecimen('mew', { obtainedOriginId: 'group:paldea', obtainedMarkId: 'paldea', obtainedDate: '2023-08-08', obtainedNote: 'Mystery Gift GETY0URMEW (08/08–18/09/2023); Fateful Encounter', otKind: 'own' });
    expect(r.ok).toBe(true);
    const g = store.get('mew') as Goal;
    expect(g).toMatchObject({ obtainedOriginId: 'group:paldea', obtainedOriginSource: 'declared', obtainedDate: '2023-08-08', otKind: 'own', state: 'obtained' });
    expect(validate(goalSchema, g).ok).toBe(true);
    expect(evaluateObjective({ state: g.state, desired: 'group:paldea', obtained: g.obtainedOriginId, otKind: g.otKind }, NO_EQUIVALENCES).origin).toBe('satisfied');
    expect(MARKS.paldea.short).toBe('PAL');
    // método de distribuição encerrado não é recomendável como executável
    const dist = otOutcomeOf('distribution');
    expect(dist.outcome).toBe('fixed-possible');
    await store.flush();
    const again = new ProgressStore(db, () => NOW); await again.load();
    expect(again.get('mew')?.obtainedNote).toContain('GETY0URMEW');
  });
  it('limpar campos remove-os sem apagar o resto; objetivo sem nada volta a vazio', async () => {
    const { store } = await mk();
    store.setSpecimen('mew', { obtainedDate: '2023-08-08', otAccepted: true });
    store.setSpecimen('mew', { obtainedDate: '', otAccepted: false });
    expect(store.get('mew')).toBeUndefined();
  });
});

describe('Perfis de treinador e backup', () => {
  it('normaliza, deduplica ids e filtra por jogo; vazio cobre qualquer jogo', () => {
    const p = normalizeProfiles({ profiles: [{ id: 'a', name: ' Ash ', games: ['group:kanto-vc'], trainerId: '123' }, { id: 'a', name: 'dup' }, { id: 'b', name: 'Todos', games: [] }, { nome: 'inválido' }] });
    expect(p.profiles.map((x) => x.id)).toEqual(['a', 'b']);
    expect(profilesFor(p.profiles, ['group:kanto-vc']).map((x) => x.id)).toEqual(['a', 'b']);
    expect(profilesFor(p.profiles, ['group:galar']).map((x) => x.id)).toEqual(['b']);
    expect(normalizeProfiles(null).profiles).toEqual([]);
    expect(normalizeMethodPrefs({}).preferOwnOt).toBe(true);
  });
  it('perfis e declarações entram no backup e voltam na restauração', async () => {
    const { store, db } = await mk();
    store.setSpecimen('emolga', { otKind: 'own', otName: 'Ash' });
    await store.flush();
    await db.setSetting('trainer-profiles', { version: 1, profiles: [{ id: 'a', name: 'Ash', games: [] }] });
    const snap = await db.snapshot('x');
    const text = JSON.stringify(makeBackup(snap.progress, snap.settings));
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(normalizeProfiles(parsed.backup.settings['trainer-profiles']).profiles[0]?.name).toBe('Ash');
    expect(parsed.backup.data.goals[0]).toMatchObject({ otKind: 'own', otName: 'Ash' });
  });
});
