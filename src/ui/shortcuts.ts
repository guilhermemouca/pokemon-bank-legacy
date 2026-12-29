import { useEffect, useRef } from 'react';

/** Alvos em que os atalhos de coleção nunca atuam: campos, seletores e diálogos (caixas de marcação não contam como campo de texto). */
export function isEditable(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (el?.matches?.('input[type="checkbox"]')) return false;
  return !!el?.closest?.('input, textarea, select, [contenteditable="true"], [role="combobox"], [role="textbox"], [role="searchbox"], [role="listbox"], [role="dialog"], [role="menu"]');
}

/** Mostra o atalho no campo de busca só onde há mouse (e, em geral, teclado). */
export const searchHint = (text: string) => (window.matchMedia('(hover: hover) and (pointer: fine)').matches ? `${text} (/)` : text);

export interface CollectionShortcuts {
  search?: () => void;
  undo?: () => void;
  redo?: () => void;
  selectAll?: () => void;
  /** Devolve verdadeiro quando havia algo a limpar ou fechar. */
  escape?: () => boolean;
  previous?: () => void;
  next?: () => void;
}
/** Os mesmos atalhos em todas as coleções. O listener existe só enquanto o módulo está montado. */
export function useCollectionShortcuts(actions: CollectionShortcuts | null) {
  const ref = useRef(actions);
  ref.current = actions;
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const a = ref.current;
      if (!a || ev.defaultPrevented || ev.isComposing || ev.altKey || isEditable(ev.target)) return;
      const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
      const run = (fn?: () => void) => { if (fn) { ev.preventDefault(); fn(); } };
      if (mod && k === 'z') run(ev.shiftKey ? a.redo : a.undo);
      else if (mod && k === 'y') run(a.redo);
      else if (mod && k === 'a') run(a.selectAll);
      else if (mod) return;
      else if (ev.key === '/') run(a.search);
      else if (ev.key === '[') run(a.previous);
      else if (ev.key === ']') run(a.next);
      else if (ev.key === 'Escape' && a.escape?.()) ev.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
