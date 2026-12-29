import { useState } from 'react';
import { ToggleButton, Text } from '@react-spectrum/s2/ToggleButton';
import { useApp } from '../../app/context';
import { useGoal } from '../../app/hooks';
import { ToastQueue } from '../../app/toasts';
import type { BoxEntry } from '../../domain/boxes';
import { cdnUrl } from '../../domain/mirror';
import { MARK_ICON_REVISION } from '../../domain/origin-marks';

export function GigantamaxToggle({entry, active=true, expanded=false, inCard=false}: {entry:BoxEntry; active?:boolean; expanded?:boolean; inCard?:boolean}) {
  const {store} = useApp();
  useGoal(entry.key);
  const [failed, setFailed] = useState(false);
  if (!entry.gigantamaxEligible || entry.alias) return null;
  const on = store.hasGigantamax(entry.key);
  const label = 'Fator Gigantamax de ' + entry.label;
  const toggle = () => {
    const result = store.setGigantamax(entry.key, !on);
    if (!result.ok) ToastQueue.negative(result.errors.join('; '));
  };
  const icon = failed ? <span>G</span> : <img alt="" width={16} height={16} loading="lazy" onError={()=>setFailed(true)}
    style={{filter:on?'none':'grayscale(1)', imageRendering:'pixelated'}}
    src={cdnUrl('https://raw.githubusercontent.com/msikma/pokesprite/'+MARK_ICON_REVISION+'/misc/special-attribute/gigantamax-icon.png')} />;
  if (!inCard) return <ToggleButton size="S" isEmphasized isSelected={on} onChange={toggle} aria-label={label}>
    {expanded ? <Text><span className="gmax-label">{icon}{'Gigantamax · ' + (on?'ativo':'inativo')}</span></Text> : icon}
  </ToggleButton>;
  return <button type="button" data-gmax="" aria-pressed={on} aria-label={label} tabIndex={active?0:-1}
    title={label + (on ? ' · ativo' : ' · inativo')}
    onClick={(event) => { event.stopPropagation(); toggle(); }}>
    {icon}
  </button>;
}
