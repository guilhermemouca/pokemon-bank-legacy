import { formRegionOf, REGIONS, regionalOf } from '../catalog/boxspec';
import {regionOfSpecies, type BoxEntry} from './boxes';
import type { SpeciesEntry } from '../data/catalog';
import { dexTarget } from './dex-target';
import { groupOf } from './origin-equivalence';

export type Sex = 'male'|'female'|'any'|'none';
export type Member = { entry: BoxEntry; sex: Sex; done:boolean; generation:number; depth:number; parent?:string; /** Chave da pré-evolução. */ from?:string };
export type Plan = { base:BoxEntry; origin:string; members:Member[]; count:number; note:string };
export type Family = { id:string; title:string; plans: Plan[]; members:Member[] };
export type FamilyIndex = { families:Family[]; byKey:Map<string,Family>; counters:Map<string,Plan> };
type Species = Pick<SpeciesEntry,'id'|'identifier'|'name'|'generationId'|'evolvesFromId'>;
// Imported PokéAPI genderRate 0, 8 and -1 in breeding.json. Split forms take precedence.
const male = new Set([32,33,34,106,107,128,236,237,313,381,414,475,538,539,627,628,641,642,645,859,860,861,916,1014,1015,1016]);
const female = new Set([29,30,31,113,115,124,238,241,242,314,380,413,416,440,478,488,548,549,629,630,669,670,671,758,761,762,763,856,857,858,868,869,905,957,958,959,1017]);
const none = new Set([81,82,100,101,120,121,132,137,144,145,146,150,151,201,233,243,244,245,249,250,251,292,337,338,343,344,374,375,376,377,378,379,382,383,384,385,386,436,437,462,474,479,480,481,482,483,484,486,487,489,490,491,492,493,494,599,600,601,615,622,623,638,639,640,643,644,646,647,648,649,703,716,717,718,719,720,721,772,773,774,781,785,786,787,788,789,790,791,792,793,794,795,796,797,798,799,800,801,802,803,804,805,806,807,808,809,854,855,870,880,881,882,883,888,889,890,893,894,895,896,897,898,924,925,984,985,986,987,988,989,990,991,992,993,994,995,999,1000,1001,1002,1003,1004,1005,1006,1007,1008,1009,1010,1012,1013,1020,1021,1022,1023,1025]);
const regional:Record<number,string> = {862:'galar',863:'galar',864:'galar',865:'galar',867:'galar',902:'white-striped',903:'hisui',904:'hisui',980:'paldea',866:'galar'};
const shared:Record<string,string> = {
  'raichu/alola':'pikachu','exeggutor/alola':'exeggcute','marowak/alola':'cubone',
  'weezing/galar':'koffing','mr-mime/galar':'mime-jr','typhlosion/hisui':'quilava',
  'samurott/hisui':'dewott','lilligant/hisui':'petilil','braviary/hisui':'rufflet',
  'sliggoo/hisui':'goomy','avalugg/hisui':'bergmite','decidueye/hisui':'dartrix',
  'dudunsparce/three-segment':'dunsparce','maushold/family-of-three':'tandemaus',
  'lycanroc/midnight':'rockruff','urshifu/rapid-strike':'kubfu','toxtricity/low-key':'toxel',
  'sinistcha/masterpiece':'poltchageist/artisan',
};
export const familyHints:Record<string,string> = {
  wurmple:'A ramificação de Wurmple não é livre. Pode ser preciso capturar mais exemplares.',
  nincada:'Ninjask e Shedinja podem vir da mesma evolução. Reserve espaço na equipe e uma Poké Bola.',
  dunsparce:'A quantidade de segmentos varia. Pode ser preciso tentar mais vezes.',
  tandemaus:'A família de três não é garantida. O total indica os destinos desejados.',
  burmy:'Confira o manto antes de evoluir as fêmeas para Wormadam.',
  toxel:'A natureza de Toxel determina a forma de Toxtricity.',
  rockruff:'A forma Dusk exige Rockruff com Own Tempo.',
  tyrogue:'Confira a relação entre Ataque e Defesa antes de evoluir.',
};
export function familyGeneration(e:BoxEntry, fallback:number) {
  const region=formRegionOf(e.speciesIdentifier,e.formKey);
  return REGIONS.find(r=>r.id===region)?.generation ?? fallback;
}
export function buildFamilies(species:Species[], entries:BoxEntry[], obtained:(key:string)=>boolean, desired:(key:string)=>string|undefined): FamilyIndex {
  const byId = new Map(species.map(s=>[s.id,s]));
  const lookup = new Map(entries.map(e=>[e.key,e]));
  const result:FamilyIndex = {families:[], byKey:new Map(), counters:new Map()};
  const roots = new Map<string,Family>();
  const splitSpecies = new Set(entries.filter(e=>regionalOf(e.formKey)).map(e=>e.speciesId));
  const generation=(e:BoxEntry)=>familyGeneration(e,byId.get(e.speciesId)!.generationId);
  // The displayed family and its capture plan must follow the same form-specific edges.
  const previous = (node:BoxEntry) => {
    if (node.key==='ursaluna/bloodmoon' || node.key==='greninja/battle-bond' || node.formKey.endsWith('-cap')) return;
    const parent=byId.get(byId.get(node.speciesId)?.evolvesFromId ?? 0);
    if (!parent) return;
    const suffix=regional[node.speciesId] ?? (node.formKey==='galar-standard'?'galar':node.formKey);
    return lookup.get(shared[node.key] ?? parent.identifier+(suffix?'/'+suffix:''));
  };
  const plans = new Map<string,Plan>();
  for (const e of lookup.values()) {
    const sp = byId.get(e.speciesId);
    if (!sp) continue;
    const target=groupOf(desired(e.key) ?? dexTarget(e));
    let base = e.kind==='female' ? lookup.get(e.speciesIdentifier) ?? e : e;
    const parent=previous(base);
    let root=base, depth=0;
    while(depth<10) {
      const up=previous(root);
      if(!up) break;
      root=up; depth++;
    }
    // Do not split purely cosmetic collections (e.g. the Unown alphabet).
    const separate=regionalOf(root.formKey) || root.key==='basculin/white-striped' ||
      root.key==='ursaluna/bloodmoon' || root.key==='greninja/battle-bond' || root.formKey.endsWith('-cap');
    const familyKey=separate ? root.key : root.speciesIdentifier;
    const region=REGIONS.find(r=>r.id===regionOfSpecies(root.speciesId));
    const title=separate ? root.label : byId.get(root.speciesId)!.name+
      (splitSpecies.has(root.speciesId) && region ? ' ('+region.name+')' : '');
    const family:Family=roots.get(familyKey) ?? {id:familyKey,title,plans:[],members:[]};
    roots.set(familyKey,family);
    const sex:Sex = e.kind==='female' ? 'female' : e.kind==='species' && lookup.has(e.key+'/female') ? 'male'
      : female.has(sp.id) ? 'female' : male.has(sp.id) ? 'male' : none.has(sp.id) ? 'none':'any';
    const member:Member={entry:e,sex,done:obtained(e.key),generation:generation(e),depth,parent:parent?.label,from:parent?.key};
    // A later baby cannot be the source of an earlier-origin parent.
    for (let i=0;i<10;i++) {
      const next=previous(base);
      if (!next || (target.generation && generation(next)>target.generation && generation(next)>generation(base))) break;
      base=next;
    }
    const id=base.key+'|'+target.id;
    let plan=plans.get(id);
    if(!plan) {
      plan={base,origin:target.id,members:[],count:0,note:familyHints[base.speciesIdentifier] ?? ''};
      plans.set(id,plan);family.plans.push(plan);
    }
    plan.members.push(member);
    family.members.push(member);result.byKey.set(e.key,family);
    if(!member.done) plan.count++;
  }
  const compare=(a:Member,b:Member)=>a.depth-b.depth || a.entry.speciesId-b.entry.speciesId || a.entry.key.localeCompare(b.entry.key);
  for(const family of roots.values()) {
    family.plans.sort((a,b)=>a.base.speciesId-b.base.speciesId || a.base.key.localeCompare(b.base.key));
    family.members.sort(compare);
    for(const p of family.plans) {
      p.members.sort(compare);
      const simplePair=splitSpecies.has(p.base.speciesId) && family.members.length===2 &&
        family.members.every(m=>m.generation===generation(p.base)) &&
        family.members.some(m=>m.entry.speciesId!==p.base.speciesId);
      if(!simplePair && p.count>1 && p.origin===groupOf(desired(p.base.key) ?? dexTarget(p.base)).id) result.counters.set(p.base.key,p);
    }
  }
  result.families=[...roots.values()].sort((a,b)=>Math.min(...a.members.map(m=>m.entry.speciesId))-Math.min(...b.members.map(m=>m.entry.speciesId)));
  return result;
}
export const sexLabel = {male:'♂',female:'♀',any:'qualquer',none:'sem gênero'};
/** Evoluções que ainda faltam, exigem um sexo e podem vir de um exemplar deste objetivo. */
export function sexNeeds(index:FamilyIndex, key:string, wanted:(key:string)=>boolean): Member[] {
  const members=index.byKey.get(key)?.members ?? [];
  const self=members.find(m=>m.entry.key===key);
  if(!self) return [];
  const baseOf=(m:Member)=>m.entry.kind==='female' ? m.entry.speciesIdentifier : m.entry.key;
  const line=new Set([baseOf(self)]);
  // Os membros vêm ordenados por etapa: a pré-evolução sempre aparece antes.
  return members.filter(m=>{
    if(!m.from || !line.has(m.from)) return false;
    line.add(baseOf(m));
    return !m.done && (m.sex==='male' || m.sex==='female') && (self.sex==='any' || self.sex===m.sex) && wanted(m.entry.key);
  });
}
/** Um nome por espécie com os sexos que faltam: `Staravia ♂ ♀`. */
export function needNames(needs:readonly Member[]) {
  const names=new Map<string,Sex[]>();
  for(const m of needs) {
    const name=m.entry.label.replace(/ \(fêmea\)$/,'');
    names.set(name,[...(names.get(name) ?? []),m.sex]);
  }
  return [...names].map(([name,sexes])=>({name,sexes}));
}
export function breakdown(p:Plan) {
  return (['male','female','any','none'] as const).flatMap(s=>{
    const n=p.members.filter(m=>!m.done && m.sex===s).length;
    return n ? [n+' '+sexLabel[s]] : [];
  }).join(' · ');
}
