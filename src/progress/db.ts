import type { Progress } from './schema';

/**
 * Persistência local do progresso pessoal (classe A em DATA_SCHEMA §7): IndexedDB `pbl-progress`.
 * Nunca é tocada por atualização de catálogo, cache ou Service Worker; só por ação explícita do usuário.
 */
export const DB_NAME = 'pbl-progress';
export const DB_VERSION = 1;
/** v3 (Tarefa 009): Move Dex e estado `pending` explícito por item (goals de `move-dex`/`home-challenges`), preferências de preenchimento em `settings`; só muda a versão. */
/** v2 (Tarefa 006): objetivos por forma/sexo (`form:`) além dos de espécie. Sem alteração dos registros da v1. */
export const SCHEMA_VERSION = 3;

const KEYS = {
  settings: 'key',
  meta: 'key',
  ownedGames: 'gameId',
  goals: 'id',
  specimens: 'id',
  goalLinks: ['specimenId', 'goalId'],
  registrations: 'id',
  personalActions: 'id',
} as const;
export type StoreName = keyof typeof KEYS;
export const PROGRESS_STORES = ['ownedGames', 'goals', 'specimens', 'goalLinks', 'registrations', 'personalActions'] as const;

const req = <T>(r: IDBRequest<T>) => new Promise<T>((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
const done = (tx: IDBTransaction) => new Promise<void>((ok, fail) => {
  tx.oncomplete = () => ok();
  tx.onerror = () => fail(tx.error);
  tx.onabort = () => fail(tx.error ?? new Error('transação abortada'));
});

export interface ProgressDb {
  getAll<T>(store: StoreName): Promise<T[]>;
  put(store: StoreName, value: unknown): Promise<void>;
  remove(store: StoreName, key: IDBValidKey): Promise<void>;
  getSetting<T>(key: string): Promise<T | undefined>;
  setSetting(key: string, value: unknown): Promise<void>;
  /** Configurações cujo nome começa com `prefix` (um registro por item: mescla melhor na sincronização). */
  listSettings<T>(prefix: string): Promise<T[]>;
  removeSetting(key: string): Promise<void>;
  /** Todo o progresso (classe A) + configurações, lidos de forma consistente. */
  snapshot(catalogVersion: string): Promise<{ progress: Progress; settings: Record<string, unknown> }>;
  /** Substitui TODO o progresso numa única transação (tudo ou nada). */
  replaceAll(progress: Progress, settings: Record<string, unknown>, expected?: {progress:Progress;settings:Record<string,unknown>}): Promise<void>;
  /** Apaga somente o progresso (ação explícita do usuário). */
  close(): void;
}

/**
 * Migração v1 → v2, aditiva e idempotente: só avança `meta.schemaVersion`. Objetivos, exemplares e registros não são lidos
 * nem reescritos (os de espécie continuam válidos); os de forma/sexo são criados sob demanda pelo usuário.
 */
async function migrateMeta(db: IDBDatabase): Promise<void> {
  const cur = await req<{ key: string; value: number } | undefined>(db.transaction('meta').objectStore('meta').get('schemaVersion'));
  if (cur && cur.value >= SCHEMA_VERSION) return;
  const tx = db.transaction('meta', 'readwrite');
  tx.objectStore('meta').put({ key: 'schemaVersion', value: SCHEMA_VERSION });
  await done(tx);
}

export async function openProgressDb(factory: IDBFactory = indexedDB): Promise<ProgressDb> {
  const open = factory.open(DB_NAME, DB_VERSION);
  open.onupgradeneeded = () => {
    const db = open.result; // migrações aditivas e idempotentes
    for (const [name, keyPath] of Object.entries(KEYS)) {
      if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: keyPath as string | string[] });
    }
  };
  const db = await new Promise<IDBDatabase>((ok, fail) => {
    open.onsuccess = () => ok(open.result);
    open.onerror = () => fail(open.error);
    open.onblocked = () => fail(new Error('Banco bloqueado por outra aba; feche as outras abas do aplicativo.'));
  });
  db.onversionchange = () => db.close(); // outra aba atualizando o esquema
  await migrateMeta(db);

  const getAll = async <T>(store: StoreName) => req<T[]>(db.transaction(store).objectStore(store).getAll());
  const changed = ()=>{ if (typeof window !== 'undefined') window.dispatchEvent(new Event('pbl-progress-written')); };
  const put = async (store: StoreName, value: unknown) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(value);
    await done(tx);
    if(store!=="meta") changed();
  };
  const stores = [...PROGRESS_STORES, 'settings', 'meta'] as StoreName[];

  return {
    getAll,
    put,
    async remove(store, key) {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      await done(tx);
      changed();
    },
    async getSetting<T>(key: string) {
      const r = await req<{ key: string; value: T } | undefined>(db.transaction('settings').objectStore('settings').get(key));
      return r?.value;
    },
    setSetting: (key, value) => put('settings', { key, value }),
    async listSettings<T>(prefix: string) {
      const rows = await req<{ key: string; value: T }[]>(db.transaction('settings').objectStore('settings').getAll());
      return rows.filter((r) => r.key.startsWith(prefix)).map((r) => r.value);
    },
    async removeSetting(key) {
      const tx = db.transaction('settings', 'readwrite');
      tx.objectStore('settings').delete(key);
      await done(tx);
      changed();
    },
    async snapshot(catalogVersion) {
      const tx = db.transaction(stores);
      const all = Object.fromEntries(await Promise.all(stores.map(async (s) => [s, await req<unknown[]>(tx.objectStore(s).getAll())])));
      const meta = new Map((all.meta as { key: string; value: unknown }[]).map((m) => [m.key, m.value]));
      const progress = {
        meta: { schemaVersion: (meta.get('schemaVersion') as number) ?? SCHEMA_VERSION, catalogVersion: (meta.get('catalogVersion') as string) ?? catalogVersion },
        ownedGames: all.ownedGames, goals: all.goals, specimens: all.specimens, goalLinks: all.goalLinks,
        registrations: all.registrations, personalActions: all.personalActions,
      } as Progress;
      const settings = Object.fromEntries((all.settings as { key: string; value: unknown }[]).map((s) => [s.key, s.value]));
      return { progress, settings };
    },
    async replaceAll(progress, settings, expected) {
      const tx = db.transaction(stores, 'readwrite');
      if (expected) {
        // Compare inside the write transaction so edits made during remote I/O survive.
        const data = await Promise.all([...PROGRESS_STORES,'settings' as const].map(async name=>{
          const current=await req<unknown[]>(tx.objectStore(name).getAll());
          const before=name==='settings'?Object.entries(expected.settings).map(([key,value])=>({key,value})):expected.progress[name];
          return JSON.stringify(current)===JSON.stringify(before);
        }));
        if(data.includes(false)) {
          tx.abort();
          throw new Error('O progresso mudou durante a sincronização. Tente novamente.');
        }
      }
      const finish=done(tx);
      try {
      for (const s of stores) if(s!=='meta') tx.objectStore(s).clear();
      for (const s of PROGRESS_STORES) for (const v of progress[s]) tx.objectStore(s).put(v);
      tx.objectStore('meta').put({ key: 'schemaVersion', value: progress.meta.schemaVersion });
      tx.objectStore('meta').put({ key: 'catalogVersion', value: progress.meta.catalogVersion });
      for (const [key, value] of Object.entries(settings)) tx.objectStore('settings').put({ key, value });
      } catch (error) {
        tx.abort(); await finish.catch(()=>undefined); throw error;
      }
      await finish;
      if(!expected) changed();
    },
    close: () => db.close(),
  };
}
