import { useId, useRef, useState, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { areaAccess, directions } from '../../domain/area-links';
import type { AreaStop } from '../../domain/area-stops';

export function AreaHelp({ stop, game }: { stop: AreaStop; game: string }) {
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
  return <>
    <button ref={button} type="button" aria-label={'Onde fica ' + stop.name + '?'}
      aria-expanded={open} aria-controls={open ? id : undefined} aria-describedby={open ? id : undefined}
      onPointerEnter={event => { if (event.pointerType === 'mouse') { cancel(); setOpen(true); } }}
      onPointerLeave={leave} onFocus={() => { cancel(); setOpen(true); }} onBlur={close}
      onClick={() => { if (pinned.current) close(); else { cancel(); pinned.current = true; setOpen(true); } }}
      style={{width:40,height:40,borderRadius:'50%',color:'inherit',background:'transparent',border:'1px solid currentColor',cursor:'pointer',fontSize:16,fontWeight:600}}>?</button>
    {open && createPortal(<div className="area-location" role="tooltip" id={id} ref={popup} onPointerEnter={cancel} onPointerLeave={leave}
      style={{position:'fixed',zIndex:10000,width:'min(410px, calc(100vw - 24px))',maxHeight:'calc(100dvh - 16px)',overflow:'auto',
        boxSizing:'border-box',background:'Canvas',color:'CanvasText',border:'1px solid color-mix(in srgb,currentColor 26%,transparent)',borderRadius:12,
        padding:14,boxShadow:'0 6px 24px #0003',font:'14px/1.5 system-ui',textAlign:'center'}}>
      <strong>{stop.region ?? 'Região não catalogada'}</strong>
      <div className="area-compass">
        {n && <div className="north"><b>↑ Norte</b>{n}</div>}
        {w && <div className="west"><b>← Oeste</b>{w}</div>}
        <strong>{stop.name}</strong>
        {e && <div className="east"><b>Leste →</b>{e}</div>}
        {s && <div className="south"><b>↓ Sul</b>{s}</div>}
      </div>
      {note && <div style={{marginTop:8}}>{note}</div>}
      {!note && !n && !s && !w && !e && <div>Conexões ainda não catalogadas.</div>}
    </div>, document.body)}
  </>;
}
