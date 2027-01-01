import { BOX_COLUMNS } from '../catalog/boxspec';

export const BOX_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'] as const;
type BoxKey = typeof BOX_KEYS[number];

/** Navega na geometria da caixa, passando por posições vazias na mesma linha ou coluna. */
export function occupiedInDirection(slots: readonly unknown[], slot: number, key: BoxKey, wholeBox = false): number | null {
  const rowStart = slot - slot % BOX_COLUMNS;
  const rowEnd = Math.min(rowStart + BOX_COLUMNS - 1, slots.length - 1);
  if (key === 'Home' || key === 'End') {
    const start = wholeBox ? 0 : rowStart;
    const end = wholeBox ? slots.length - 1 : rowEnd;
    const step = key === 'Home' ? 1 : -1;
    for (let i = step === 1 ? start : end; i >= start && i <= end; i += step) {
      if (slots[i]) return i;
    }
    return null;
  }
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -BOX_COLUMNS, ArrowDown: BOX_COLUMNS }[key];
  const start = Math.abs(step) === 1 ? rowStart : 0;
  const end = Math.abs(step) === 1 ? rowEnd : slots.length - 1;
  for (let i = slot + step; i >= start && i <= end; i += step) {
    if (slots[i]) return i;
  }
  return null;
}

export function nearestOccupied(slots: readonly unknown[], slot: number): number | null {
  let nearest: number | null = null;
  for (let i = 0; i < slots.length; i++) {
    if (slots[i] && (nearest === null || Math.abs(slot - i) < Math.abs(slot - nearest))) nearest = i;
  }
  return nearest;
}

/** Procura após as caixas visíveis e retoma do início sem visitar a própria janela. */
export function nextMatchingBox(matches: readonly boolean[], start: number, visible: number): number | null {
  for (let offset = visible; offset < matches.length; offset++) {
    const index = (start + offset) % matches.length;
    if (matches[index]) return index;
  }
  return null;
}

/** “Quase completa”: falta pouco para fechar a caixa. */
export const NEARLY = 5;
export const nearlyDone = ({ done, total }: { done: number; total: number }) => total - done > 0 && total - done <= NEARLY;
