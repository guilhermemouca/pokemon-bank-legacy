import { useEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import { useMediaQuery } from '../../app/routes';

/** Passa sozinho; pausa com mouse ou foco em cima, com a aba oculta e pelo botão. Com movimento reduzido começa parado. */
export function useRotation(step: () => void, ms = 6000) {
  const reduce = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [choice, setChoice] = useState<boolean | null>(null);
  const [held, setHeld] = useState(false);
  const playing = choice ?? !reduce;
  const latest = useRef(step);
  latest.current = step;
  useEffect(() => {
    if (!playing || held) return;
    const timer = window.setInterval(() => { if (!document.hidden) latest.current(); }, ms);
    return () => window.clearInterval(timer);
  }, [playing, held, ms]);
  return {
    live: playing ? 'off' as const : 'polite' as const,
    hold: {
      onPointerEnter: (e: PointerEvent) => { if (e.pointerType === 'mouse') setHeld(true); },
      onPointerLeave: () => setHeld(false),
      onFocus: (e: FocusEvent) => { if (e.target.matches(':focus-visible')) setHeld(true); },
      onBlur: () => setHeld(false),
    },
    button: <button type="button" className="ov-mini" aria-label={playing ? 'Pausar rotação' : 'Retomar rotação'} onClick={() => setChoice(!playing)}>{playing ? '❚❚' : '▶'}</button>,
  };
}
