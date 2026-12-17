import type { Row } from './csv';
import type { Normalized, Tables } from './types';
import { BREEDING_GAME_GROUPS } from '../domain/breeding';

/**
 * Dados estruturados de REPRODUÇÃO (PokéAPI CSV: `egg_groups`, `pokemon_egg_groups`, `pokemon_species`). Só fatos importados:
 * grupos de ovos, proporção de gênero, ciclos de eclosão e estágio-raiz. Nenhuma regra de OT/origem vive aqui (ver `domain/breeding.ts`).
 * Jogos com reprodução vêm de lista explícita (`BREEDING_GAME_GROUPS`); golpes de ovo importados servem só de verificação cruzada (nunca como única evidência).
 */
export interface BreedingData {
  columns: readonly ['genderRate', 'hatchCounter', 'eggGroups', 'baby', 'evolvesFrom'];
  /** id → identificador do grupo de ovos (`no-eggs` = indescoberto; `ditto` = Ditto). */
  groups: Record<string, string>;
  /** Grupos de versões com mecânica de reprodução (lista explícita `BREEDING_GAME_GROUPS`, não derivada de golpes de ovo). */
  breedingVersionGroups: number[];
  /** Verificação cruzada: grupos com golpes de ovo importados (devem estar contidos em `breedingVersionGroups`). */
  eggMoveVersionGroups: number[];
  /** identificador da espécie → [gender_rate (-1 sem gênero; 0–8 = oitavos de fêmea), hatch_counter, grupos de ovos, bebê 0|1, pré-evolução|null] */
  species: Record<string, [number, number | null, number[], 0 | 1, string | null]>;
}

const int = (v: string | undefined): number | null => (v === undefined || v === '' ? null : Number(v));

export function buildBreeding(tables: Tables, n: Normalized): BreedingData | null {
  const eg: Row[] | undefined = tables.egg_groups, peg: Row[] | undefined = tables.pokemon_egg_groups, sp: Row[] | undefined = tables.pokemon_species;
  if (!eg || !peg || !sp) return null;
  const groups: Record<string, string> = {};
  for (const r of [...eg].sort((a, b) => Number(a.id) - Number(b.id))) groups[r.id!] = r.identifier!;
  const byId = new Map(sp.map((r) => [r.id!, r.identifier!]));
  const gm = new Map<string, number[]>();
  for (const r of peg) gm.set(r.species_id!, [...(gm.get(r.species_id!) ?? []), Number(r.egg_group_id)]);
  const species: BreedingData['species'] = {};
  for (const r of [...sp].sort((a, b) => Number(a.id) - Number(b.id))) {
    species[r.identifier!] = [int(r.gender_rate) ?? -1, int(r.hatch_counter), (gm.get(r.id!) ?? []).sort((a, b) => a - b), r.is_baby === '1' ? 1 : 0, r.evolves_from_species_id ? byId.get(r.evolves_from_species_id) ?? null : null];
  }
  const egg = n.core.learnMethods.find((m) => m.identifier === 'egg')?.id;
  const vgs = new Set<number>();
  if (egg !== undefined) for (const byVg of n.learnsets.values()) for (const vgLearn of byVg.values()) for (const [vg, methods] of Object.entries(vgLearn)) if (methods[String(egg)]?.length) vgs.add(Number(vg));
  return { columns: ['genderRate', 'hatchCounter', 'eggGroups', 'baby', 'evolvesFrom'], groups, breedingVersionGroups: n.core.versionGroups.filter((g) => BREEDING_GAME_GROUPS.includes(g.identifier)).map((g) => g.id).sort((a, b) => a - b), eggMoveVersionGroups: [...vgs].sort((a, b) => a - b), species };
}
