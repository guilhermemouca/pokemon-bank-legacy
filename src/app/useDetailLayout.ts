import { useLayoutEffect, useState } from 'react';

// Reserva espaço para a lista, as margens e o guia dentro da área útil.
export function fitsDetails(width: number, guide: number) {
  return width >= guide + 560;
}

export function useDetailLayout(guide: number) {
  const [inline, setInline] = useState(() =>
    fitsDetails(document.getElementById('main')?.clientWidth ?? 0, guide));
  useLayoutEffect(() => {
    const main = document.getElementById('main');
    if (!main) return;
    const measure = () => setInline(fitsDetails(main.clientWidth, guide));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(main);
    return () => observer.disconnect();
  }, [guide]);
  return inline;
}
