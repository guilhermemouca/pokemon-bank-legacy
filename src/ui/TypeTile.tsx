import type { ReactNode } from 'react';
import { lightDark, style } from '@react-spectrum/s2/style' with { type: 'macro' };

/** Símbolos próprios, simples, um por tipo: não reproduzem os ícones dos jogos. */
const GLYPH: Record<number, ReactNode> = {
  1: <circle cx="12" cy="12" r="6.5" />,
  2: <><path d="M6 11V8.5a1.5 1.5 0 0 1 3 0V7a1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0v1.5a1.5 1.5 0 0 1 3 0V14a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5Z" /><path d="M6 12.5h6.5a1.5 1.5 0 0 1 0 3H10" /></>,
  3: <path d="M4 15c6 0 10-3 16-10-1 3-1.5 4-2.5 5.5H20c-1 2-2 3-3.5 4H19c-2.5 3-8 5-15 .5Z" />,
  4: <><circle cx="9.5" cy="10" r="5" /><circle cx="17" cy="15.5" r="2.8" /><circle cx="9" cy="19" r="1.5" /></>,
  5: <path d="M3 18h18M5.5 14h13M8 10h8M10.5 6h3" />,
  6: <path d="m4 15 3-8 6-2 6 5 1 6-5 3H7Zm3-8 4 5 8-2m-8 2-2 7" />,
  7: <><ellipse cx="12" cy="13.5" rx="4.5" ry="6" /><path d="M12 8v11M9.5 8 7.5 4.5M14.5 8l2-3.5M7.5 12 4 10.5m3.5 5L4 17.5M16.5 12l3.5-1.5m-3.5 5 3.5 2" /></>,
  8: <><path d="M5.5 19V11a6.5 6.5 0 0 1 13 0v8l-2.2-1.8L14.2 19 12 17.2 9.8 19l-2.1-1.8Z" /><path d="M9.7 11v.6m4.6-.6v.6" /></>,
  9: <><path d="m12 3.5 7.4 4.2v8.6L12 20.5l-7.4-4.2V7.7Z" /><circle cx="12" cy="12" r="3" /></>,
  10: <path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2-4.5.3 1.5 1 2.3 2 2.5-.5-3.5.5-6.5 2-9Z" />,
  11: <><path d="M12 3.5c3.5 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2.5-6.5 6-11Z" /><path d="M9 14.5a3 3 0 0 0 3 3" /></>,
  12: <path d="M5 19c0-9 5-14 14-14 0 9-5 14-12 12M5 19c2-5 5-8 9-9.5" />,
  13: <path d="M13.5 3 6 13.5h5L10 21l8-11h-5.5Z" />,
  14: <><path d="M3 12c2.5-4 5.5-6 9-6s6.5 2 9 6c-2.5 4-5.5 6-9 6s-6.5-2-9-6Z" /><circle cx="12" cy="12" r="2.8" /></>,
  15: <path d="M12 3.5v17M4.6 7.7l14.8 8.6M19.4 7.7 4.6 16.3M9.5 5 12 7.2 14.5 5m-5 14 2.5-2.2 2.5 2.2" />,
  16: <path d="M7 4c-.5 6-1.5 11-4 15M13.5 4c-.5 6-1.5 11-4 15M20 4c-.5 6-1.5 11-4 15" />,
  17: <path d="M19 14.5A8 8 0 1 1 10 4.5a6.5 6.5 0 0 0 9 10Z" />,
  18: <path d="m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3Z" />,
  10002: <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 0 0 16 4 4 0 0 0 0-8 4 4 0 0 1 0-8Z" /></>,
};

/** Fundos fortes nos mesmos matizes de `TypeTag`; o texto escuro nos claros segue o que o Badge do S2 faz. */
const tile = style({
  display: 'grid', alignItems: 'center', justifyItems: 'center', flexShrink: 0, borderRadius: 'lg', size: { size: { M: 40, L: 48 } },
  color: { default: 'white', type: { 7: 'black', 10: 'black', 13: 'black' } },
  backgroundColor: {
    default: 'gray',
    type: {
      2: 'red', 3: 'cyan', 4: 'fuchsia', 5: 'brown', 6: 'cinnamon', 7: 'chartreuse', 8: 'purple', 9: 'silver', 10: 'orange', 11: 'blue', 12: 'green',
      13: 'yellow', 14: 'magenta', 15: 'turquoise', 16: 'indigo', 17: lightDark('gray-800', 'gray-400'), 18: 'pink', 10002: 'purple',
    },
  },
});

/** Símbolo do tipo em um azulejo. Decorativo: o nome do tipo aparece ao lado (D-02). */
export function TypeTile({ typeId, size = 'M' }: { typeId: number; size?: 'M' | 'L' }) {
  return <span className={tile({ type: String(typeId) as '2', size })} aria-hidden="true">
    <svg viewBox="0 0 24 24" width="65%" height="65%" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">{GLYPH[typeId] ?? GLYPH[1]}</svg>
  </span>;
}

const CLASS: Record<number, ReactNode> = {
  1: <><circle cx="8" cy="8" r="6" /><path d="M8 2a6 6 0 0 1 0 12 3 3 0 0 1 0-6 3 3 0 0 0 0-6Z" fill="currentColor" /></>,
  2: <path d="m8 1.5 1.5 3.7 3.9-1.5-1.6 3.8L15 9.5l-3.7.8.6 3.7L8 11.5 4.1 14l.6-3.7L1 9.5l3.2-2-1.6-3.8 3.9 1.5Z" fill="currentColor" />,
  3: <><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="2.5" fill="currentColor" /></>,
};
/** Physical, Special ou Status, ao lado do nome da categoria. */
export const ClassGlyph = ({ classId, size = 14 }: { classId: number; size?: number }) =>
  <svg viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">{CLASS[classId]}</svg>;
