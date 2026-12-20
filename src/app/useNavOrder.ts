import { useCallback, useRef, type DOMAttributes } from 'react';
import { ROUTES } from './routes';
import './navOrder.css';

const HOLD_MS = 500;

export function useNavOrder(saved: string[] | undefined, save: (ids: string[]) => void) {
  const order = Array.isArray(saved) ? saved : [];
  const rank = (id: string) => order.includes(id) ? order.indexOf(id) : order.length;
  const routes = [...ROUTES].sort((a, b) => rank(a.id) - rank(b.id));
  const cancel = useRef<(() => void) | null>(null);
  const blockClick = useRef(false);
  const ref = useCallback((node: HTMLElement | null) => {
    if (!node) cancel.current?.();
  }, []);

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= routes.length) return;
    const ids = routes.map(r => r.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    save(ids);
  }

  const events: DOMAttributes<HTMLElement> = {
    onKeyDownCapture(e) {
      if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      cancel.current?.();
      const link = (e.target as HTMLElement).closest('a');
      if (!link) return;
      const i = Array.from(e.currentTarget.querySelectorAll('a')).indexOf(link);
      move(i, i + (e.key === 'ArrowUp' ? -1 : 1));
      requestAnimationFrame(() => link.focus());
    },
    onDragStartCapture: e => e.preventDefault(),
    onContextMenuCapture(e) {
      if (cancel.current || blockClick.current) e.preventDefault();
    },
    onClickCapture(e) {
      if (blockClick.current && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    onPointerDownCapture(e) {
      cancel.current?.();
      if (!e.isPrimary || e.button !== 0) return;
      blockClick.current = false;
      const nav = e.currentTarget;
      const scroll = nav.parentElement!;
      const links = Array.from(nav.querySelectorAll('a'));
      const link = (e.target as HTMLElement).closest('a');
      if (!link) return;
      const from = links.indexOf(link);
      let to = from;
      let y = e.clientY;
      let frame = 0;
      let dragging = false;
      const controller = new AbortController();
      const options = { capture: true, signal: controller.signal };

      function preview() {
        const bounds = scroll.getBoundingClientRect();
        const step = y < bounds.top + 28 ? -6 : y > bounds.bottom - 28 ? 6 : 0;
        if (step) scroll.scrollTop += step;
        const next = links.findIndex(a => a.getBoundingClientRect().bottom >= y);
        const index = next < 0 ? links.length - 1 : next;
        if (to !== index) {
          delete links[to]!.dataset.drop;
          to = index;
          if (to !== from) links[to]!.dataset.drop = to < from ? 'before' : 'after';
        }
        if (step) frame = requestAnimationFrame(preview);
      }

      link.dataset.hold = 'waiting';
      const timer = window.setTimeout(() => {
        dragging = blockClick.current = true;
        link.dataset.hold = 'ready';
      }, HOLD_MS);
      const stop = () => {
        controller.abort();
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        delete link.dataset.hold;
        delete links[to]!.dataset.drop;
        cancel.current = null;
      };
      cancel.current = stop;
      // Keep native scrolling until the hold completes.
      nav.addEventListener('touchmove', event => {
        if (dragging && event.cancelable) event.preventDefault();
      }, { ...options, passive: false });
      window.addEventListener('pointermove', event => {
        if (event.pointerId !== e.pointerId) return;
        y = event.clientY;
        if (!dragging) {
          if (Math.hypot(event.clientX - e.clientX, y - e.clientY) > 8) {
            blockClick.current = true;
            stop();
          }
          return;
        }
        cancelAnimationFrame(frame);
        preview();
      }, options);
      window.addEventListener('pointerup', event => {
        if (event.pointerId !== e.pointerId) return;
        stop();
        if (dragging) move(from, to);
      }, options);
      window.addEventListener('pointercancel', stop, options);
      window.addEventListener('blur', stop, { signal: controller.signal });
      window.addEventListener('keydown', event => {
        if (event.key === 'Escape') stop();
      }, options);
    },
  };
  return { routes, handlers: { ...events, ref, 'data-sortable-nav': '' } };
}
