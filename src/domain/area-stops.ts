import { isWildMethod, normalizeText, type EncounterLine } from '../data/origins-view';
import { times, methodName } from './rank-spots';

// Faixas de encontros das gerações II e IV, fontes em docs/DATA_SOURCES.md.
export function encounterPeriod(hour: number, generation: number) {
  if (hour < 4 || hour >= (generation === 2 ? 18 : 20)) return 'Time Night';
  return hour < 10 ? 'Time Morning' : 'Time Day';
}

const windows: Record<string, [number, number]> = {
  'Time Minute 00 To 19': [0, 19],
  'Time Minute 20 To 39': [20, 39],
  'Time Minute 40 To 59': [40, 59],
  'Time 04 00 To 19 59': [4, 19],
  'Time 20 00 To 21 59': [20, 21],
  'Time 21 00 To 03 59': [21, 3],
};

function conditionLabel(condition: string) {
  if (condition === 'Swarm Yes') return 'Com surto';
  if (condition === 'Swarm No') return 'Sem surto';
  const range = windows[condition];
  if (!range) return times[condition] ?? condition;
  const [start, end] = range.map(n => String(n).padStart(2, '0'));
  return condition.startsWith('Time Minute') ? 'Min. ' + start + '–' + end : start + ':00–' + end + ':59';
}

export function matchesClock(condition: string, period: string, now: Date) {
  if (period === 'all') return true;
  if (times[condition]) return condition === period;
  const range = windows[condition];
  if (!range) return true;
  const value = condition.startsWith('Time Minute') ? now.getMinutes() : now.getHours();
  const [start, end] = range;
  return start <= end ? value >= start && value <= end : value >= start || value <= end;
}

export interface AreaStop {
  name: string;
  slug?: string;
  region?: string;
  targets: Map<number, Set<string>>;
  /** Dados de cada texto de `targets`, para exibir ícone e chance. Chave: `pokemonId|texto`. */
  info: Map<string, { method: string; rest: string; chance: number | null }>;
}

export function areaStops(lines: EncounterLine[], query: string, labels: ReadonlyMap<number, readonly string[]>, period = 'all', now = new Date(), methodFilter = '', order = 'count', options: { region?: string; details?: boolean } = {}) {
  const groups = new Map<string, AreaStop>();
  const term = normalizeText(query);
  const route = /\b(?:rota|route)\s*0*(\d+)\b/.exec(term);
  const words = (route ? term.replace(route[0], ' ') : term).split(/\s+/).filter(Boolean);
  const collator = new Intl.Collator('pt-BR', { numeric: true });
  for (const line of lines) {
    if (options.region && line.mapRegion !== options.region) continue;
    if (methodFilter && line.method !== methodFilter) continue;
    if (!isWildMethod(line.method) || !line.conditions.every(c => matchesClock(c, period, now))) continue;
    const name = [line.location, line.area].filter(Boolean).join(' · ');
    const names = labels.get(line.pokemonId);
    if (!names?.length) continue;
    const method = methodName[line.method] ?? line.method;
    const context = [method, ...line.conditions.map(conditionLabel)].join(' · ');
    if (route && Number(/\bRoute\s+(\d+)\b/i.exec(line.location)?.[1]) !== Number(route[1])) continue;
    if (words.length) {
      const haystack = normalizeText([name, name.replace(/Route /i, 'Rota '), line.mapRegion,
        ...names, context, line.method, ...line.conditions].join(' '));
      if (!words.every(word => haystack.includes(word))) continue;
    }
    const id = JSON.stringify([line.locationSlug, name]);
    const stop = groups.get(id) ?? { name, slug: line.locationSlug, region: line.mapRegion, targets: new Map<number, Set<string>>(), info: new Map() };
    const contexts = stop.targets.get(line.pokemonId) ?? new Set<string>();
    if (options.details) {
      const level = line.minLevel === line.maxLevel ? String(line.minLevel) : line.minLevel + '–' + line.maxLevel;
      const rate = line.chance === null ? 'Chance desconhecida' : line.chance + '%';
      const text = [context, line.minLevel > 0 ? 'Nv. ' + level : '', rate].filter(Boolean).join(' · ');
      contexts.add(text);
      stop.info.set(line.pokemonId + '|' + text, { method, chance: line.chance,
        rest: [...line.conditions.map(conditionLabel), line.minLevel > 0 ? 'Nv. ' + level : ''].filter(Boolean).join(' · ') });
    } else {
      contexts.add(context);
      const key = line.pokemonId + '|' + context;
      const before = stop.info.get(key)?.chance ?? null;
      stop.info.set(key, { method, rest: line.conditions.map(conditionLabel).join(' · '),
        chance: line.chance === null ? before : Math.max(line.chance, before ?? 0) });
    }
    stop.targets.set(line.pokemonId, contexts);
    groups.set(id, stop);
  }
  return [...groups.values()].sort((a, b) => (order === 'count' ? b.targets.size - a.targets.size : 0) ||
    collator.compare(a.name, b.name));
}
