import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import Close from '@react-spectrum/s2/icons/Close';
import { guidePosition } from './guide-position';
import './registry.css';

interface GuideBarProps {
  ids: readonly string[];
  current: string;
  title: string;
  visit: (id: string) => void;
  close?: (() => void) | undefined;
  /** Ainda falta? Oferece ir direto ao próximo que falta. */
  pending?: (id: string) => boolean;
  /** A mesma ilustração do item na lista. */
  art?: ReactNode;
}
export function GuideBar({ids, current, title, visit, close, art, pending}: GuideBarProps) {
  const bar = useRef<HTMLDivElement>(null);
  const {label, previous, next} = guidePosition(ids, current);
  const at = ids.indexOf(current);
  const missing = pending && [...ids.slice(at + 1), ...ids.slice(0, Math.max(at, 0))].find(pending);
  useLayoutEffect(() => {
    let el = bar.current?.parentElement;
    while (el && el !== document.body && el.id !== 'main') {
      if (/auto|scroll/.test(getComputedStyle(el).overflowY)) {
        el.scrollTop = 0;
        break;
      }
      el = el.parentElement;
    }
  }, [current]);
  return <div className={'guide-controls ' + style({ backgroundColor: 'layer-1', font: 'body-sm' })} ref={bar} role="group" aria-label="Navegar pelos resultados">
    {art && <span className="guide-art" aria-hidden="true">{art}</span>}
    <div className="guide-position" role="status" aria-atomic="true">
      {close && <h2 className={style({ font: 'heading-sm', margin: 0 })} title={title}>{title}</h2>}
      <span>{label}</span>
    </div>
    <ActionButton isQuiet aria-label="Resultado anterior" isDisabled={!previous}
      onPress={() => previous && visit(previous)}><ChevronLeft /></ActionButton>
    <ActionButton isQuiet aria-label="Próximo resultado" isDisabled={!next}
      onPress={() => next && visit(next)}><ChevronRight /></ActionButton>
    {pending && <ActionButton size="S" isDisabled={!missing} onPress={() => missing && visit(missing)}>Próx. faltante</ActionButton>}
    {close && <ActionButton isQuiet aria-label="Fechar guia" onPress={close}><Close /></ActionButton>}
  </div>;
}
