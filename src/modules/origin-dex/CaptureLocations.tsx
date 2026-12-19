import { useMemo, useState } from 'react';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { levelText } from '../../data/origins-view';
import { times, methodName, rankSpots, type Spot } from '../../domain/rank-spots';
import type { GuideEntry } from '../../domain/guide';

const gameColors:Record<string,string>={
  red:'#b82029',blue:'#2558ac',yellow:'#e6b819',gold:'#c28d13',silver:'#929dab',crystal:'#26afc7',
  ruby:'#ac2347',sapphire:'#274da1',emerald:'#0e9860',firered:'#eb5420',leafgreen:'#62b22d',
  diamond:'#81acdd',pearl:'#de90b2',platinum:'#818793',heartgold:'#c49428',soulsilver:'#8695b1',
  black:'#31303a',white:'#f4f4f6','black-2':'#263259','white-2':'#fadfdf',x:'#2457ac',y:'#b81f3b',
  'omega-ruby':'#ce3326','alpha-sapphire':'#284ca6',sun:'#fa8527',moon:'#634d9b','ultra-sun':'#ee681b','ultra-moon':'#543584',
  'lets-go-pikachu':'#f4c429','lets-go-eevee':'#b47842',sword:'#1896ce',shield:'#da2366',
  'brilliant-diamond':'#63aedd','shining-pearl':'#eaa3c4','legends-arceus':'#628481',scarlet:'#be3224',violet:'#8233aa',
};
function GameTag({id,name}:{id:string;name:string}){
  const color=gameColors[id.split(':')[1]?.replace(/-vc$/,'') ?? ''] ?? '#82919d';
  return <span style={{display:'inline-flex',alignItems:'center',gap:5,padding:'1px 5px',borderRadius:4,background:'color-mix(in srgb,'+color+' 13%,transparent)'}}>
    <span aria-hidden="true" style={{width:9,height:9,borderRadius:3,background:color,boxShadow:'0 0 0 1px color-mix(in srgb,currentColor 35%,transparent)'}}/>{name}
  </span>;
}
const pref = 'pbl-capture-games-off-v1';
function readOff(): Set<string> {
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
      }}><GameTag id={g} name={label(g)}/></Checkbox>)}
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
            <strong>{l.location}{l.area ? ' · '+l.area : ''}</strong>
            {!hideChance && <strong style={{fontVariantNumeric:'tabular-nums'}}>{l.chance===null?'—':l.chance+'%'}</strong>}
          </div>
          <div className={row} style={{justifyContent:'space-between'}}>
            <span><GameTag id={e.start} name={label(e.start)}/> · {methodName[l.method] ?? l.method} · Nv. {levelText(l)}</span>
            <ActionButton size="S" isQuiet aria-label={'Ver rota de '+l.location+' em '+label(e.start)} onPress={()=>showRoute(e)}>
              {e.methodIds.includes('amethod:time-capsule')?'Time Capsule →':e.directness==='direct'?'Direta →':'Indireta →'}
            </ActionButton>
          </div>
          {l.conditions.length>0 && <p className={muted}>{l.conditions.map(c=>times[c] ?? c).join(' · ')}</p>}
          {e.routeStatus!=='rule-backed' && <p className={muted}>Transferência a verificar</p>}
        </li>)}
    </ol>
    {results.length>8 && <ActionButton onPress={()=>setAll(!all)}>{all?'Mostrar só os 8 primeiros':'Ver todos os encontros ('+results.length+')'}</ActionButton>}
  </section>;
}
