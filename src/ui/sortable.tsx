import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { nearest } from '../app/useNavOrder';
import type { DropSpot } from '../domain/reorder';
import './drag.css';

/** Toque: segurar este tempo antes de arrastar, para a rolagem continuar normal. */
const HOLD_MS = 350;
/** Soltar mais longe que isto de qualquer lista cancela. */
const REACH = 64;
const EDGE = 48;

const away = (r: DOMRect, x: number, y: number) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));

function scrollerOf(el: Element): Element {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p;
  }
  return document.documentElement;
}

/**
 * Reordenar arrastando, com mouse, toque ou teclado. Uma instância por tipo de item (`scope`).
 * `across` permite soltar em outra lista do mesmo tipo.
 */
export function useSortable(scope: string, onMove: (id: string, to: DropSpot) => void, { across = false } = {}) {
  const cancel = useRef<(() => void) | null>(null);
  const dragged = useRef(false);
  const [notice, setNotice] = useState('');
  const latest = useRef(onMove);
  useEffect(() => { latest.current = onMove; });
  useEffect(() => () => cancel.current?.(), []);

  const itemsOf = (list: Element) => Array.from(list.querySelectorAll<HTMLElement>(`[data-sort-item="${scope}"]`));
  const idOf = (el: HTMLElement) => el.dataset.sortId!;
  const partsOf = (grip: Element) => ({
    item: grip.closest<HTMLElement>(`[data-sort-item="${scope}"]`),
    list: grip.closest<HTMLElement>(`[data-sort-list="${scope}"]`),
  });

  /** Só avisa quando a posição realmente muda. */
  function commit(item: HTMLElement, from: HTMLElement, to: HTMLElement, near: HTMLElement | undefined, after: boolean, label: string) {
    const rest = itemsOf(to).filter((x) => x !== item);
    const index = near ? rest.indexOf(near) + Number(after) : rest.length;
    if (to === from && index === itemsOf(from).indexOf(item)) return;
    latest.current(idOf(item), { list: idOf(to), near: near && idOf(near), after });
    setNotice(`${label}: posição ${index + 1} de ${rest.length + 1}`);
  }

  function start(e: PointerEvent<HTMLElement>, label: string, handle: boolean) {
    cancel.current?.();
    if (!e.isPrimary || e.button !== 0) return;
    dragged.current = false;
    const grip = e.currentTarget;
    const inner = (e.target as Element).closest('a, button, input, textarea, select, [role="button"]');
    if (inner && inner !== grip && grip.contains(inner)) return;
    const parts = partsOf(grip);
    if (!parts.item || !parts.list) return;
    const item = parts.item, own = parts.list, pointer = e.pointerId;
    const startX = e.clientX, startY = e.clientY;
    const hold = !handle && e.pointerType !== 'mouse';
    const scroller = scrollerOf(item);
    // Limite fixo: o item deslocado aumenta a área rolável e a rolagem não teria fim.
    const maxScroll = scroller.scrollHeight - scroller.clientHeight;
    const origin = item.getBoundingClientRect();
    let x = startX, y = startY, dx = 0, dy = 0, frame = 0, dragging = false;
    let spot: { list: HTMLElement; near?: HTMLElement; after: boolean } | null = null;
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };

    const unmark = () => {
      if (!spot) return;
      delete spot.list.dataset.dropList;
      if (spot.near) { delete spot.near.dataset.drop; delete spot.near.dataset.dropAxis; }
      spot = null;
    };
    /** Posição do item sem o deslocamento do arraste. */
    const rectOf = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return el === item ? new DOMRect(r.left - dx, r.top - dy, r.width, r.height) : r;
    };
    function find() {
      const lists = across ? Array.from(document.querySelectorAll<HTMLElement>(`[data-sort-list="${scope}"]`)) : [own];
      const areas = lists.map((l) => l.getBoundingClientRect());
      const i = nearest(areas, x, y);
      const list = lists[i], area = areas[i];
      if (!list || !area || away(area, x, y) > REACH) return null;
      const items = itemsOf(list);
      if (!items.length) return { list, after: false };
      const rects = items.map(rectOf);
      const k = nearest(rects, x, y);
      const near = items[k]!, r = rects[k]!;
      if (near === item) return null;
      const sideways = r.width < area.width * 0.75;
      const after = sideways ? x > r.left + r.width / 2 : y > r.top + r.height / 2;
      return { list, near, after, sideways };
    }
    function update() {
      if (!item.isConnected) { stop(); return; }
      const now = item.getBoundingClientRect();
      dx += x - (startX - origin.left) - now.left;
      dy += y - (startY - origin.top) - now.top;
      item.style.transform = `translate(${dx}px, ${dy}px)`;
      const found = find();
      unmark();
      spot = found;
      if (found) {
        if (found.list !== own) found.list.dataset.dropList = '';
        if (found.near) { found.near.dataset.drop = found.after ? 'after' : 'before'; found.near.dataset.dropAxis = found.sideways ? 'x' : 'y'; }
      }
      const view = scroller === document.documentElement ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect();
      const top = Math.max(view.top, 0), bottom = Math.min(view.bottom, innerHeight);
      const step = y < top + EDGE ? -10 : y > bottom - EDGE ? 10 : 0;
      const next = Math.min(maxScroll, Math.max(0, scroller.scrollTop + step));
      if (step && next !== scroller.scrollTop) {
        scroller.scrollTop = next;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(update);
      }
    }
    function begin() {
      dragging = dragged.current = true;
      item.dataset.dragging = '';
      document.documentElement.dataset.sorting = '';
      getSelection()?.removeAllRanges();
      update();
    }
    function stop() {
      controller.abort();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      unmark();
      item.style.removeProperty('transform');
      delete item.dataset.dragging;
      delete document.documentElement.dataset.sorting;
      cancel.current = null;
    }
    const timer = hold ? window.setTimeout(begin, HOLD_MS) : undefined;
    cancel.current = stop;

    grip.addEventListener('touchmove', (event) => { if (dragging && event.cancelable) event.preventDefault(); }, { ...options, passive: false });
    // Segurar no toque abriria o menu do navegador.
    if (e.pointerType !== 'mouse') window.addEventListener('contextmenu', (event) => event.preventDefault(), options);
    window.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pointer) return;
      x = event.clientX; y = event.clientY;
      if (dragging) { cancelAnimationFrame(frame); update(); return; }
      const far = Math.hypot(x - startX, y - startY);
      if (hold) { if (far > 8) stop(); } else if (far > 4) begin();
    }, options);
    window.addEventListener('pointerup', (event) => {
      if (event.pointerId !== pointer) return;
      const target = dragging ? spot : null;
      stop();
      if (target) commit(item, own, target.list, target.near, target.after, label);
    }, options);
    window.addEventListener('pointercancel', stop, options);
    window.addEventListener('blur', stop, { signal: controller.signal });
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !dragging) return;
      event.preventDefault(); event.stopPropagation();
      stop();
    }, options);
  }

  function step(e: KeyboardEvent<HTMLElement>, label: string, handle: boolean) {
    if (e.target !== e.currentTarget || (!handle && !e.altKey)) return;
    const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const grip = e.currentTarget;
    const { item, list } = partsOf(grip);
    if (!item || !list) return;
    const items = itemsOf(list);
    const near = items[items.indexOf(item) + by];
    if (!near) return;
    commit(item, list, list, near, by > 0, label);
    requestAnimationFrame(() => { grip.focus(); grip.scrollIntoView({ block: 'nearest' }); });
  }

  return {
    list: (id: string) => ({ 'data-sort-list': scope, 'data-sort-id': id }),
    item: (id: string) => ({ 'data-sort-item': scope, 'data-sort-id': id }),
    /** Elemento que se arrasta. `handle`: alça dedicada, sem espera no toque e movida só com as setas; sem ela, o teclado usa Alt+seta. */
    grip: (label: string, handle = false) => ({
      'data-sort-grip': handle ? 'handle' : 'item',
      onPointerDown: (e: PointerEvent<HTMLElement>) => start(e, label, handle),
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => step(e, label, handle),
      onDragStart: (e: { preventDefault(): void }) => e.preventDefault(),
      // Soltar sobre o próprio item não conta como clique.
      onClickCapture: (e: MouseEvent) => { if (dragged.current && e.detail) { e.preventDefault(); e.stopPropagation(); } },
    }),
    move: onMove,
    live: <span role="status" className="sort-live">{notice}</span>,
  };
}
export type Sortable = ReturnType<typeof useSortable>;

/** Alça de reordenação. O S2 só tem a sua dentro das próprias coleções. */
export function SortHandle({ sort, label }: { sort: Sortable; label: string }) {
  return (
    <button type="button" className="sort-handle" aria-label={`Reordenar ${label}`} title="Arraste para mudar a ordem ou use as setas do teclado" {...sort.grip(label, true)}>
      <svg viewBox="0 0 10 16" width="10" height="16" fill="currentColor" aria-hidden="true">{[2, 8, 14].map((y) => [2, 8].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" />))}</svg>
    </button>
  );
}
