import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { openProgressDb, SCHEMA_VERSION } from '../src/progress/db';
import { ProgressStore, goalIdOf } from '../src/progress/store';
import { makeBackup, parseBackup } from '../src/progress/backup';

const NOW = '2026-12-16T12:00:00Z';
const mk = async (factory = new IDBFactory()) => {
  const db = await openProgressDb(factory);
  const store = new ProgressStore(db, () => NOW);
  await store.load();
  return { factory, db, store };
};

describe('Persistência do progresso (IndexedDB pbl-progress)', () => {
  it('grava origem selecionada, estado e origem obtida e os recupera após reabrir o banco', async () => {
    const { factory, db, store } = await mk();
    expect(store.selectOrigin('abra', 'game:red-vc')).toEqual({ ok: true });
    expect(store.setState('abra', 'obtained', { defaultObtainedOrigin: 'game:red-vc' })).toEqual({ ok: true });
    expect(store.setObtainedOrigin('abra', 'version:ultra-sun')).toEqual({ ok: true });
    await store.flush();
    db.close();
    const again = await mk(factory);
    expect(again.store.get('abra')).toMatchObject({ id: goalIdOf('abra'), subjectId: 'species:abra', desiredOriginId: 'game:red-vc', obtainedOriginId: 'version:ultra-sun', state: 'obtained' });
    expect(again.store.stateOf('mew')).toBe('pending'); // ausência = pendente, nada inventado
  });

  it('alterar a origem selecionada não altera estado nem origem obtida (RF-OLD-10)', async () => {
    const { store } = await mk();
    store.setState('abra', 'obtained', { defaultObtainedOrigin: 'game:red-vc' });
    store.selectOrigin('abra', 'game:blue-vc');
    expect(store.get('abra')).toMatchObject({ state: 'obtained', obtainedOriginId: 'game:red-vc', desiredOriginId: 'game:blue-vc' });
  });

  it('transferred exige rota ou jogo; origem "unknown" não é gravada como obtida', async () => {
    const { store } = await mk();
    const r = store.setState('abra', 'transferred');
    expect(r.ok).toBe(false);
    expect(store.get('abra')).toBeUndefined();
    expect(store.setState('abra', 'transferred', { transferRouteRuleIds: ['rule:bank-to-home'], defaultObtainedOrigin: 'unknown' })).toEqual({ ok: true });
    expect(store.get('abra')?.obtainedOriginId).toBeUndefined();
  });

  it('voltar ao estado inicial remove o registro; notifica só quem observa a espécie', async () => {
    const { db, store } = await mk();
    let abra = 0, mew = 0;
    store.subscribeKey('abra', () => abra++);
    store.subscribeKey('mew', () => mew++);
    store.selectOrigin('abra', 'game:red-vc');
    store.selectOrigin('abra', undefined);
    await store.flush();
    expect(store.get('abra')).toBeUndefined();
    expect(await db.getAll('goals')).toEqual([]);
    expect([abra, mew]).toEqual([2, 0]);
  });

  it('rejeita registro inválido sem gravar', async () => {
    const { db, store } = await mk();
    expect(store.selectOrigin('abra', 'invalido').ok).toBe(false);
    await store.flush();
    expect(await db.getAll('goals')).toEqual([]);
  });

  it('falha de gravação fica visível (lastError) e não é silenciosa', async () => {
    const { db, store } = await mk();
    const broken = { ...db, put: () => Promise.reject(new Error('cota excedida')) };
    const s = new ProgressStore(broken as typeof db, () => NOW);
    s.selectOrigin('abra', 'game:red-vc');
    await s.flush();
    expect(s.lastError).toBe('cota excedida');
    void store;
  });
});

describe('Exportação e restauração', () => {
  it('exporta, valida e restaura em banco novo; atualização de catálogo não toca o progresso', async () => {
    const a = await mk();
    a.store.selectOrigin('abra', 'game:red-vc');
    a.store.setState('abra', 'planned');
    await a.store.flush();
    await a.db.setSetting('theme', 'dark');
    const snap = await a.db.snapshot('import-test');
    const file = JSON.stringify(makeBackup(snap.progress, snap.settings, new Date('2026-12-16T00:00:00Z')));

    const parsed = parseBackup(file);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.summary).toMatchObject({ goals: 1, schemaVersion: SCHEMA_VERSION });

    const b = await mk();
    await b.db.replaceAll(parsed.backup.data, parsed.backup.settings);
    await b.store.reload();
    expect(b.store.get('abra')).toMatchObject({ state: 'planned', desiredOriginId: 'game:red-vc' });
    expect(await b.db.getSetting('theme')).toBe('dark');
  });

  it('rejeita arquivos inválidos antes de gravar', () => {
    expect(parseBackup('{').ok).toBe(false);
    expect(parseBackup('{"app":"outro"}').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'pokemon-bank-legacy', schemaVersion: 99, data: {} }))).toMatchObject({ ok: false });
    const r = parseBackup(JSON.stringify({ app: 'pokemon-bank-legacy', schemaVersion: 1, catalogVersion: 'x', exportedAt: 'x', data: { meta: { schemaVersion: 1, catalogVersion: 'x' }, goals: [{ id: 'goal:a' }] } }));
    expect(r.ok).toBe(false);
  });

  it('restauração inválida não altera o banco existente', async () => {
    const a = await mk();
    a.store.selectOrigin('abra', 'game:red-vc');
    await a.store.flush();
    expect(parseBackup('{"app":"pokemon-bank-legacy","schemaVersion":1,"data":{}}').ok).toBe(false);
    expect((await a.db.getAll('goals')).length).toBe(1);
  });
});
