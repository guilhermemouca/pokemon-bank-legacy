import { loadAbCatalog, type AbCatalog } from '../catalog/ab';
import { loadMvCatalog, type MvCatalog } from '../catalog/mv';
import { abilityRowOf, buildAbilityViews, type AbilityView } from '../domain/abilitydex';
import { buildViews, moveRowOf, type MoveView } from '../domain/movedex';
import { loadAbilities, loadAbilityMap, loadForms, loadMoves, loadPokemonTable, loadSeed, loadSpeciesBank, type Bootstrap } from './catalog';

/** Montagem das listas da Move Dex e da Ability Dex: a mesma para as telas e para os combos. */
export async function loadMoveViews(): Promise<{ views: MoveView[]; cat: MvCatalog; seed: Awaited<ReturnType<typeof loadSeed>> }> {
  const [moves, cat, seed] = await Promise.all([loadMoves(), loadMvCatalog(), loadSeed()]);
  return { cat, seed, views: buildViews(moves.rows.map(moveRowOf), cat, seed.moveRegistrable) };
}
export async function loadAbilityViews(data: Bootstrap): Promise<{ views: AbilityView[]; cat: AbCatalog }> {
  const [abilities, map, table, forms, speciesBank, cat] = await Promise.all([loadAbilities(), loadAbilityMap(), loadPokemonTable(), loadForms(), loadSpeciesBank(), loadAbCatalog()]);
  return { cat, views: buildAbilityViews({
    rows: abilities.rows.map(abilityRowOf), map, pokemon: table.rows, forms, speciesBank, cat,
    speciesName: new Map(data.species.map((s) => [s.id, { identifier: s.identifier, name: s.name }])),
    vgGeneration: new Map(data.core.versionGroups.map((g) => [g.id, g.generationId])),
  }) };
}
