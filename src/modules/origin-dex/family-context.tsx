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
