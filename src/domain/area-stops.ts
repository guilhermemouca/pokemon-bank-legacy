import { isWildMethod, normalizeText, type EncounterLine } from '../data/origins-view';
import { times, methodName } from './rank-spots';

export interface AreaStop {
  name: string;
  targets: Map<number, Set<string>>;
}

export function areaStops(lines: EncounterLine[], query: string, labels: ReadonlyMap<number, readonly string[]>) {
  const groups = new Map<string, AreaStop>();
  const term = normalizeText(query);
  for (const line of lines) {
    if (!isWildMethod(line.method)) continue;
    const name = [line.location, line.area].filter(Boolean).join(' · ');
    const names = labels.get(line.pokemonId);
    if (!names?.length) continue;
    const method = methodName[line.method] ?? line.method;
    const context = [method, ...line.conditions.map(c => times[c] ?? c)].join(' · ');
    if (term && !normalizeText([name, ...names, context, line.method, ...line.conditions].join(' ')).includes(term)) continue;
    const stop = groups.get(name) ?? { name, targets: new Map<number, Set<string>>() };
    const contexts = stop.targets.get(line.pokemonId) ?? new Set<string>();
    contexts.add(context);
    stop.targets.set(line.pokemonId, contexts);
    groups.set(name, stop);
  }
  return [...groups.values()].sort((a, b) => b.targets.size - a.targets.size || a.name.localeCompare(b.name));
}
