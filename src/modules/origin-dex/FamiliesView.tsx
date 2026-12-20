import { useEffect, useRef, useState } from 'react';
import type { Sprites } from '../../data/catalog';
import type { Family } from '../../domain/families';
import { sexLabel } from '../../domain/families';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { Button } from '@react-spectrum/s2/Button';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { PlanLabel } from './family-context';
import { EntryCell } from './EntryCell';

export default function FamiliesView({families, visible, sprites, spriteIds, selectedKey, onSelect, empty}: {
  families:Family[]; visible:Set<string>; sprites:Sprites; spriteIds:ReadonlySet<number>;
  selectedKey:string|null; onSelect:(key:string)=>void; empty:string;
}) {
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
  if(!families.length) return <p className={style({ textAlign: 'center' })}>{empty}</p>;
  return <div className={style({ paddingX: 8, paddingTop: 4, paddingBottom: 24 })}>
    {families.slice(0,limit).map(f=>{
      const done=f.members.filter(m=>m.done).length;
      return <section key={f.id} aria-label={'Família de '+f.title} className={style({ marginBottom: 12, borderWidth: 1, borderStyle: 'solid', borderColor: 'gray-200', borderRadius: 'lg', overflow: 'hidden' })}>
        <header className={style({ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: 8, backgroundColor: 'layer-1' })}>
          <h3 className={style({ margin: 0, font: 'title' })}>{f.title}</h3>
          <span className={style({ marginStart: 'auto', font: 'body-sm', color: 'neutral-subdued' })}>{done}/{f.members.length} obtidos</span>
        </header>
        {f.plans.map(p=>{
          const cards=p.members.filter(m=>visible.has(m.entry.key));
          if(!cards.length) return null;
          return <div key={p.origin+p.base.key} className={style({ padding: 8 })}>
            <PlanLabel plan={p}/>
            {p.note && <p className={style({ marginY: 4, font: 'body-sm' })}>{p.note}</p>}
            <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 8, marginTop: 8 })}>
              {cards.map(m=><div key={m.entry.key} title={'Geração ' + m.generation} className={style({ minWidth: 0 })}>
                <EntryCell entry={m.entry} sprites={sprites} spriteIds={spriteIds} selected={selectedKey===m.entry.key} dim={false} compact={false} spriteSize={56} active onSelect={onSelect}/>
                {(m.sex !== 'any' || (m.parent && m.entry.key !== p.base.key)) &&
                  <div className={style({ textAlign: 'center', font: 'detail-sm', marginTop: 4, color: 'neutral-subdued' })}>
                    {m.sex !== 'any' && sexLabel[m.sex]} {m.parent && m.entry.key !== p.base.key && 'Via ' + m.parent}
                  </div>}
              </div>)}
            </div>
          </div>;
        })}
      </section>;
    })}
    {limit<families.length && <div ref={ref}><Button variant="secondary" onPress={()=>setLimit(n=>n+18)}>Mostrar mais famílias</Button></div>}
    <Disclosure>
      <DisclosureTitle>Como contar as capturas</DisclosureTitle>
      <DisclosurePanel>O total por origem inclui os membros ocultos pelos filtros. Você também pode capturar as evoluções diretamente.</DisclosurePanel>
    </Disclosure>
  </div>;
}
