import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * PWA (Tarefa 017, fase 9): registro do Service Worker, detecção de nova versão, convite de instalação, conectividade e gestão do cache
 * offline. Só mexe em caches `pbl-*` deste projeto; nunca no IndexedDB `pbl-progress` (dados pessoais ≠ cache descartável).
 */
declare const __APP_VERSION__: string;
const CACHE_PREFIX = 'pbl-';
export const DATA_CACHE = `pbl-data-${__APP_VERSION__}`;
const ASSET_CACHE = 'pbl-assets';
export const SPRITE_CACHE = 'pbl-sprites';
const base = import.meta.env.BASE_URL;

// ---------------------------------------------------------------- estado compartilhado
interface PwaState { supported: boolean; updateReady: boolean; installable: boolean; online: boolean; standalone: boolean }
let state: PwaState = {
  supported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator, updateReady: false, installable: false,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  standalone: typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true),
};
const listeners = new Set<() => void>();
const set = (p: Partial<PwaState>) => { state = { ...state, ...p }; listeners.forEach((f) => f()); };
export const usePwa = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => state);

let waiting: ServiceWorker | null = null;
let deferredPrompt: { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> } | null = null;
let started = false;

export function startPwa() {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('online', () => set({ online: true }));
  window.addEventListener('offline', () => set({ online: false }));
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e as unknown as typeof deferredPrompt; set({ installable: true }); });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; set({ installable: false, standalone: true }); });
  if (!state.supported || import.meta.env.DEV) return; // desenvolvimento: sem Service Worker (evita cache obsoleto)
  void navigator.serviceWorker.register(`${base}sw.js?v=${encodeURIComponent(__APP_VERSION__)}`, { scope: base }).then((reg) => {
    const track = (w: ServiceWorker | null) => {
      if (!w) return;
      const check = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { waiting = w; set({ updateReady: true }); } };
      check(); w.addEventListener('statechange', check);
    };
    if (reg.waiting && navigator.serviceWorker.controller) { waiting = reg.waiting; set({ updateReady: true }); }
    reg.addEventListener('updatefound', () => track(reg.installing));
    // verifica por atualização ao voltar à aba (sem timers)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void reg.update().catch(() => undefined); });
  }).catch(() => undefined);
}

/** Aplica a nova versão: o chamador deve ter descarregado as gravações pendentes (`flush`) antes. */
export function applyUpdate(): void {
  if (!waiting) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  waiting.postMessage({ type: 'SKIP_WAITING' });
}
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const invitation = deferredPrompt;
  if (!invitation) return 'unavailable';
  // O evento é de uso único. appinstalled pode limpar a referência antes de userChoice.
  deferredPrompt = null;
  set({ installable: false });
  try {
    await invitation.prompt();
    const choice = await invitation.userChoice;
    return choice.outcome === 'accepted' ? 'accepted' : 'dismissed';
  } catch {
    return 'unavailable';
  }
}

// ---------------------------------------------------------------- downloads seletivos
export interface OfflineGroup { id: string; label: string; description: string; match: (path: string) => boolean }
const CORE = /^(index|core|forms|pokemon|sprites|coverage|locations|manifest)\.json$|^species\//;
export const OFFLINE_GROUPS: OfflineGroup[] = [
  { id: 'core', label: 'Catálogos principais', description: 'Espécies, formas, jogos, locais e referências de sprites.', match: (p) => CORE.test(p) },
  { id: 'encounters', label: 'Dados de encontros', description: 'Locais de encontro e candidatos de origem por espécie.', match: (p) => /^(encounters|origins)\// .test(p) },
  { id: 'moves', label: 'Movimentos e habilidades', description: 'Movimentos, habilidades e quem aprende cada movimento.', match: (p) => /^(moves|abilities|abilitymap)\.json$|^(movelearn|learnsets)\//.test(p) },
  { id: 'planner', label: 'Recursos do Capture Planner', description: 'Reprodução, origens preferidas e dependência do Bank.', match: (p) => /^(breeding|preferred|speciesbank)\.json$/.test(p) },
];
export interface FileInfo { bytes: number; gzip: number }
export async function loadFileList(): Promise<Record<string, FileInfo>> {
  const r = await fetch(`${base}data/v1/manifest.json`);
  if (!r.ok) throw new Error('manifest indisponível');
  return ((await r.json()) as { files: Record<string, FileInfo> }).files;
}
export interface GroupStatus { id: string; files: number; cached: number; gzipBytes: number }
export async function groupStatus(files: Record<string, FileInfo>): Promise<GroupStatus[]> {
  const cache = await caches.open(DATA_CACHE);
  const keys = new Set((await cache.keys()).map((k) => new URL(k.url).pathname));
  return OFFLINE_GROUPS.map((g) => {
    const names = Object.keys(files).filter(g.match);
    return { id: g.id, files: names.length, cached: names.filter((n) => keys.has(`${new URL(base, location.href).pathname}data/v1/${n}`)).length, gzipBytes: names.reduce((a, n) => a + files[n]!.gzip, 0) };
  });
}
/** Baixa os arquivos do grupo (sequencial em pequenos lotes; cancelável). */
export async function downloadGroup(id: string, files: Record<string, FileInfo>, onProgress: (done: number, total: number) => void, signal: AbortSignal): Promise<void> {
  const g = OFFLINE_GROUPS.find((x) => x.id === id);
  if (!g) return;
  const cache = await caches.open(DATA_CACHE);
  const names = Object.keys(files).filter(g.match);
  let done = 0;
  for (let i = 0; i < names.length; i += 4) {
    if (signal.aborted) return;
    await Promise.all(names.slice(i, i + 4).map(async (n) => {
      const url = `${base}data/v1/${n}`;
      if (!(await cache.match(url))) { const r = await fetch(url, { signal }); if (r.ok) await cache.put(url, r); }
      onProgress(++done, names.length);
    }));
  }
}
export async function clearGroup(id: string, files: Record<string, FileInfo>): Promise<void> {
  const g = OFFLINE_GROUPS.find((x) => x.id === id);
  if (!g) return;
  const cache = await caches.open(DATA_CACHE);
  await Promise.all(Object.keys(files).filter(g.match).map((n) => cache.delete(`${base}data/v1/${n}`)));
}
export async function clearSprites(): Promise<void> { await caches.delete(SPRITE_CACHE); }
/** Remove caches `pbl-*` de versões anteriores (nunca de outros projetos, nunca o IndexedDB). */
export async function clearOldCaches(): Promise<number> {
  let n = 0;
  for (const k of await caches.keys()) if (k.startsWith(CACHE_PREFIX) && k !== DATA_CACHE && k !== SPRITE_CACHE && k !== ASSET_CACHE && k !== `pbl-shell-${__APP_VERSION__}`) { await caches.delete(k); n++; }
  return n;
}

// ---------------------------------------------------------------- armazenamento e limite
export const LIMIT_KEY = 'pbl-offline-limit-mb';
export const getLimitMb = (): number => { const v = Number(localStorage.getItem(LIMIT_KEY)); return Number.isFinite(v) && v > 0 ? v : 50; };
export const setLimitMb = (mb: number) => localStorage.setItem(LIMIT_KEY, String(Math.max(1, Math.round(mb))));
async function cacheBytes(name: string): Promise<number> {
  if (!(await caches.has(name))) return 0;
  const cache = await caches.open(name);
  let total = 0;
  for (const req of await cache.keys()) { const r = await cache.match(req); if (r) total += (await r.clone().blob()).size; }
  return total;
}
export interface StorageInfo { shell: number; data: number; sprites: number; usage: number | null; quota: number | null }
export async function storageInfo(): Promise<StorageInfo> {
  const est = await navigator.storage?.estimate?.().catch(() => undefined);
  return { shell: await cacheBytes(`pbl-shell-${__APP_VERSION__}`) + await cacheBytes(ASSET_CACHE), data: await cacheBytes(DATA_CACHE), sprites: await cacheBytes(SPRITE_CACHE), usage: est?.usage ?? null, quota: est?.quota ?? null };
}
/** Aplica o limite configurado: apaga os sprites mais antigos até caber (os catálogos são pequenos e explícitos). */
export async function enforceLimit(): Promise<number> {
  const limit = getLimitMb() * 1024 * 1024;
  const info = await storageInfo();
  if (info.shell + info.data + info.sprites <= limit || !(await caches.has(SPRITE_CACHE))) return 0;
  const cache = await caches.open(SPRITE_CACHE);
  let excess = info.shell + info.data + info.sprites - limit, removed = 0;
  for (const req of await cache.keys()) {
    if (excess <= 0) break;
    const r = await cache.match(req); const size = r ? (await r.clone().blob()).size : 0;
    await cache.delete(req); excess -= size; removed++;
  }
  return removed;
}
export const fmtBytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function useGroupStatus() {
  const [files, setFiles] = useState<Record<string, FileInfo> | null>(null);
  const [status, setStatus] = useState<GroupStatus[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const refresh = async (f = files) => { if (f && typeof caches !== 'undefined') setStatus(await groupStatus(f)); };
  useEffect(() => { let alive = true; loadFileList().then((f) => { if (alive) { setFiles(f); void groupStatus(f).then((s) => alive && setStatus(s)); } }, (e: Error) => alive && setErr(e.message)); return () => { alive = false; }; }, []);
  return { files, status, err, refresh };
}
