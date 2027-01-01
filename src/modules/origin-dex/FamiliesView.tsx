import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { Sprites } from '../../data/catalog';
import type { Family } from '../../domain/families';
import { sexLabel } from '../../domain/families';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { Button } from '@react-spectrum/s2/Button';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { FamilyCount, PlanLabel } from './family-context';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { useApp } from '../../app/context';
import { ToastQueue } from '../../app/toasts';
import { undoable } from './mobile';
import { EntryCell } from './EntryCell';

export default function FamiliesView({families, visible, sprites, spriteIds, selectedKey, onSelect, empty}: {
  families:Family[]; visible:Set<string>; sprites:Sprites; spriteIds:ReadonlySet<number>;
  selectedKey:string|null; onSelect:(key:string)=>void; empty:ReactNode;
}) {
  const { store } = useApp();
  const obtain = (f: Family) => {
    const keys = f.members.filter((m) => !m.done).map((m) => m.entry.key);
    const failed = store.applyBulk({ kind: 'state', state: 'obtained' }, keys, `Família ${f.title}: obtidos (${keys.length})`);
    if (failed.length) ToastQueue.negative(`Não foi possível salvar ${failed.length} de ${keys.length}.`);
    else undoable(store, `Família de ${f.title} completa: ${keys.length} marcados.`);
  };
  const [limit,setLimit] = useState(18);
  const ref=useRef<HTMLDivElement>(null);
  const ids=families.map(f=>f.id).join(',');
  useEffect(()=>setLimit(18),[ids]);
  useEffect(()=>{
    const el=ref.current;
    if(!el) return;
    const io=new IntersectionObserver(([record])=>{ if(record?.isIntersecting) setLimit(n=>n+18); },{rootMargin:'450px'});
    io.observe(el);
    return ()=>io.disconnect();
  },[limit,ids]);
  if(!families.length) return empty;
  return <div className={style({ paddingTop: 4, paddingBottom: 24 })}>
    <div className="family-sheets">
    {families.slice(0,limit).map(f=>{
      const done=f.members.filter(m=>m.done).length;
      const hidden = f.members.filter(m => !visible.has(m.entry.key));
      return <section key={f.id} aria-label={'Família de '+f.title} className="family-sheet">
        <header className="family-heading">
          <h3 className={style({ margin: 0, font: 'title' })}>{f.title}</h3>
          <FamilyCount done={done} total={f.members.length}/>
          {f.members.length - done > 1 && <ActionButton size="S" isQuiet aria-label={`Marcar os ${f.members.length - done} que faltam da família de ${f.title}`} onPress={() => obtain(f)}>{`Marcar os ${f.members.length - done}`}</ActionButton>}
        </header>
        {f.plans.map(p=>{
          const cards=p.members.filter(m=>visible.has(m.entry.key));
          if(!cards.length) return null;
          return <div key={p.origin+p.base.key} className={style({ padding: 8 })}>
            <PlanLabel plan={p} single={f.plans.length===1 && p.base.label===f.title}/>
            {p.note && <p className={style({ marginY: 4, font: 'body-sm' })}>{p.note}</p>}
            <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 92px), 1fr))', gap: 8, marginTop: 8 })}>
              {cards.map(m=><div key={m.entry.key} data-family-member="" title={'Geração ' + m.generation} className={style({ minWidth: 0 })}>
                <EntryCell entry={m.entry} sprites={sprites} spriteIds={spriteIds} selected={selectedKey===m.entry.key} dim={false} compact={false} spriteSize={56} active onSelect={onSelect}/>
                {(m.sex !== 'any' || (m.parent && m.entry.key !== p.base.key)) &&
                  <div className={style({ textAlign: 'center', font: 'detail-sm', marginTop: 4, color: 'neutral-subdued' })}>
                    {[m.sex !== 'any' && sexLabel[m.sex], m.parent && m.entry.key !== p.base.key && 'Via ' + m.parent].filter(Boolean).join(' · ')}
                  </div>}
              </div>)}
            </div>
          </div>;
        })}
        {hidden.length > 0 && <details className="family-hidden">
          <summary>{hidden.length === 1 ? '1 membro oculto pelos filtros' : hidden.length + ' membros ocultos pelos filtros'}</summary>
          <ul>{hidden.map(m => <li key={m.entry.key}>
            <span>{m.entry.label}{m.sex !== 'any' && ' · ' + sexLabel[m.sex]} · Gen {m.generation}</span>
            <span>{m.done ? 'Obtido' : 'Falta'}</span>
          </li>)}</ul>
        </details>}
      </section>;
    })}
    </div>
    {limit<families.length && <div ref={ref}><Button variant="secondary" onPress={()=>setLimit(n=>n+18)}>Mostrar mais famílias</Button></div>}
    <Disclosure>
      <DisclosureTitle>Como contar as capturas</DisclosureTitle>
      <DisclosurePanel>O total por origem inclui os membros ocultos pelos filtros. Você também pode capturar as evoluções diretamente.</DisclosurePanel>
    </Disclosure>
  </div>;
}
