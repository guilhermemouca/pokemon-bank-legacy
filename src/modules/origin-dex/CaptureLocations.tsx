import { EditionIcon } from '../../ui/Edition';
import { useMemo, useState } from 'react';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { levelText } from '../../data/origins-view';
import { Chance, Method } from '../../ui/Encounter';
import { methodName, rankSpots, type Spot } from '../../domain/rank-spots';
import { conditionText, placeName } from '../../domain/condition-text';
import type { GuideEntry } from '../../domain/guide';

const pref = 'pbl-capture-games-off-v1';
/** Jogos desligados no guia, lembrados neste aparelho. */
export function readOff(): Set<string> {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(pref) ?? '[]');
    if (Array.isArray(list)) return new Set(list.filter(x => typeof x === 'string'));
  } catch { /* Armazenamento indisponível. */ }
  return new Set();
}
const stack = style({display:'flex',flexDirection:'column',gap:8,minWidth:0});
const row = style({display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'});
const muted = style({font:'body-sm',color:'neutral-subdued',margin:0});
export function CaptureLocations({spots, label, target, hideChance, showRoute}: {
  spots: Spot[]; label:(id:string)=>string; target:string; hideChance:boolean; showRoute:(entry:GuideEntry)=>void;
}) {
  const [off,setOff] = useState(readOff);
  const [query,setQuery] = useState('');
  const [all,setAll] = useState(false);
  const games = useMemo(()=>[...new Set(spots.map(s=>s.entry.start))], [spots]);
  const results = useMemo(()=>rankSpots(spots,off,query,hideChance),[spots,off,query,hideChance]);
  function update(next:Set<string>) {
    setOff(next); setAll(false);
    try { localStorage.setItem(pref,JSON.stringify([...next])); window.dispatchEvent(new Event('pbl-progress-written')); } catch { /* Mantém a seleção nesta tela. */ }
  }
  const count = games.filter(g=>!off.has(g)).length;
  return <section aria-label="Locais de captura" className={stack}>
    <div className={row} style={{justifyContent:'space-between'}}>
      <h4 className={style({font:'title-sm',margin:0})}>Locais de captura · {target}</h4>
      <span className={muted} aria-live="polite">{results.length} encontros</span>
    </div>
    <p className={muted}>{hideChance ? 'Encontros da espécie, sem estimativa por sexo.' : 'Maior chance de aparição primeiro. Em caso de empate, menos etapas.'}</p>
    <div className={row} role="group" aria-label="Jogos de captura">
      {games.map(g=><Checkbox size="S" key={g} isSelected={!off.has(g)} onChange={on=>{
        const next = new Set(off);
        if (on) next.delete(g); else next.add(g);
        update(next);
      }}><EditionIcon id={g} name={label(g)} />{label(g)}</Checkbox>)}
    </div>
    <div className={row}>
      <ActionButton size="S" isDisabled={count===games.length} onPress={()=>update(new Set([...off].filter(g=>!games.includes(g))))}>Todos</ActionButton>
      <ActionButton size="S" isDisabled={!count} onPress={()=>update(new Set([...off,...games]))}>Nenhum</ActionButton>
      <SearchField aria-label="Buscar local de captura" placeholder="Local ou condição" value={query} onChange={q=>{setQuery(q);setAll(false);}} styles={style({width:170})}/>
    </div>
    {!count ? <p className={muted}>Ative um jogo de captura para comparar locais.</p> : !results.length ? <p className={muted}>Nenhum local corresponde à busca.</p> : null}
    <ol style={{listStyle:'none',margin:0,padding:0}}>
      {(all ? results : results.slice(0,8)).map(({entry:e,line:l})=>
        <li key={e.id+'|'+l.id} style={{borderTop:'1px solid color-mix(in srgb,currentColor 15%,transparent)',paddingBlock:9}}>
          <div style={{display:'grid',gridTemplateColumns:'1fr auto',gap:8}}>
            <strong>{placeName(l.location, l.area)}</strong>
            {!hideChance && <span><Chance value={l.chance} /></span>}
          </div>
          <div className={row} style={{justifyContent:'space-between'}}>
            <span><EditionIcon id={e.start} name={label(e.start)} />{label(e.start)} · <Method method={methodName[l.method] ?? l.method} /> · Nv. {levelText(l)}</span>
            <ActionButton size="S" isQuiet aria-label={'Ver rota de '+l.location+' em '+label(e.start)} onPress={()=>showRoute(e)}>
              {e.methodIds.includes('amethod:time-capsule')?'Time Capsule →':e.directness==='direct'?'Direta →':'Indireta →'}
            </ActionButton>
          </div>
          {l.conditions.length>0 && <p className={muted}>{l.conditions.map(conditionText).join(' · ')}</p>}
          {e.routeStatus!=='rule-backed' && <p className={muted}>Transferência a verificar</p>}
        </li>)}
    </ol>
    {results.length>8 && <ActionButton onPress={()=>setAll(!all)}>{all?'Mostrar só os 8 primeiros':'Ver todos os encontros ('+results.length+')'}</ActionButton>}
  </section>;
}
