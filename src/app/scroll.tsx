import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import ChevronUp from '@react-spectrum/s2/icons/ChevronUp';
import type { RouteId } from './routes';

/** Quem rola em cada tela: a página inteira ou a lista da coleção. Painéis laterais não contam. */
const AREAS = '#main, .pbl-checks, [data-dex-entries]';
let seq = 0;
const smooth = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
export function scrollToTop() {
  document.querySelectorAll(AREAS).forEach((el) => el.scrollTo({ top: 0, behavior: smooth() }));
}

/**
 * Posição da rolagem por visita: o botão Voltar do navegador devolve a pessoa ao ponto em que ela estava;
 * um link leva ao topo. A marca da visita fica em `history.state` e as posições, só na memória.
 */
export function useScroll(main: RefObject<HTMLElement | null>, route: RouteId) {
  const visits = useRef(new Map<number, Record<'main' | 'list', number>>());
  const visit = useRef(0);
  const [far, setFar] = useState<number | null>(null);
  useEffect(() => {
    const root = main.current;
    if (!root) return;
    const onScroll = (ev: Event) => {
      const el = ev.target as HTMLElement;
      if (!el.matches?.(AREAS)) return;
      const at = visits.current.get(visit.current) ?? { main: 0, list: 0 };
      at[el === root ? 'main' : 'list'] = el.scrollTop;
      visits.current.set(visit.current, at);
      const end = Math.round(root.getBoundingClientRect().right - el.getBoundingClientRect().left - el.clientWidth);
      setFar(el.scrollTop > el.clientHeight * 1.5 ? end : null);
    };
    root.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => root.removeEventListener('scroll', onScroll, { capture: true });
  }, [main]);
  useLayoutEffect(() => {
    const root = main.current;
    const state = window.history.state as { pbl?: number } | null;
    const back = state?.pbl !== undefined ? visits.current.get(state.pbl) : undefined;
    visit.current = state?.pbl ?? Date.now() + ++seq;
    if (state?.pbl === undefined) window.history.replaceState({ ...state, pbl: visit.current }, '');
    setFar(null);
    if (!root) return;
    root.scrollTop = 0;
    if (!back?.main && !back?.list) return;
    // O conteúdo chega aos poucos: tenta até caber, sem disputar com a rolagem da pessoa.
    const goal = { ...back };
    let frame = 0;
    const until = performance.now() + 2500;
    const stop = () => cancelAnimationFrame(frame);
    const restore = () => {
      const el = goal.list ? root.querySelector('.pbl-checks, [data-dex-entries]') : root;
      const top = goal.list || goal.main;
      if (el && el.scrollHeight - el.clientHeight >= top) { el.scrollTop = top; return; }
      if (performance.now() < until) frame = requestAnimationFrame(restore);
    };
    frame = requestAnimationFrame(restore);
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    events.forEach((e) => window.addEventListener(e, stop, { once: true, passive: true }));
    return () => { stop(); events.forEach((e) => window.removeEventListener(e, stop)); };
  }, [main, route]);
  return far;
}

export const BackToTop = ({ end, main }: { end: number | null; main: RefObject<HTMLElement | null> }) => end === null ? null
  : <div className="back-top" style={{ marginInlineEnd: end + 16 }}>
    <ActionButton aria-label="Voltar ao topo" onPress={() => { scrollToTop(); main.current?.focus({ preventScroll: true }); }}><ChevronUp /></ActionButton>
  </div>;
