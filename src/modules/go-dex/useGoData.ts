import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../app/context';
import { cdnUrl } from '../../domain/mirror';
import {
  EMPTY_CACHE, EMPTY_STATE, GO_STATE_KEY, distillPvpoke, distillReleased, goAt, isDue, mergeSeen, nextBoundary, normalizeCache, normalizeState, seenIn, sightingsFrom,
  type GoCache, type GoState,
} from '../../domain/go-dex';

export const GO_SOURCES = {
  pokedex: 'https://pokemon-go-api.github.io/pokemon-go-api/api/pokedex.json',
  released: 'https://pogoapi.net/api/v1/released_pokemon.json',
  pvpoke: 'https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster/pokemon.json',
  raids: 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/raids.min.json',
  eggs: 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/eggs.min.json',
  research: 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/research.min.json',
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
 * `data` é o cache no instante `at`, que avança quando uma aparição começa ou termina.
 */
export function useGoData() {
  const { db } = useApp();
  const [state, setState] = useState<GoState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [cache, setCache] = useState<GoCache>(readCache);
  const cacheRef = useRef(cache);
  const [at, setAt] = useState(() => new Date());
  const data = useMemo(() => goAt(cache, at), [cache, at]);
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const stateRef = useRef(state); stateRef.current = state;
  const abort = useRef<AbortController | null>(null);
  const running = useRef<{ force: boolean } | null>(null);
  const edits = useRef(0);
  const [hist, setHist] = useState<{ undo: Snap[]; redo: Snap[] }>({ undo: [], redo: [] });
  const histRef = useRef(hist); histRef.current = hist;

  useEffect(() => {
    let alive = true;
    // Se a leitura falhar, a tela não abre: seguir com o estado vazio gravaria por cima do progresso salvo.
    (db ? db.getSetting<unknown>(GO_STATE_KEY) : Promise.resolve(undefined)).then(
      (v) => { if (alive) { const s = normalizeState(v); stateRef.current = s; setState(s); setLoadError(null); setReady(true); } },
      (e: Error) => { if (alive) setLoadError(e.message); });
    return () => { alive = false; };
  }, [db, attempt]);

  /** Outra aba pode ter gravado: relê antes de escrever por cima. Uma edição feita durante a leitura prevalece. */
  const reload = useCallback(async () => {
    if (!db) return;
    const before = edits.current;
    const saved = await db.getSetting<unknown>(GO_STATE_KEY);
    if (saved === undefined || edits.current !== before) return;
    const next = normalizeState(saved);
    if (JSON.stringify(next) === JSON.stringify(stateRef.current)) return;
    stateRef.current = next; setState(next); setHist({ undo: [], redo: [] });
  }, [db]);

  const commit = useCallback((next: GoState) => {
    if (next === stateRef.current) return;
    edits.current++;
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
    // Uma atualização por vez: voltar à aba não pode cancelar a que já está em curso; «Atualizar dados» substitui a automática.
    if (running.current && (running.current.force || !force)) return;
    const cur = cacheRef.current;
    const needCatalog = force || cur.species.length === 0 || cur.edges === null || isDue(cur.catalogAt);
    const needThird = needCatalog || cur.released3 === null; // pvpoke novo no cache ou indisponível: tenta só ele (arquivo pequeno)
    const needSight = force || isDue(cur.sightingsAt);
    if (!needCatalog && !needSight && !needThird) return;
    if (!navigator.onLine) { setProblems(['sem conexão']); setBusy(false); return; }
    abort.current?.abort();
    const ctl = new AbortController(); abort.current = ctl;
    const run = { force }; running.current = run;
    setBusy(true);
    const errs: string[] = [];
    const next: GoCache = { ...cur };
    const now = new Date();
    const s = ctl.signal;
    const failed = (what: string) => (e: Error) => { if (e.name !== 'AbortError') errs.push(what); };
    const tasks: Promise<void>[] = [];
    if (needThird) tasks.push(getJson(GO_SOURCES.pvpoke, s).then((j) => { next.released3 = distillPvpoke(j); }).catch(failed('lista de lançamentos')));
    if (needCatalog) {
      tasks.push(fetchPokedex(s).then((r) => { next.species = r.species; next.edges = r.edges; next.catalogAt = now.toISOString(); }).catch(failed('lista de espécies')));
      tasks.push(getJson(GO_SOURCES.released, s).then((j) => { next.released2 = distillReleased(j); }).catch(failed('lista de lançamentos')));
    }
    let seen = seenIn(cur.spots.filter((x) => x.start), now); // eventos que começaram (e talvez terminaram) desde a última leitura
    if (needSight) {
      // Sem a lista de pesquisas, o resto é atualizado e ficam as pesquisas da leitura anterior.
      const research = getJson(GO_SOURCES.research, s).catch((e: Error) => { failed('pesquisas de campo')(e); return null; });
      tasks.push(Promise.all([getJson(GO_SOURCES.raids, s), getJson(GO_SOURCES.eggs, s), getJson(GO_SOURCES.events, s), research]).then(([raids, eggs, events, tasksList]) => {
        const r = sightingsFrom(raids, eggs, events, now, tasksList ?? []);
        next.spots = tasksList ? r.spots : [...r.spots, ...cur.spots.filter((x) => x.src === 'research')]; next.sightingsAt = now.toISOString();
        seen = [...seen, ...r.seen];
      }).catch(failed('reides, ovos e eventos')));
    }
    await Promise.all(tasks);
    if (running.current === run) running.current = null;
    if (s.aborted) return;
    cacheRef.current = next; writeCache(next); setCache(next); setAt(new Date()); setProblems([...new Set(errs)]); setBusy(false);
    // Sem reler o que está salvo, não grava: a data de aparição não vale o risco de apagar marcações de outra aba.
    try { await reload(); } catch { return; }
    if (s.aborted) return;
    const merged = mergeSeen(stateRef.current.seen, seen);
    if (merged !== stateRef.current.seen) commit({ ...stateRef.current, seen: merged });
  }, [commit, reload]);

  useEffect(() => {
    if (!ready) return;
    void refresh(false);
    // Sem polling: reavalia só ao abrir e ao voltar para a aba (a atualização é diária, após 10h01).
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      setAt(new Date());
      reload().then(() => refresh(false), (e: Error) => setSaveError(e.message));
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => { document.removeEventListener('visibilitychange', onVisible); abort.current?.abort(); running.current = null; };
  }, [ready, refresh, reload]);

  // Um único agendamento, para o próximo início ou fim de aparição (não é uma verificação periódica).
  useEffect(() => {
    const next = nextBoundary(cache.spots, at);
    if (!next) return;
    const id = window.setTimeout(() => setAt(new Date()), Math.min(Math.max(next.getTime() - Date.now(), 0) + 1000, 2 ** 31 - 1));
    return () => window.clearTimeout(id);
  }, [cache.spots, at]);

  return { state, act, undo: () => travel('undo'), redo: () => travel('redo'), canUndo: hist.undo.length > 0, canRedo: hist.redo.length > 0, nextUndo: hist.undo.at(-1)?.label, nextRedo: hist.redo.at(-1)?.label, ready, loadError, retryLoad: () => setAttempt((n) => n + 1), data, at, busy, problems, saveError, refresh };
}
