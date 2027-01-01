import { groupOf } from '../../domain/origin-equivalence';
import { createContext, useContext } from 'react';
import { useState } from 'react';
import { MARKS, markIconUrl, type MarkId } from '../../domain/origin-marks';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };

/** Alvos da coleção por chave estável, incluindo formas e fêmeas. */
export const PreferredContext = createContext<Readonly<Record<string, string | null>> | null>(null);
export const usePreferred = () => useContext(PreferredContext);
/** Complemento do aviso de marcação: quantos ainda faltam na caixa daquele objetivo (texto já com espaço, ou vazio). */
export const AfterMarkContext = createContext<(key: string) => string>(() => '');
export const useAfterMark = () => useContext(AfterMarkContext);

const chip = style({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', font: 'detail-sm', paddingX: 4, minWidth: 20, boxSizing: 'border-box', borderRadius: 'sm', borderWidth: 1,
  borderStyle: 'solid', borderColor: { default: 'gray-500', isDivergent: 'orange-900' },
  color: { default: 'neutral', isDivergent: 'orange-900' }, backgroundColor: { default: 'transparent', isObtained: 'gray-100', isDivergent: 'orange-subtle' }, whiteSpace: 'nowrap', flexShrink: 0,
});

/**
 * Origin Mark: símbolo (imagem de referência, ver `origin-marks.ts`) ou, sem imagem verificada, identificador textual compacto. Desejada = contorno; obtida = preenchida; divergência = "≠" + cor.
 * Nunca depende só de cor; nome acessível e tooltip nativo.
 */
export function MarkChip({ mark, kind, divergent, origin }: { origin?: string | null; mark: MarkId; kind: 'desired' | 'obtained'; divergent?: boolean }) {
  const m = MARKS[mark];
  // Ausência legítima de marca não gera selo (o nome continua disponível em painel e tooltips de texto).
  if (mark === 'none' && origin) {
    const g = groupOf(origin);
    const name = ({ 'group:kanto-gba':'Kanto III', 'group:hoenn-gen3':'Hoenn III', 'group:sinnoh-gen4':'Sinnoh IV', 'group:unova-gen5':'Unova V' } as Record<string,string>)[g.id];
    if (name) return <span className={chip({ isObtained: kind === 'obtained', isDivergent: !!divergent })} title={g.label + ' · Sem marca oficial'} style={{fontSize:10, lineHeight:'16px'}}>{name}</span>;
  }
  if (mark === 'none' || (mark === 'unknown' && kind === 'desired')) return null;
  const label = `${kind === 'desired' ? 'Marca desejada' : 'Marca obtida'}: ${m.name}${divergent ? ' (difere da desejada)' : ''}${m.evidence === 'unverified' ? ' — mapeamento da marca não verificado em fonte oficial' : ''}`;
  const group = origin && mark === 'game-boy' ? groupOf(origin).id : '';
  const prefix = group === 'group:kanto-vc' ? 'K' : group === 'group:johto-vc' ? 'J' : '';
  return <MarkGlyph prefix={prefix} key={mark} mark={mark} label={prefix ? label + ' · ' + groupOf(group).label : label} kind={kind} divergent={divergent} />;
}

const icon = style({ size: 16, objectFit: 'contain', display: 'block' });
/** Símbolo da marca (imagem sob demanda, `loading="lazy"`); sem imagem verificada ou em caso de falha, identificador textual. */
function MarkGlyph({ prefix, mark, label, kind, divergent }: { prefix: string; mark: MarkId; label: string; kind: 'desired' | 'obtained'; divergent?: boolean }) {
  const url = markIconUrl(mark);
  const [failed, setFailed] = useState(false);
  const short = MARKS[mark].short;
  return (
    <span role="img" aria-label={label} title={label} className={chip({ isObtained: kind === 'obtained', isDivergent: !!divergent })}>
      {divergent ? '≠' : ''}
      {prefix && <strong style={{marginRight:2}}>{prefix}</strong>}
      {url && !failed ? <img style={mark === 'paldea' ? {backgroundColor:'#fff',borderRadius:3} : undefined} src={url} alt="" width={16} height={16} loading="lazy" decoding="async" onError={() => setFailed(true)} className={icon} /> : short}
    </span>
  );
}

/** Seleção múltipla (edição em massa), separada do foco de teclado e da entrada aberta no painel. */
export interface SelectionApi {
  quick: boolean;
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
const NOOP_SEL: SelectionApi = { quick: false, keys: new Set(), pick: () => undefined, toggle: () => undefined, extend: () => undefined, replace: () => undefined, add: () => undefined, clear: () => undefined };
export const SelectionContext = createContext<SelectionApi>(NOOP_SEL);
export const useSelection = () => useContext(SelectionContext);
