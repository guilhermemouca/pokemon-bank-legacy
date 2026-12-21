import { useId, useRef, useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { areaAccess, directions } from '../../domain/area-links';
import type { AreaStop } from '../../domain/area-stops';
import { Chance, Method } from '../../ui/Encounter';

export interface Spawn { id: string; key: string; name: string; wanted: boolean; method: string; rest: string; chance: number | null }

export function AreaHelp({ stop, game, spawns, when, onSelect }: { stop: AreaStop; game: string; spawns: () => Spawn[]; when: string; onSelect: (key: string) => void }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const pinned = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const cancel = () => window.clearTimeout(timer.current);
  function close() {
    cancel();
    pinned.current = false;
    setOpen(false);
  }
  function leave() {
    cancel();
    if (!pinned.current) timer.current = window.setTimeout(close, 180);
  }
  useLayoutEffect(() => {
    if (!open) return;
    const anchor = button.current!;
    const card = popup.current!;
    const theme = getComputedStyle(anchor);
    card.style.color = theme.color;
    card.style.fontFamily = getComputedStyle(anchor.parentElement ?? anchor).fontFamily;
    card.style.backgroundColor = theme.getPropertyValue('--surface') || 'Canvas';
    function position() {
      const rect = anchor.getBoundingClientRect();
      const width = card.offsetWidth;
      const height = card.offsetHeight;
      card.style.left = Math.max(8, Math.min(innerWidth - width - 8, rect.left + rect.width / 2 - width / 2)) + 'px';
      card.style.top = Math.max(8, rect.top > height + 12 ? rect.top - height - 6 :
        Math.min(innerHeight - height - 8, rect.bottom + 6)) + 'px';
    }
    function outside(e: Event) {
      if (!anchor.contains(e.target as Node) && !card.contains(e.target as Node)) close();
    }
    function escape(e: KeyboardEvent) { if (e.key === 'Escape') close(); }
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      cancel();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open, stop.name, game]);
  const note = areaAccess(stop.slug ?? '', game);
  const [n,w,e,s] = directions(stop.slug ?? '', game) ?? [];
  const list = open ? spawns() : [];
  const inside = (node: EventTarget | null) => !!node && (button.current?.contains(node as Node) || popup.current?.contains(node as Node));
  return <>
    <button ref={button} type="button" aria-label={'Onde fica ' + stop.name + '?'}
      aria-expanded={open} aria-controls={open ? id : undefined} aria-describedby={open ? id : undefined}
      onPointerEnter={event => { if (event.pointerType === 'mouse') { cancel(); setOpen(true); } }}
      onPointerLeave={leave} onBlur={event => { if (event.relatedTarget && !inside(event.relatedTarget)) close(); }}
      onClick={() => { if (pinned.current) close(); else { cancel(); pinned.current = true; setOpen(true); } }}
      className="area-help">?</button>
    {open && createPortal(<div className="area-location" role="dialog" aria-label={'Sobre ' + stop.name} tabIndex={-1} id={id} ref={popup} onPointerEnter={cancel} onPointerLeave={leave}
      onBlur={event => { if (event.relatedTarget && !inside(event.relatedTarget)) close(); }}
      style={{position:'fixed',zIndex:10000,width:'min(410px, calc(100vw - 24px))',maxHeight:'min(70dvh, 560px)',overflow:'auto',
        boxSizing:'border-box',background:'Canvas',color:'CanvasText',border:'1px solid color-mix(in srgb,currentColor 26%,transparent)',borderRadius:12,
        padding:14,boxShadow:'0 6px 24px #0003',font:'14px/1.5 system-ui',textAlign:'center'}}>
      <div className="area-popup-head"><strong>{stop.region ?? 'Região não catalogada'}</strong>
        <button type="button" aria-label="Fechar" onClick={() => { close(); button.current?.focus(); }}>×</button></div>
      <div className="area-compass">
        {n && <div className="north"><b>↑ Norte</b>{n}</div>}
        {w && <div className="west"><b>← Oeste</b>{w}</div>}
        <strong>{stop.name}</strong>
        {e && <div className="east"><b>Leste →</b>{e}</div>}
        {s && <div className="south"><b>↓ Sul</b>{s}</div>}
      </div>
      {note && <div style={{marginTop:8}}>{note}</div>}
      {!note && !n && !s && !w && !e && <div>Conexões ainda não catalogadas.</div>}
      <h4>Todos os encontros{when && ' · ' + when}</h4>
      <ul className="area-spawns">
        {list.map(row => <li key={row.id}>
          <button type="button" onClick={() => { close(); onSelect(row.key); }}>{row.name}{row.wanted && <small>alvo</small>}</button>
          {row.method === 'Fixo' ? <span /> : <Chance value={row.chance} />}
          <span><Method method={row.method} />{row.rest && ' · ' + row.rest}</span>
        </li>)}
      </ul>
    </div>, document.body)}
  </>;
}
