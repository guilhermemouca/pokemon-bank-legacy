import { conditionText, joinConditions } from './condition-text';
import { placeName } from './condition-text';
import { methodName, type Spot } from './rank-spots';
import type { Evolution } from './evolution-text';

/** Um lugar de captura pronto para ler: condições e níveis das linhas equivalentes já reunidos. */
export interface Place { id: string; game: string; place: string; slug: string | undefined; method: string; min: number; max: number; chance: number | null; conditions: string; spot: Spot }

/**
 * Reúne as linhas ordenadas por chance. Jogos e chances diferentes nunca se misturam, e nenhuma chance é somada.
 * `ignoreChance`: para fêmeas, em que o percentual não é mostrado e linhas só diferentes nele pareceriam repetidas.
 */
export function mergePlaces(ranked: readonly Spot[], { ignoreChance = false } = {}): Place[] {
  const out = new Map<string, Place & { all: string[] }>();
  for (const spot of ranked) {
    const { entry, line } = spot;
    const text = line.conditions.map(conditionText).join(' · ');
    // Só se juntam linhas de uma condição simples: “noite com surto” e “dia” não formam uma lista legível.
    const id = [entry.start, line.locationSlug ?? line.location, line.area, line.method, ignoreChance ? '' : line.chance, text ? (text.includes(' · ') ? text : '*') : ''].join('|');
    const seen = out.get(id);
    if (seen) { seen.all.push(text); seen.min = Math.min(seen.min, line.minLevel); seen.max = Math.max(seen.max, line.maxLevel); continue; }
    out.set(id, { id, game: entry.start, place: placeName(line.location, line.area), slug: line.locationSlug, method: methodName[line.method] ?? line.method,
      min: line.minLevel, max: line.maxLevel, chance: line.chance, conditions: '', spot, all: [text] });
  }
  return [...out.values()].map(({ all, ...p }) => ({ ...p, conditions: joinConditions(all) }));
}

/** Os lugares de cada jogo, na ordem do ranking. Versões com a mesma lista (Gold e Silver, por exemplo) ficam juntas. */
export function placesByGame(places: readonly Place[]): { games: string[]; places: Place[] }[] {
  const byGame = new Map<string, Place[]>();
  for (const p of places) byGame.set(p.game, [...(byGame.get(p.game) ?? []), p]);
  const out = new Map<string, { games: string[]; places: Place[] }>();
  for (const [game, list] of byGame) {
    const same = JSON.stringify(list.map((p) => [p.slug, p.place, p.method, p.min, p.max, p.chance, p.conditions]).sort());
    const group = out.get(same);
    if (group) group.games.push(game); else out.set(same, { games: [game], places: list });
  }
  return [...out.values()];
}
/** Abaixo disto a captura é rara: vale olhar outro caminho antes. */
const RARE = 10;
/** Jogos que a pessoa tem primeiro; depois a captura direta que não seja rara; dentro de cada parte, a ordem do ranking. */
export function easiestFirst(spots: readonly Spot[]): Spot[] {
  const direct = ({ entry, line }: Spot) => entry.directness === 'direct' && (line.chance === null || line.chance >= RARE);
  return [...spots].sort((a, b) => Number(b.entry.owned === true) - Number(a.entry.owned === true) || Number(direct(b)) - Number(direct(a)));
}

/** Evoluir vem primeiro quando não há captura, ou quando ela é rara e a pré-evolução existe. */
export function preferEvolution(best: Place | undefined, canEvolve: boolean): boolean {
  if (!canEvolve) return false;
  return !best || (best.chance !== null && best.chance < RARE);
}

/** Um requisito de local cita um lugar por geração: fica o do jogo em questão. Sem correspondência, ficam todos. */
export function relevantEvolutions(list: readonly Evolution[], generationOf: (e: Evolution) => number | undefined, generation: number | null): Evolution[] {
  if (generation === null) return [...list];
  const known = list.filter((e) => (generationOf(e) ?? 0) <= generation);
  const base = known.length ? known : [...list];
  const here = base.filter((e) => e.condition.locationId && generationOf(e) === generation);
  return here.length ? base.filter((e) => !e.condition.locationId || here.includes(e)) : base;
}
