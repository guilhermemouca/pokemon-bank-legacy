import { useEffect, useRef, useState } from 'react';
import type { Sprites } from '../../data/catalog';
import type { Family } from '../../domain/families';
import { sexLabel } from '../../domain/families';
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
  if(!families.length) return <p style={{textAlign:'center'}}>{empty}</p>;
  return <div style={{padding:'4px 12px 24px'}}>
    <p style={{fontSize:13,margin:'4px 0 12px'}}>Busque qualquer integrante para ver sua família. As quantidades incluem todos os destinos pendentes da mesma origem, mesmo com filtros. Capturar evoluções diretamente também conta.</p>
    {families.slice(0,limit).map(f=>{
      const done=f.members.filter(m=>m.done).length;
      const gens=[...new Set(f.members.map(m=>m.generation))].sort((a,b)=>a-b);
      return <section key={f.id} aria-label={'Família de '+f.title} style={{marginBottom:14,border:'1px solid color-mix(in srgb,currentColor 18%,transparent)',borderRadius:12,overflow:'hidden'}}>
        <header style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:10,padding:'9px 12px',background:'color-mix(in srgb,currentColor 5%,transparent)'}}>
          <h3 style={{margin:0,fontSize:16}}>{f.title}</h3>
          <span style={{fontSize:12}}>Gen {gens.join(' · ')}</span>
          <span style={{marginInlineStart:'auto',fontSize:13}}>{done}/{f.members.length} obtidos</span>
          <progress aria-label={'Progresso de '+f.title} value={done} max={f.members.length} style={{width:80,height:8,accentColor:'#1b9775'}}/>
        </header>
        {f.plans.map(p=>{
          const cards=p.members.filter(m=>visible.has(m.entry.key));
          if(!cards.length) return null;
          return <div key={p.origin+p.base.key} style={{padding:'10px 12px',borderTop:'1px solid color-mix(in srgb,currentColor 12%,transparent)'}}>
            <PlanLabel plan={p}/>
            {p.note && <p style={{margin:'6px 0',fontSize:13}}>{p.note}</p>}
            <div style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:8}}>
              {cards.map(m=><div key={m.entry.key} style={{width:'clamp(100px, 12vw, 132px)',minWidth:0,flexGrow:1,maxWidth:158}}>
                <EntryCell entry={m.entry} sprites={sprites} spriteIds={spriteIds} selected={selectedKey===m.entry.key} dim={false} compact={false} active onSelect={onSelect}/>
                <div style={{textAlign:'center',fontSize:12,marginTop:4}}><strong>{sexLabel[m.sex]}</strong> · Gen {m.generation}</div>
                {m.parent && m.entry.key!==p.base.key && <div style={{fontSize:12,textAlign:'center'}}>Via {m.parent}</div>}
              </div>)}
            </div>
          </div>;
        })}
      </section>;
    })}
    {limit<families.length && <div ref={ref}><button type="button" onClick={()=>setLimit(n=>n+18)}>Mostrar mais famílias</button></div>}
  </div>;
}
