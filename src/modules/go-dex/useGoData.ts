import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/context';
import { cdnUrl } from '../../domain/mirror';
import {
  EMPTY_CACHE, EMPTY_STATE, GO_STATE_KEY, distillPvpoke, distillReleased, isDue, mergeSeen, normalizeCache, normalizeState, sightingsFrom,
  type GoCache, type GoState,
} from '../../domain/go-dex';

export const GO_SOURCES = {
  pokedex: 'https://pokemon-go-api.github.io/pokemon-go-api/api/pokedex.json',
  released: 'https://pogoapi.net/api/v1/released_pokemon.json',
  pvpoke: 'https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster/pokemon.json',
  raids: 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/raids.min.json',
  eggs: 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/eggs.min.json',
  events: 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/events.min.json',
} as const;
/** Cache de catálogo é do dispositivo (fora dos backups); progresso e "visto por último" ficam em `settings` (backups). */
const CACHE_KEY = 'pbl-go-cache';
const readCache = (): GoCache => { try { return normalizeCache(JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')); } catch { return EMPTY_CACHE; } };
const writeCache = (c: GoCache) => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch { /* cache é opcional */ } };

interface Snap { label: string; sent: number[]; overrides: GoState['overrides'] }
const getJson = async (url: string, signal: AbortSignal): Promise<unknown> => {
  try {
    const r = await fetch(url, { signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json() as unknown;
  } catch (e) {
    const mirror = cdnUrl(url);
    if (mirror === url || signal.aborted) throw e;
    return getJson(mirror, signal); // a origem é mais recente; a CDN cobre o limite de acessos do GitHub
  }
};
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function fetchPokedex(signal: AbortSignal) {
  return new Promise<{ species: GoCache['species']; edges: NonNullable<GoCache['edges']> }>((resolve, reject) => {
    const w = new Worker(new URL('./pokedex.worker.ts', import.meta.url), { type: 'module' });
    const stop = () => { w.terminate(); reject(new DOMException('cancelado', 'AbortError')); };
    signal.addEventListener('abort', stop, { once: true });
    w.onmessage = (ev: MessageEvent<{ ok: boolean; species?: GoCache['species']; edges?: GoCache['edges']; error?: string }>) => {
      signal.removeEventListener('abort', stop); w.terminate();
      if (ev.data.ok && ev.data.species) resolve({ species: ev.data.species, edges: ev.data.edges ?? [] }); else reject(new Error(ev.data.error ?? 'falha desconhecida'));
    };
    w.onerror = () => { signal.removeEventListener('abort', stop); w.terminate(); reject(new Error('falha ao processar o Game Master')); };
    w.postMessage({ url: GO_SOURCES.pokedex });
  });
}

/**
 * Estado da Pokémon GO Living Dex: progresso (`settings['go-dex']`) + cache das fontes. Atualiza sozinho ao abrir a página
 * (uma vez por dia, a partir das 10h01 locais; também ao voltar para a aba após esse horário), sem polling; falhas mantêm o último cache e são informadas.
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
  const [hist, setHist] = useState<{ undo: Snap[]; redo: Snap[] }>({ undo: [], redo: [] });
  const histRef = useRef(hist); histRef.current = hist;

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

  const commit = useCallback((next: GoState) => {
    stateRef.current = next; setState(next);
    db?.setSetting(GO_STATE_KEY, next).then(() => setSaveError(null), (e: Error) => setSaveError(e.message));
  }, [db]);
  /** Ação reversível (progresso e correções de lançamento); não registra o histórico de aparições. */
  const act = useCallback((label: string, next: GoState) => {
    const cur = stateRef.current;
    if (next === cur) return;
    const h = histRef.current;
    setHist({ undo: [...h.undo, { label, sent: cur.sent, overrides: cur.overrides }].slice(-100), redo: [] });
    commit(next);
  }, [commit]);
  const travel = useCallback((dir: 'undo' | 'redo'): string | null => {
    const h = histRef.current;
    const from = dir === 'undo' ? h.undo : h.redo;
    const snap = from.at(-1);
    if (!snap) return null;
    const cur = stateRef.current;
    const back: Snap = { label: snap.label, sent: cur.sent, overrides: cur.overrides };
    setHist(dir === 'undo' ? { undo: h.undo.slice(0, -1), redo: [...h.redo, back] } : { undo: [...h.undo, back], redo: h.redo.slice(0, -1) });
    commit({ ...cur, sent: snap.sent, overrides: snap.overrides });
    return snap.label;
  }, [commit]);

  const refresh = useCallback(async (force: boolean) => {
    abort.current?.abort();
    const ctl = new AbortController(); abort.current = ctl;
    const cur = readCache();
    const needCatalog = force || cur.species.length === 0 || !cur.species.some((x) => x.m) || cur.edges === null || isDue(cur.catalogAt); // cache sem marca de Mítico = formato antigo: baixa de novo
    const needThird = needCatalog || cur.released3 === null; // pvpoke novo no cache ou indisponível: tenta só ele (arquivo pequeno)
    const needSight = force || isDue(cur.sightingsAt) || cur.edges === null || (cur.active.length > 0 && cur.sources.length === 0); // cache sem detalhes de origem: relê
    if (!needCatalog && !needSight && !needThird) return;
    if (!navigator.onLine) { setProblems(['sem conexão']); return; }
    setBusy(true);
    const errs: string[] = [];
    const next: GoCache = { ...cur };
    const now = new Date().toISOString();
    const s = ctl.signal;
    const tasks: Promise<void>[] = [];
    if (needThird) {
      tasks.push(getJson(GO_SOURCES.pvpoke, s).then((j) => { next.released3 = distillPvpoke(j); }, (e: Error) => { if (e.name !== 'AbortError') errs.push('lista de lançamentos'); }));
    }
    if (needCatalog) {
      tasks.push(fetchPokedex(s).then((r) => { next.species = r.species; next.edges = r.edges; next.catalogAt = now; }, (e: Error) => { if (e.name !== 'AbortError') errs.push('lista de espécies'); }));
      tasks.push(getJson(GO_SOURCES.released, s).then((j) => { next.released2 = distillReleased(j); }, (e: Error) => { if (e.name !== 'AbortError') errs.push('lista de lançamentos'); }));
    }
    if (needSight) {
      tasks.push(Promise.all([getJson(GO_SOURCES.raids, s), getJson(GO_SOURCES.eggs, s), getJson(GO_SOURCES.events, s)]).then(([raids, eggs, events]) => {
        const r = sightingsFrom(raids, eggs, events, localToday());
        next.active = r.active; next.upcoming = r.upcoming; next.sources = r.sources; next.sightingsAt = now;
        update((st) => ({ ...st, seen: mergeSeen(st.seen, r.seen) }));
      }, (e: Error) => { if (e.name !== 'AbortError') errs.push('reides, ovos e eventos'); }));
    }
    await Promise.all(tasks);
    if (s.aborted) return;
    writeCache(next); setCache(next); setProblems([...new Set(errs)]); setBusy(false);
  }, [update]);

  useEffect(() => {
    if (!ready) return;
    void refresh(false);
    // Sem polling: reavalia só ao abrir e ao voltar para a aba (a atualização é diária, após 10h01).
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh(false); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { document.removeEventListener('visibilitychange', onVisible); abort.current?.abort(); };
  }, [ready, refresh]);

  return { state, update, act, undo: () => travel('undo'), redo: () => travel('redo'), canUndo: hist.undo.length > 0, canRedo: hist.redo.length > 0, nextUndo: hist.undo.at(-1)?.label, nextRedo: hist.redo.at(-1)?.label, ready, cache, busy, problems, saveError, refresh };
}
