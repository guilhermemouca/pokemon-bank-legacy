import { isWildMethod, normalizeText, type EncounterLine } from '../data/origins-view';
import { conditionText } from './condition-text';
import type { GuideEntry } from './guide';

export const methodName: Record<string,string> = {Walk:'A pé',Surf:'Surfe','Old Rod':'Vara velha','Good Rod':'Vara boa','Super Rod':'Supervara', 'Headbutt':'Cabeçada','Headbutt Low':'Cabeçada (baixa)','Headbutt Normal':'Cabeçada (normal)','Headbutt High':'Cabeçada (alta)','Static':'Fixo'};
export const times: Record<string,string> = {'Time Night':'Noite','Time Morning':'Manhã','Time Day':'Dia','Other Virtual Console':'Só no Virtual Console'};
export type Spot = { entry: GuideEntry; line: EncounterLine };
export function canRank(e: GuideEntry) {
  return !e.historical && e.routeStatus !== 'blocked' && e.best.verdict !== 'denied'
    && !['impossible','event-ended'].includes(e.availability)
    && (e.acquisition === 'encounter' || (e.acquisition === 'complementary' && e.best.methods.every(m => m === 'wild')));
}

/** A linha já agrega slots de um mesmo contexto. Nunca some jogos ou condições. */
export function rankSpots(spots: Spot[], off: ReadonlySet<string>, query: string, hideChance=false) {
  const q = normalizeText(query);
  return spots.filter(({entry:e,line:l}) => canRank(e) && isWildMethod(l.method) && !off.has(e.start)
    && (!q || normalizeText([l.location,l.area,l.method,methodName[l.method],...l.conditions,...l.conditions.map(conditionText)].join(' ')).includes(q)))
    .sort((a,b) => (hideChance ? 0 : (b.line.chance ?? -1) - (a.line.chance ?? -1))
      || a.entry.steps - b.entry.steps || a.line.location.localeCompare(b.line.location)
      || a.entry.start.localeCompare(b.entry.start) || a.line.minLevel - b.line.minLevel);
}
