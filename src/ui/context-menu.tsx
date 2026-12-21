import { useSyncExternalStore, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Menu, MenuItem, MenuTrigger } from '@react-spectrum/s2/Menu';
import './context-menu.css';

export interface ContextAction { id: string; label: string; run: () => void }
type Open = { x: number; y: number; title: string; actions: ContextAction[]; origin: HTMLElement | null } | null;

let current: Open = null;
const listeners = new Set<() => void>();
const set = (next: Open) => { current = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

const HOLD_MS = 500;
const SLOP = 10;

/**
 * Botão direito (e tecla de menu / Shift+F10) ou toque longo. O iOS não dispara `contextmenu` no toque, por isso há um
 * temporizador próprio. Depois de abrir, o toque em curso é cancelado para não acionar também o clique do item.
 */
export function contextActions(title: string, actions: () => ContextAction[]) {
  const open = (target: HTMLElement, x: number, y: number) => set({ x, y, title, actions: actions(), origin: target });
  return {
    'data-context': '',
    onContextMenu(e: ReactMouseEvent<HTMLElement>) {
      e.preventDefault(); e.stopPropagation();
      if (current) return;
      const r = e.currentTarget.getBoundingClientRect();
      const keyboard = !e.clientX && !e.clientY;
      open(e.target as HTMLElement, keyboard ? r.left + r.width / 2 : e.clientX, keyboard ? r.top + r.height / 2 : e.clientY);
    },
    onPointerDownCapture(e: ReactPointerEvent<HTMLElement>) {
      if (e.pointerType === 'mouse' || !e.isPrimary) return;
      const target = e.target as HTMLElement;
      const { clientX: x, clientY: y, pointerId, pointerType } = e;
      const abort = new AbortController();
      const stop = () => { window.clearTimeout(timer); abort.abort(); };
      const options = { capture: true, signal: abort.signal };
      const timer = window.setTimeout(() => {
        abort.abort();
        // Engole o clique que o navegador gera ao soltar o dedo.
        const swallow = (ev: Event) => { ev.preventDefault(); ev.stopPropagation(); };
        window.addEventListener('click', swallow, { capture: true });
        const release = () => window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 50);
        window.addEventListener('pointerup', release, { capture: true, once: true });
        window.addEventListener('pointercancel', release, { capture: true, once: true });
        target.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId, pointerType }));
        if (!current) open(target, x, y);
      }, HOLD_MS);
      window.addEventListener('pointermove', (ev) => { if (Math.hypot(ev.clientX - x, ev.clientY - y) > SLOP) stop(); }, options);
      window.addEventListener('pointerup', stop, options);
      window.addEventListener('pointercancel', stop, options);
      window.addEventListener('scroll', stop, options);
    },
  };
}

/** Um único menu para o app inteiro, ancorado no ponto do clique. */
export function ContextMenuHost() {
  const state = useSyncExternalStore(subscribe, () => current);
  if (!state) return null;
  const close = () => {
    set(null);
    requestAnimationFrame(() => { if (state.origin?.isConnected && document.activeElement === document.body) state.origin.focus(); });
  };
  return <div className="context-anchor" style={{ left: state.x, top: state.y }}>
    <MenuTrigger isOpen onOpenChange={(v) => { if (!v) close(); }}>
      <ActionButton aria-label={`Ações de ${state.title}`}> </ActionButton>
      <Menu aria-label={`Ações de ${state.title}`} onAction={(id) => { const action = state.actions.find((a) => a.id === id); close(); action?.run(); }}>
        {state.actions.map((a) => <MenuItem key={a.id} id={a.id}>{a.label}</MenuItem>)}
      </Menu>
    </MenuTrigger>
  </div>;
}
