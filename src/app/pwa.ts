import { useSyncExternalStore } from 'react';

/**
 * PWA (Tarefa 017, fase 9): registro do Service Worker, detecção de nova versão, convite de instalação e conectividade. Os downloads
 * para uso offline ficam em `offline.ts`, fora do carregamento inicial. Só mexe em caches `pbl-*` deste projeto; nunca no IndexedDB `pbl-progress` (dados pessoais ≠ cache descartável).
 */
declare const __APP_VERSION__: string;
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
