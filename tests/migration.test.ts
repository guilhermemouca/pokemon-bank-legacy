import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { DB_NAME, SCHEMA_VERSION, openProgressDb } from '../src/progress/db';
import { ProgressStore, goalIdOf, keyOfSubject, subjectOf } from '../src/progress/store';
import { makeBackup, parseBackup } from '../src/progress/backup';
import { buildLayout, type FormsIndex } from '../src/domain/boxes';
import { validate } from '../src/schema/core';
import { goalSchema, type Goal } from '../src/progress/schema';

const NOW = '2026-12-16T12:00:00Z';
const read = (p: string) => JSON.parse(readFileSync(new URL(`../public/data/v1/${p}`, import.meta.url), 'utf8'));
const idents: string[] = read('index.json').rows.map((r: unknown[]) => r[1]);

/** Banco exatamente como a v1 (Tarefa 005) o gravou: 1.025 objetivos de espécie e meta.schemaVersion = 1. */
async function seedV1(factory: IDBFactory) {
  const open = factory.open(DB_NAME, 1);
  open.onupgradeneeded = () => {
    const db = open.result;
    for (const [n, k] of Object.entries({ settings: 'key', meta: 'key', ownedGames: 'gameId', goals: 'id', specimens: 'id', registrations: 'id', personalActions: 'id' })) db.createObjectStore(n, { keyPath: k });
    db.createObjectStore('goalLinks', { keyPath: ['specimenId', 'goalId'] });
  };
  const db = await new Promise<IDBDatabase>((ok, fail) => { open.onsuccess = () => ok(open.result); open.onerror = () => fail(open.error); });
  const goals: Goal[] = idents.map((i, n) => ({
    id: `goal:old-${i}`, module: 'origin-living-dex', kind: 'specimen', subjectId: `species:${i}`, state: n % 3 === 0 ? 'obtained' : 'pending',
    ...(n % 3 === 0 ? { obtainedOriginId: 'game:red-vc' } : {}), ...(n % 5 === 0 ? { desiredOriginId: 'version:ultra-sun' } : {}), updatedAt: NOW,
  }));
  const tx = db.transaction(['goals', 'meta', 'settings'], 'readwrite');
  goals.forEach((g) => tx.objectStore('goals').put(g));
  tx.objectStore('meta').put({ key: 'schemaVersion', value: 1 });
  tx.objectStore('settings').put({ key: 'prefs', value: { theme: 'dark', view: 'grid' } });
  await new Promise<void>((ok, fail) => { tx.oncomplete = () => ok(); tx.onerror = () => fail(tx.error); });
  db.close();
  return goals;
}

describe('Migração v1 → v2 (objetivos por forma e sexo)', () => {
  it('preserva todos os 1.025 objetivos de espécie byte a byte e só avança a versão do esquema', async () => {
    const factory = new IDBFactory();
    const before = await seedV1(factory);
    expect(before).toHaveLength(1025);
    const db = await openProgressDb(factory);
    const after = await db.getAll<Goal>('goals');
    expect(after).toHaveLength(1025);
    expect(new Map(after.map((g) => [g.id, JSON.stringify(g)]))).toEqual(new Map(before.map((g) => [g.id, JSON.stringify(g)])));
    expect((await db.snapshot('x')).progress.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(await db.getSetting('prefs')).toEqual({ theme: 'dark', view: 'grid' });
    const store = new ProgressStore(db, () => NOW);
    await store.load();
    expect(store.stateOf('bulbasaur')).toBe('obtained');
    expect([...store.entries()]).toHaveLength(1025);
  });
  it('é idempotente e abrir de novo não reescreve objetivos', async () => {
    const factory = new IDBFactory();
    const before = await seedV1(factory);
    (await openProgressDb(factory)).close();
    const db = await openProgressDb(factory);
    expect((await db.getAll<Goal>('goals')).sort((a, b) => a.id.localeCompare(b.id))).toEqual([...before].sort((a, b) => a.id.localeCompare(b.id)));
  });
  it('backup da v1 continua restaurável e sai com a versão atual', () => {
    const goals = [{ id: 'goal:old-abra', module: 'origin-living-dex', kind: 'specimen', subjectId: 'species:abra', state: 'obtained', updatedAt: NOW }];
    const text = JSON.stringify({ app: 'pokemon-bank-legacy', schemaVersion: 1, catalogVersion: 'x', exportedAt: NOW, data: { meta: { schemaVersion: 1, catalogVersion: 'x' }, ownedGames: [], goals, specimens: [], goalLinks: [], registrations: [], personalActions: [] }, settings: {} });
    const r = parseBackup(text);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.backup.data.goals).toEqual(goals); expect(r.backup.data.meta.schemaVersion).toBe(SCHEMA_VERSION); }
    void makeBackup;
  });
});

describe('Objetivos por espécie, forma e sexo', () => {
  const mk = async () => { const db = await openProgressDb(new IDBFactory()); const store = new ProgressStore(db, () => NOW); await store.load(); return { db, store }; };

  it('ids estáveis: espécie mantém os da v1; forma e sexo recebem ids válidos e distintos', () => {
    expect([subjectOf('abra'), goalIdOf('abra')]).toEqual(['species:abra', 'goal:old-abra']);
    expect([subjectOf('pikachu/female'), goalIdOf('pikachu/female')]).toEqual(['form:pikachu:female', 'goal:old-pikachu:female']);
    expect(keyOfSubject('form:unown:b')).toBe('unown/b');
    const forms = read('forms.json') as FormsIndex;
    const layout = buildLayout(read('index.json').rows.map((r: [number, string, string]) => ({ id: r[0], identifier: r[1], name: r[2] })), forms);
    const ids = new Set<string>();
    for (const key of layout.entries.keys()) {
      const g: Goal = { id: goalIdOf(key), module: 'origin-living-dex', kind: 'specimen', subjectId: subjectOf(key), state: 'pending', updatedAt: NOW };
      expect(validate(goalSchema, g).ok, key).toBe(true);
      expect(keyOfSubject(g.subjectId)).toBe(key);
      ids.add(g.id);
    }
    expect(ids.size).toBe(layout.entries.size); // sem colisões nem duplicação
  });

  it('progresso por espécie, por forma e por sexo é independente e persiste', async () => {
    const { db, store } = await mk();
    store.setState('pikachu', 'obtained', { defaultObtainedOrigin: 'game:yellow-vc' });
    store.setState('pikachu/female', 'planned');
    store.setState('pikachu/original-cap', 'obtained', { defaultObtainedOrigin: 'version:ultra-sun' });
    await store.flush();
    expect(['pikachu', 'pikachu/female', 'pikachu/hoenn-cap', 'pikachu/original-cap'].map(store.stateOf)).toEqual(['obtained', 'planned', 'pending', 'obtained']);
    expect((await db.getAll<Goal>('goals')).map((g) => g.id).sort()).toEqual(['goal:old-pikachu', 'goal:old-pikachu:female', 'goal:old-pikachu:original-cap']);
    const again = new ProgressStore(db, () => NOW);
    await again.load();
    expect(again.get('pikachu/original-cap')?.obtainedOriginId).toBe('version:ultra-sun');
  });

  it('origem obtida diferente da desejada não conclui o objetivo de origem; trocar a desejada não toca o obtido', async () => {
    const { store } = await mk();
    store.selectOrigin('unown/b', 'game:gold-vc');
    store.setState('unown/b', 'obtained', { defaultObtainedOrigin: 'game:gold-vc' });
    store.setObtainedOrigin('unown/b', 'version:ultra-sun');
    const g = store.get('unown/b')!;
    expect(g.desiredOriginId).not.toBe(g.obtainedOriginId);
    store.selectOrigin('unown/b', 'game:silver-vc');
    expect(store.get('unown/b')).toMatchObject({ obtainedOriginId: 'version:ultra-sun', state: 'obtained', desiredOriginId: 'game:silver-vc' });
  });
});
