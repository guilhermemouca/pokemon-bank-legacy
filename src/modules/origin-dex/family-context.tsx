import { createContext, useContext } from 'react';
import { breakdown, type FamilyIndex, type Plan } from '../../domain/families';
import { groupOf } from '../../domain/origin-equivalence';
export const FamilyContext = createContext<FamilyIndex|null>(null);
export const useFamily = ()=>useContext(FamilyContext);
export function FamilyCount({done,total}:{done:number;total:number}) {
  const complete = total > 0 && done === total;
  return <span className="family-count">
    <span>{complete && <span aria-hidden="true">✓ </span>}{done}/{total} {done === 1 ? 'obtido' : 'obtidos'}</span>
    <span aria-hidden="true" className="count-track"><span style={{width: (total ? 100 * done / total : 0) + '%'}} /></span>
  </span>;
}
export function PlanLabel({plan:p, single=false}:{plan:Plan;single?:boolean}) {
  const detail = p.members.some(m => !m.done && m.sex !== 'any') ? ' · ' + breakdown(p) : '';
  return <div className="family-plan">
    {!single && <strong>{p.base.label}</strong>}
    <span>{groupOf(p.origin).label}</span>
    {!single && p.count > 0 && <span>{p.count===1?'Falta ':'Faltam '}{p.count}{detail}</span>}
    {single && detail && <span>{breakdown(p)}</span>}
  </div>;
}
export function FamilySummary({id,onSelect}:{id:string;onSelect:(key:string)=>void}) {
  const f=useFamily()?.byKey.get(id);
  if(!f || f.members.length<2) return null;
  const current=f.plans.find(p=>p.members.some(m=>m.entry.key===id))!;
  return <section aria-label="Plano da família" style={{border:'1px solid color-mix(in srgb,currentColor 20%,transparent)',padding:10,borderRadius:10}}>
    <PlanLabel plan={current}/>
    <details style={{marginTop:6}}>
      <summary style={{cursor:'pointer',fontSize:13}}>Família completa · <FamilyCount done={f.members.filter(m=>m.done).length} total={f.members.length}/></summary>
      {f.plans.map(p=><div style={{marginTop:10}} key={p.base.key+p.origin}>
        {p!==current && <PlanLabel plan={p}/>}
        {p.members.map(m=><button type="button" key={m.entry.key} disabled={m.entry.key===id}
          style={{display:'block',width:'100%',color:'inherit',background:m.entry.key===id?'color-mix(in srgb,currentColor 9%,transparent)':'transparent',border:0,borderRadius:4,textAlign:'left',padding:'6px 4px',cursor:m.entry.key===id?'default':'pointer'}}
          onClick={()=>onSelect(m.entry.key)}>{m.done?'✓':'○'} {m.entry.label} {m.sex==='male'?'♂':m.sex==='female'?'♀':''} · Gen {m.generation}</button>)}
        {p.note && <p>{p.note}</p>}
      </div>)}
    </details>
  </section>;
}
