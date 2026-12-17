import { createContext, useContext } from 'react';
import { MARKS, type MarkId } from '../../domain/origin-marks';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };

/** Origem preferencial (rank 1 do motor) por espécie, do índice leve `preferred.json`; `null` até carregar. Formas não herdam. */
export const PreferredContext = createContext<Readonly<Record<string, string | null>> | null>(null);
export const usePreferred = () => useContext(PreferredContext);

const chip = style({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', font: 'detail-sm', paddingX: 4, minWidth: 20, boxSizing: 'border-box', borderRadius: 'sm', borderWidth: 1,
  borderStyle: 'solid', borderColor: { default: 'gray-500', isDivergent: 'orange-900' },
  color: { default: 'neutral', isDivergent: 'orange-900' }, backgroundColor: { default: 'transparent', isObtained: 'gray-100', isDivergent: 'orange-subtle' }, whiteSpace: 'nowrap', flexShrink: 0,
});

/**
 * Origin Mark como identificador textual compacto (sem símbolo gráfico: não há recurso com procedência/licença verificadas e
 * não se inventa símbolo confundível com a marca oficial). Desejada = contorno; obtida = preenchida; divergência = "≠" + cor.
 * Nunca depende só de cor; nome acessível e tooltip nativo.
 */
export function MarkChip({ mark, kind, divergent }: { mark: MarkId; kind: 'desired' | 'obtained'; divergent?: boolean }) {
  const m = MARKS[mark];
  // Ausência legítima de marca não gera selo (o nome continua disponível em painel e tooltips de texto).
  if (mark === 'none') return null;
  const label = `${kind === 'desired' ? 'Marca desejada' : 'Marca obtida'}: ${m.name}${divergent ? ' (difere da desejada)' : ''}${m.evidence === 'unverified' ? ' — identificador textual, marca não verificada' : ''}`;
  return <span role="img" aria-label={label} title={label} className={chip({ isObtained: kind === 'obtained', isDivergent: !!divergent })}>{divergent ? '≠' : ''}{m.short}</span>;
}

/** Seleção múltipla (edição em massa), separada do foco de teclado e da entrada aberta no painel. */
export interface SelectionApi {
  keys: ReadonlySet<string>;
  /** Clique com modificadores (Ctrl/Cmd alterna; Shift intervalo). */
  pick: (key: string, mods: { ctrl: boolean; shift: boolean }) => void;
  toggle: (key: string) => void;
  /** Shift+setas: do ponto de origem ao novo ponto. */
  extend: (from: string, to: string) => void;
  replace: (keys: readonly string[]) => void;
  add: (keys: readonly string[]) => void;
  clear: () => void;
}
const NOOP_SEL: SelectionApi = { keys: new Set(), pick: () => undefined, toggle: () => undefined, extend: () => undefined, replace: () => undefined, add: () => undefined, clear: () => undefined };
export const SelectionContext = createContext<SelectionApi>(NOOP_SEL);
export const useSelection = () => useContext(SelectionContext);
