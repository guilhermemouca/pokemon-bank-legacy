import { useState } from 'react';
import { useApp } from '../../app/context';
import { useGoal } from '../../app/hooks';
import { ToastQueue } from '../../app/toasts';
import type { BoxEntry } from '../../domain/boxes';
import { MARK_ICON_REVISION } from '../../domain/origin-marks';

export function GigantamaxToggle({entry, active=true, expanded=false, inCard=false}: {entry:BoxEntry; active?:boolean; expanded?:boolean; inCard?:boolean}) {
  const {store} = useApp();
  useGoal(entry.key);
  const [failed, setFailed] = useState(false);
  if (!entry.gigantamaxEligible || entry.alias) return null;
  const on = store.hasGigantamax(entry.key);
  const label = 'Fator Gigantamax de ' + entry.label;
  return <button type="button" data-gmax="" aria-pressed={on} aria-label={label} tabIndex={active?0:-1}
    title={label + (on ? ' · ativo' : ' · inativo')}
    onClick={(event) => {
      event.stopPropagation();
      const result = store.setGigantamax(entry.key, !on);
      if (!result.ok) ToastQueue.negative(result.errors.join('; '));
    }}
    style={inCard ? undefined : {display:'inline-flex', alignItems:'center', justifyContent:'center', gap:4, minWidth:24, minHeight:24,
      cursor:'pointer', padding:expanded?'4px 8px':2, color:on?'#961043':'#555', background:on?'#ffe0ec':'#f4f4f4',
      borderRadius:6, border:on?'2px solid #bd1452':'1px solid #999'}}>
    {failed ? 'G' : <img alt="" width={16} height={16} loading="lazy" onError={()=>setFailed(true)}
      style={{filter:on?'none':'grayscale(1)', opacity:on?1:0.88, imageRendering:'pixelated'}}
      src={'https://raw.githubusercontent.com/msikma/pokesprite/'+MARK_ICON_REVISION+'/misc/special-attribute/gigantamax-icon.png'} />}
    {expanded && ('Gigantamax · ' + (on?'ativo':'inativo'))}
  </button>;
}
