import type { BoxLayout } from './boxes';

/**
 * Seleção múltipla (edição em massa) — conceito distinto de foco de teclado, entrada aberta no painel, estado de obtenção e caixa.
 * Opera sobre CHAVES estáveis de objetivos, nunca sobre índices dependentes de filtros. Funções puras.
 */
export interface SelState { keys: ReadonlySet<string>; anchor: string | null }
export const EMPTY_SELECTION: SelState = { keys: new Set(), anchor: null };

/** Chaves únicas na ordem física (caixa a caixa, posição a posição); posições reservadas (null) e aliases repetidos ficam de fora. */
export function selectionOrder(layout: BoxLayout): string[] {
  const seen = new Set<string>(), out: string[] = [];
  for (const b of layout.boxes) for (const s of b.slots) if (s && !seen.has(s.key)) { seen.add(s.key); out.push(s.key); }
  return out;
}
export const boxKeys = (layout: BoxLayout, boxIndex: number): string[] => (layout.boxes[boxIndex]?.slots ?? []).flatMap((s) => (s ? [s.key] : []));

export function rangeKeys(order: readonly string[], a: string, b: string): string[] {
  const i = order.indexOf(a), j = order.indexOf(b);
  if (i < 0 || j < 0) return j >= 0 ? [b] : i >= 0 ? [a] : [];
  return order.slice(Math.min(i, j), Math.max(i, j) + 1);
}
export function toggleKey(sel: SelState, key: string): SelState {
  const keys = new Set(sel.keys);
  if (keys.has(key)) keys.delete(key); else keys.add(key);
  return { keys, anchor: key };
}
/** Ctrl/Cmd+clique alterna; Shift+clique seleciona o intervalo a partir da âncora (Ctrl+Shift soma ao existente); clique simples não altera. */
export function applyPick(sel: SelState, order: readonly string[], key: string, mods: { ctrl: boolean; shift: boolean }): SelState {
  if (mods.shift && sel.anchor) {
    const keys = new Set(mods.ctrl ? sel.keys : []);
    for (const k of rangeKeys(order, sel.anchor, key)) keys.add(k);
    return { keys, anchor: sel.anchor };
  }
  if (mods.ctrl || mods.shift) return toggleKey(sel, key);
  return sel;
}
/** Shift+setas: amplia o intervalo da âncora (ou da posição de origem) até a nova posição. */
export function extendTo(sel: SelState, order: readonly string[], from: string, to: string): SelState {
  const anchor = sel.anchor ?? from;
  return { keys: new Set(rangeKeys(order, anchor, to)), anchor };
}
export function addKeys(sel: SelState, keys: readonly string[]): SelState { return { keys: new Set([...sel.keys, ...keys]), anchor: keys[0] ?? sel.anchor }; }
export function replaceKeys(keys: readonly string[]): SelState { return { keys: new Set(keys), anchor: keys[0] ?? null }; }
