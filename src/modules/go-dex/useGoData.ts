import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/context';
import {
  EMPTY_CACHE, EMPTY_STATE, GO_STATE_KEY, STALE_CATALOG_MS, STALE_SIGHTINGS_MS, distillReleased, isStale, mergeSeen, normalizeCache, normalizeState, sightingsFrom,
  type GoCache, type GoState,
} from '../../domain/go-dex';

export const GO_SOURCES = {
  pokedex: 'https://pokemon-go-api.github.io/pokemon-go-api/api/pokedex.json',
  released: 'https://pogoapi.net/api/v1/released_pokemon.json',
  raids: 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/raids.min.json',
  eggs: 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/eggs.min.json',
  events: 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/events.min.json',
} as const;
/** Cache de catálogo é do dispositivo (fora dos backups); progresso e "visto por último" ficam em `settings` (backups). */
const CACHE_KEY = 'pbl-go-cache';
const readCache = (): GoCache => { try { return normalizeCache(JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')); } catch { return EMPTY_CACHE; } };
const writeCache = (c: GoCache) => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch { /* cache é opcional */ } };

const getJson = async (url: string, signal: AbortSignal) => {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json() as Promise<unknown>;
};
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function fetchPokedex(signal: AbortSignal) {
  return new Promise<GoCache['species']>((resolve, reject) => {
    const w = new Worker(new URL('./pokedex.worker.ts', import.meta.url), { type: 'module' });
    const stop = () => { w.terminate(); reject(new DOMException('cancelado', 'AbortError')); };
    signal.addEventListener('abort', stop, { once: true });
    w.onmessage = (ev: MessageEvent<{ ok: boolean; species?: GoCache['species']; error?: string }>) => {
      signal.removeEventListener('abort', stop); w.terminate();
      if (ev.data.ok && ev.data.species) resolve(ev.data.species); else reject(new Error(ev.data.error ?? 'falha desconhecida'));
    };
    w.onerror = () => { signal.removeEventListener('abort', stop); w.terminate(); reject(new Error('falha ao processar o Game Master')); };
    w.postMessage({ url: GO_SOURCES.pokedex });
  });
}

/**
 * Estado da Pokémon GO Living Dex: progresso (`settings['go-dex']`) + cache das fontes. Atualiza sozinho ao abrir a página
 * (Game Master 1×/24 h, aparições 1×/h), sem polling; falhas mantêm o último cache e são informadas.
 */
export function useGoData() {
  const { db } = useApp();
  const [state, setState] = useState<GoState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);
  const [cache, setCache] = useState<GoCache>(readCache);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const stateRef = useRef(state); stateRef.current = state;
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    let alive = true;
    (db ? db.getSetting<unknown>(GO_STATE_KEY).catch(() => undefined) : Promise.resolve(undefined)).then((v) => { if (alive) { setState(normalizeState(v)); setReady(true); } });
    return () => { alive = false; };
  }, [db]);

  const update = useCallback((fn: (s: GoState) => GoState) => {
    const next = fn(stateRef.current);
    stateRef.current = next; setState(next);
    db?.setSetting(GO_STATE_KEY, next).then(() => setSaveError(null), (e: Error) => setSaveError(e.message));
  }, [db]);

  const refresh = useCallback(async (force: boolean) => {
    abort.current?.abort();
    const ctl = new AbortController(); abort.current = ctl;
    const cur = readCache();
    const needCatalog = force || isStale(cur.catalogAt, STALE_CATALOG_MS) || cur.species.length === 0;
    const needSight = force || isStale(cur.sightingsAt, STALE_SIGHTINGS_MS);
    if (!needCatalog && !needSight) return;
    if (!navigator.onLine) { setProblems(['Sem conexão: usando os dados em cache.']); return; }
    setBusy(true);
    const errs: string[] = [];
    const next: GoCache = { ...cur };
    const now = new Date().toISOString();
    const s = ctl.signal;
    const tasks: Promise<void>[] = [];
    if (needCatalog) {
      tasks.push(fetchPokedex(s).then((sp) => { next.species = sp; next.catalogAt = now; }, (e: Error) => { if (e.name !== 'AbortError') errs.push(`Game Master (pokemon-go-api): ${e.message}`); }));
      tasks.push(getJson(GO_SOURCES.released, s).then((j) => { next.released2 = distillReleased(j); }, (e: Error) => { if (e.name !== 'AbortError') errs.push(`pogoapi.net: ${e.message}`); }));
    }
    if (needSight) {
      tasks.push(Promise.all([getJson(GO_SOURCES.raids, s), getJson(GO_SOURCES.eggs, s), getJson(GO_SOURCES.events, s)]).then(([raids, eggs, events]) => {
        const r = sightingsFrom(raids, eggs, events, localToday());
        next.active = r.active; next.upcoming = r.upcoming; next.sightingsAt = now;
        update((st) => ({ ...st, seen: mergeSeen(st.seen, r.seen) }));
      }, (e: Error) => { if (e.name !== 'AbortError') errs.push(`Reides, ovos e eventos (ScrapedDuck): ${e.message}`); }));
    }
    await Promise.all(tasks);
    if (s.aborted) return;
    writeCache(next); setCache(next); setProblems(errs); setBusy(false);
  }, [update]);

  useEffect(() => {
    if (!ready) return;
    void refresh(false);
    return () => abort.current?.abort();
  }, [ready, refresh]);

  return { state, update, ready, cache, busy, problems, saveError, refresh };
}
