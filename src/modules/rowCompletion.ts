import { useEffect, useRef, type MouseEvent } from 'react';
import type { RegistryStore } from '../progress/registry-store';
import { ToastQueue } from '../app/toasts';

export function toggleCompletion(store: RegistryStore, keys: string[]) {
  const before = keys.map(key => ({ key, from: store.statusOf(key) }));
  const to = before.every(x => x.from === 'registered') ? 'pending' : 'registered';
  return store.applyChanges(to === 'registered' ? 'Concluir' : 'Marcar como pendente',
    before.filter(x => x.from !== to).map(x => ({ ...x, to })));
}

export function useRowCompletion() {
  const timer = useRef<number | undefined>(undefined);
  const cancel = () => window.clearTimeout(timer.current);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function openGuide(fn: () => void, defer = true) {
    cancel();
    if (defer) timer.current = window.setTimeout(fn, 330);
    else fn();
  }
  function handlers(store: RegistryStore, keysFor: (id: string) => string[]) {
    return {
      onDoubleClickCapture(e: MouseEvent<HTMLElement>) {
        if (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
        const target = e.target;
        if (!(target instanceof Element) || target.closest('input,label,a,[role="checkbox"],[role="switch"]')) return;
        const row = target.closest<HTMLElement>('[data-completion-id],[role="row"][data-key]');
        const id = row?.dataset.completionId ?? row?.dataset.key;
        if (!id) return;
        const keys = keysFor(id);
        if (!keys.length) return;
        cancel();
        e.preventDefault();
        e.stopPropagation();
        if (toggleCompletion(store, keys).length) ToastQueue.negative('Não foi possível atualizar o registro.');
      }
    };
  }
  return { handlers, openGuide };
}
