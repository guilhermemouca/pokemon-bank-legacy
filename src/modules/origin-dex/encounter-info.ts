import { loadEncounters, loadLocations, type Bootstrap } from '../../data/catalog';
import { encounterLines, originVersionIdentifier } from '../../data/origins-view';
import { bestChance, isWildLine, type GuideEntry } from '../../domain/guide';
import { canRank, type Spot } from '../../domain/rank-spots';

export interface EncounterInfo { chance: Map<string, number | null>; present: Set<string>; spots: Spot[]; /** Presentes, ovos e trocas dentro do jogo. */ fixed: Spot[]; failed: boolean }

/** Versão da PokéAPI e geração de um início de rota (`version:diamond`). */
export function editionOf(origin: string, core: Bootstrap['core']) {
  const ident = originVersionIdentifier(origin);
  const version = ident ? core.versions.find((x) => x.identifier === ident) : undefined;
  return { version, generation: version ? core.versionGroups.find((g) => g.id === version.versionGroupId)?.generationId : undefined };
}

/** Uma leitura por geração, compartilhada pela ficha, pelo ranking e pelos detalhes por jogo. */
export async function readEncounters(entries: readonly GuideEntry[], speciesId: number, pokemonId: number, core: Bootstrap['core'], alive: () => boolean = () => true): Promise<EncounterInfo> {
  const spots: Spot[] = [], fixed: Spot[] = [];
  const loaded = new Map<number, Awaited<ReturnType<typeof loadEncounters>>>();
  const chance = new Map<string, number | null>(), present = new Set<string>();
  let failed = false;
  const loc = await loadLocations();
  for (const e of entries) {
    if (!alive()) break;
    if (e.acquisition !== 'encounter' && !canRank(e)) continue;
    const { version, generation } = editionOf(e.start, core);
    if (!version || !generation) { chance.set(e.id, null); continue; }
    let rows = loaded.get(generation);
    if (!rows) {
      try { rows = await loadEncounters(speciesId, generation); loaded.set(generation, rows); }
      catch { failed = true; continue; }
    }
    const lines = encounterLines(rows, version.id, core, loc).filter((l) => l.pokemonId === pokemonId);
    if (canRank(e)) for (const line of lines) (isWildLine(line.method) ? spots : fixed).push({ entry: e, line });
    if (lines.length) present.add(e.id);
    chance.set(e.id, bestChance(lines.map((l) => ({ wild: isWildLine(l.method), chance: l.chance }))));
  }
  return { chance, present, spots, fixed, failed };
}
