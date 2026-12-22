import { useEffect, useRef, type TouchEvent } from 'react';
import { ToastQueue, undoToast } from '../../app/toasts';
import type { ProgressStore } from '../../progress/store';

/** “Desfazer” do aviso só age se nada mudou depois; nunca desfaz outra marcação por engano. */
export function undoable(store: ProgressStore, message: string) {
  const version = store.getVersion();
  navigator.vibrate?.(15);
  undoToast(message, () => {
    if (store.getVersion() === version) store.undo();
    else ToastQueue.info('Houve outra alteração depois. Use a seta de desfazer para voltar passo a passo.');
  });
}

let holders = 0;
/** No celular, o botão voltar fecha a ficha ou a busca em vez de sair da Dex. */
export function useBackToClose(open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    holders++;
    if (!window.history.state?.pblSheet) window.history.pushState({ pblSheet: true }, '');
    const pop = () => latest.current();
    window.addEventListener('popstate', pop);
    return () => {
      window.removeEventListener('popstate', pop);
      holders--;
      // Fechado pela própria interface: retira a entrada extra do histórico (só se ainda for a atual).
      setTimeout(() => { if (!holders && window.history.state?.pblSheet) window.history.back(); }, 0);
    };
  }, [open]);
}

/** Deslizar na horizontal: -1 (anterior) ou 1 (próximo). Rolagem vertical e controles deslizáveis ficam de fora. */
export function useSwipe(go: (step: -1 | 1) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (ev: TouchEvent) => {
      const t = ev.touches.length === 1 ? ev.touches[0]! : null;
      const skip = ev.target instanceof Element && ev.target.closest('input, textarea, [role="tablist"], table');
      start.current = t && !skip ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchEnd: (ev: TouchEvent) => {
      const from = start.current, t = ev.changedTouches[0];
      start.current = null;
      if (!from || !t) return;
      const dx = t.clientX - from.x, dy = t.clientY - from.y;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) go(dx < 0 ? 1 : -1);
    },
  };
}

/** Mantém a tela acesa enquanto se marca jogando no console; o navegador solta o bloqueio ao trocar de app. */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null, alive = true;
    const request = () => {
      if (document.hidden) return;
      navigator.wakeLock.request('screen').then((l) => { if (alive) lock = l; else void l.release(); }, () => { ToastQueue.info('Não foi possível manter a tela ligada.'); });
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => { alive = false; document.removeEventListener('visibilitychange', request); void lock?.release(); };
  }, [on]);
}
