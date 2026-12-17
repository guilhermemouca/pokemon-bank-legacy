import { int } from './csv';
import type {
  Core, EncounterRow, EvolutionCond, FormInfo, IndexRow, VgLearn, Normalized, SpeciesDetail, Tables, VarietyInfo,
} from './types';

const need = (t: Tables, name: string) => {
  const x = t[name];
  if (!x) throw new Error(`tabela ausente: ${name}`);
  return x;
};
const byNum = <T>(a: readonly T[], f: (x: T) => number) => [...a].sort((x, y) => f(x) - f(y));
const flag = (v: string | undefined): 0 | 1 => (v === '1' ? 1 : 0);

/** Colunas de evolução → chaves compactas. `item`/`heldItem` viram identificadores; demais numéricos ficam como ids. */
const EVO_NUMERIC: Record<string, string> = {
  minimum_level: 'minLevel', gender_id: 'gender', location_id: 'locationId', known_move_id: 'knownMoveId',
  known_move_type_id: 'knownMoveTypeId', minimum_happiness: 'minHappiness', minimum_beauty: 'minBeauty',
  minimum_affection: 'minAffection', relative_physical_stats: 'relativePhysicalStats', party_species_id: 'partySpeciesId',
  party_type_id: 'partyTypeId', trade_species_id: 'tradeSpeciesId', region_id: 'regionId',
  required_pokemon_form_id: 'requiredFormId', evolved_pokemon_form_id: 'evolvedFormId', used_move_id: 'usedMoveId',
  minimum_move_count: 'minMoveCount', minimum_steps: 'minSteps', minimum_damage_taken: 'minDamageTaken',
  nature_bitmask: 'natureBitmask', percentage_chance: 'chancePct',
};
const EVO_FLAGS: Record<string, string> = {
  needs_overworld_rain: 'needsOverworldRain', turn_upside_down: 'turnUpsideDown', needs_multiplayer: 'needsMultiplayer', near_special_rock: 'nearSpecialRock',
};

export function normalize(t: Tables): Normalized {
  const english = need(t, 'languages').find((l) => l.identifier === 'en')?.id;
  if (!english) throw new Error('idioma en ausente');
  const names = (rows: Tables[string], idCol: string, nameCol: string): Map<number, string> => {
    const m = new Map<number, string>();
    for (const r of rows) if (r.local_language_id === english) m.set(Number(r[idCol]), r[nameCol]!);
    return m;
  };

  // ---- núcleo
  const regionNames = names(need(t, 'region_names'), 'region_id', 'name');
  const versionNames = names(need(t, 'version_names'), 'version_id', 'name');
  const vgRegions = new Map<number, number[]>();
  for (const r of need(t, 'version_group_regions')) {
    const k = Number(r.version_group_id);
    vgRegions.set(k, [...(vgRegions.get(k) ?? []), Number(r.region_id)]);
  }
  const versionGroups = need(t, 'version_groups').map((r) => ({
    id: Number(r.id), identifier: r.identifier!, generationId: Number(r.generation_id), order: Number(r.order),
    regionIds: (vgRegions.get(Number(r.id)) ?? []).sort((a, b) => a - b),
  }));
  const vgById = new Map(versionGroups.map((v) => [v.id, v]));
  const core: Core = {
    generations: byNum(need(t, 'generations').map((r) => ({ id: Number(r.id), identifier: r.identifier!, regionId: int(r.main_region_id) })), (x) => x.id),
    regions: byNum(need(t, 'regions').map((r) => ({ id: Number(r.id), identifier: r.identifier!, name: regionNames.get(Number(r.id)) ?? null })), (x) => x.id),
    versionGroups: byNum(versionGroups, (x) => x.id),
    versions: byNum(need(t, 'versions').map((r) => ({ id: Number(r.id), identifier: r.identifier!, name: versionNames.get(Number(r.id)) ?? null, versionGroupId: Number(r.version_group_id) })), (x) => x.id),
    encounterMethods: byNum(need(t, 'encounter_methods').map((r) => ({ id: Number(r.id), identifier: r.identifier!, order: Number(r.order) })), (x) => x.id),
    encounterConditions: byNum(need(t, 'encounter_conditions').map((r) => ({ id: Number(r.id), identifier: r.identifier! })), (x) => x.id),
    encounterConditionValues: byNum(need(t, 'encounter_condition_values').map((r) => ({ id: Number(r.id), conditionId: Number(r.encounter_condition_id), identifier: r.identifier!, isDefault: r.is_default === '1' })), (x) => x.id),
    learnMethods: byNum(need(t, 'pokemon_move_methods').map((r) => ({ id: Number(r.id), identifier: r.identifier! })), (x) => x.id),
    evolutionTriggers: byNum(need(t, 'evolution_triggers').map((r) => ({ id: Number(r.id), identifier: r.identifier! })), (x) => x.id),
  };
  const versionGen = new Map(core.versions.map((v) => [v.id, vgById.get(v.versionGroupId)!.generationId]));

  // ---- espécies, variedades, formas
  const speciesNames = names(need(t, 'pokemon_species_names'), 'pokemon_species_id', 'name');
  const speciesRows = byNum(need(t, 'pokemon_species'), (r) => Number(r.id));
  const formNames = names(need(t, 'pokemon_form_names'), 'pokemon_form_id', 'form_name');
  const items = new Map(need(t, 'items').map((r) => [Number(r.id), r.identifier!]));
  const triggers = new Map(core.evolutionTriggers.map((x) => [x.id, x.identifier]));

  const abilitiesByPokemon = new Map<number, VarietyInfo['abilities']>();
  for (const r of need(t, 'pokemon_abilities')) {
    const k = Number(r.pokemon_id);
    abilitiesByPokemon.set(k, [...(abilitiesByPokemon.get(k) ?? []), [Number(r.ability_id), flag(r.is_hidden), Number(r.slot)]]);
  }
  const pastByPokemon = new Map<number, VarietyInfo['pastAbilities']>();
  for (const r of need(t, 'pokemon_abilities_past')) {
    const k = Number(r.pokemon_id);
    pastByPokemon.set(k, [...(pastByPokemon.get(k) ?? []), [Number(r.generation_id), Number(r.ability_id), flag(r.is_hidden), Number(r.slot)]]);
  }
  const formsByPokemon = new Map<number, FormInfo[]>();
  for (const r of byNum(need(t, 'pokemon_forms'), (x) => Number(x.id))) {
    const mega = r.is_mega === '1';
    const battleOnly = r.is_battle_only === '1';
    const form: FormInfo = {
      id: Number(r.id), identifier: r.identifier!, formIdentifier: r.form_identifier ?? '',
      name: formNames.get(Number(r.id)) ?? null,
      kind: mega ? 'mega' : battleOnly ? 'battle-only' : r.is_default === '1' ? 'default' : 'other',
      storable: !mega && !battleOnly,
      introducedInVersionGroupId: int(r.introduced_in_version_group_id),
    };
    const k = Number(r.pokemon_id);
    formsByPokemon.set(k, [...(formsByPokemon.get(k) ?? []), form]);
  }
  const varietiesBySpecies = new Map<number, VarietyInfo[]>();
  const pokemonSpecies = new Map<number, number>();
  for (const r of byNum(need(t, 'pokemon'), (x) => Number(x.id))) {
    const id = Number(r.id), sid = Number(r.species_id);
    pokemonSpecies.set(id, sid);
    const v: VarietyInfo = {
      id, identifier: r.identifier!, isDefault: r.is_default === '1', forms: formsByPokemon.get(id) ?? [],
      abilities: (abilitiesByPokemon.get(id) ?? []).sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]),
      pastAbilities: (pastByPokemon.get(id) ?? []).sort((a, b) => a[0] - b[0] || a[3] - b[3] || a[1] - b[1]),
    };
    varietiesBySpecies.set(sid, [...(varietiesBySpecies.get(sid) ?? []), v]);
  }

  const species = new Map<number, SpeciesDetail>();
  const index: IndexRow[] = [];
  for (const r of speciesRows) {
    const id = Number(r.id);
    const varieties = varietiesBySpecies.get(id) ?? [];
    species.set(id, { id, evolvesFrom: int(r.evolves_from_species_id), evolvesTo: [], varieties });
    index.push([id, r.identifier!, speciesNames.get(id) ?? r.identifier!, Number(r.generation_id), int(r.evolves_from_species_id) ?? 0, varieties.length,
      (r.is_baby === '1' ? 1 : 0) | (r.is_legendary === '1' ? 2 : 0) | (r.is_mythical === '1' ? 4 : 0)]);
  }
  for (const r of byNum(need(t, 'pokemon_evolution'), (x) => Number(x.id))) {
    const to = Number(r.evolved_species_id);
    const from = species.get(to)?.evolvesFrom;
    if (!from || !species.has(from)) continue; // evolução sem origem declarada na tabela de espécies: não inventar
    const condition: EvolutionCond = {};
    if (r.trigger_item_id) condition.item = items.get(Number(r.trigger_item_id)) ?? `item:${r.trigger_item_id}`;
    if (r.held_item_id) condition.heldItem = items.get(Number(r.held_item_id)) ?? `item:${r.held_item_id}`;
    if (r.time_of_day) condition.timeOfDay = r.time_of_day;
    if (r.condition_expression) condition.expression = r.condition_expression;
    for (const [col, key] of Object.entries(EVO_NUMERIC)) if (r[col]) condition[key] = Number(r[col]);
    for (const [col, key] of Object.entries(EVO_FLAGS)) if (r[col] === '1') condition[key] = true;
    const edge = { to, trigger: triggers.get(Number(r.evolution_trigger_id)) ?? `trigger:${r.evolution_trigger_id}`, condition, ...(r.version_group_id ? { versionGroupId: Number(r.version_group_id) } : {}) };
    species.get(from)!.evolvesTo.push(edge);
  }
  for (const s of species.values()) {
    const seen = new Set<string>();
    s.evolvesTo = s.evolvesTo.filter((e) => { const k = JSON.stringify(e); return seen.has(k) ? false : (seen.add(k), true); });
  }
  for (const s of species.values()) s.evolvesTo.sort((a, b) => a.to - b.to || a.trigger.localeCompare(b.trigger) || JSON.stringify(a.condition).localeCompare(JSON.stringify(b.condition)));

  // ---- encontros (agregados; ausência de encontro ≠ impossibilidade)
  const slots = new Map(need(t, 'encounter_slots').map((r) => [Number(r.id), r]));
  const condsByEncounter = new Map<number, number[]>();
  for (const r of need(t, 'encounter_condition_value_map')) {
    const k = Number(r.encounter_id);
    condsByEncounter.set(k, [...(condsByEncounter.get(k) ?? []), Number(r.encounter_condition_value_id)]);
  }
  // Probabilidade: soma da raridade de SLOTS DISTINTOS do mesmo grupo (versão, área, método, níveis, condições).
  // Linhas repetidas do mesmo slot não são somadas. Soma > 100 indica spawns independentes (não aditivos):
  // vale 100 se algum slot é 100 (encontro garantido); caso contrário, desconhecida (null) — nunca inventada.
  const agg = new Map<string, { row: EncounterRow; rarity: Map<number, number | null> }>();
  for (const r of need(t, 'encounters')) {
    const slot = slots.get(Number(r.encounter_slot_id));
    if (!slot) throw new Error(`encounter_slot inexistente: ${r.encounter_slot_id}`);
    const conds = (condsByEncounter.get(Number(r.id)) ?? []).sort((a, b) => a - b);
    const key = [r.pokemon_id, r.version_id, r.location_area_id, slot.encounter_method_id, r.min_level, r.max_level, conds.join('+')].join('|');
    const cur = agg.get(key) ?? { row: [Number(r.pokemon_id), Number(r.version_id), Number(r.location_area_id), Number(slot.encounter_method_id), Number(r.min_level), Number(r.max_level), null, conds] as EncounterRow, rarity: new Map() };
    cur.rarity.set(Number(r.encounter_slot_id), int(slot.rarity));
    agg.set(key, cur);
  }
  for (const g of agg.values()) {
    const values = [...g.rarity.values()];
    if (values.some((v) => v === null)) { g.row[6] = null; continue; }
    const total = (values as number[]).reduce((a, b) => a + b, 0);
    g.row[6] = total <= 100 ? total : values.includes(100) ? 100 : null;
  }
  const encounters = new Map<number, Map<number, EncounterRow[]>>();
  for (const row of [...agg.values()].map((g) => g.row).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3] || a[4] - b[4] || a[5] - b[5] || a[7].join().localeCompare(b[7].join()))) {
    const gen = versionGen.get(row[1]);
    const sid = pokemonSpecies.get(row[0]);
    if (gen === undefined || sid === undefined) throw new Error(`encontro com referência inválida: ${row.join(',')}`);
    const g = encounters.get(gen) ?? new Map<number, EncounterRow[]>();
    g.set(sid, [...(g.get(sid) ?? []), row]);
    encounters.set(gen, g);
  }

  // ---- aprendizagem de movimentos por grupo de versões
  const levelUp = core.learnMethods.find((m) => m.identifier === 'level-up')?.id;
  const grouped = new Map<string, { vg: number; pokemon: number; method: number; moves: [number, number, number][] }>();
  for (const r of need(t, 'pokemon_moves')) {
    const k = `${r.pokemon_id}|${r.version_group_id}|${r.pokemon_move_method_id}`;
    const g = grouped.get(k) ?? { vg: Number(r.version_group_id), pokemon: Number(r.pokemon_id), method: Number(r.pokemon_move_method_id), moves: [] };
    g.moves.push([Number(r.move_id), Number(r.level || 0), Number(r.order || 0)]);
    grouped.set(k, g);
  }
  const learnsets = new Map<number, Map<number, VgLearn>>();
  // máscaras por movimento: bit (id-1) de cada grupo de versões / método em que ALGUM Pokémon o aprende (consulta/filtro; não é registro)
  const vgMask = new Map<number, number>(), methodMask = new Map<number, number>();
  const orBit = (m: Map<number, number>, move: number, bit: number) => { const v = m.get(move) ?? 0; if (Math.floor(v / 2 ** bit) % 2 === 0) m.set(move, v + 2 ** bit); };
  for (const g of grouped.values()) for (const [move] of g.moves) { orBit(vgMask, move, g.vg - 1); orBit(methodMask, move, g.method - 1); }
  for (const g of [...grouped.values()].sort((a, b) => a.pokemon - b.pokemon || a.vg - b.vg || a.method - b.method)) {
    const gen = vgById.get(g.vg)!.generationId;
    const isLevel = g.method === levelUp;
    const list = isLevel
      ? g.moves.sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]).map(([m, l]) => [m, l] as [number, number])
      : [...new Set(g.moves.map((m) => m[0]))].sort((a, b) => a - b);
    const byPokemon = learnsets.get(gen) ?? new Map<number, VgLearn>();
    const set = byPokemon.get(g.pokemon) ?? {};
    (set[String(g.vg)] ??= {})[String(g.method)] = list;
    byPokemon.set(g.pokemon, set);
    learnsets.set(gen, byPokemon);
  }

  // ---- presença em Pokédex regional por grupo de versões (fonte estruturada; substitui progressivamente o aprendizado como indicador de presença)
  const dexPresence = new Map<number, number>();
  {
    const vgsOfDex = new Map<string, number[]>();
    for (const r of t.pokedex_version_groups ?? []) (vgsOfDex.get(r.pokedex_id!) ?? vgsOfDex.set(r.pokedex_id!, []).get(r.pokedex_id!)!).push(Number(r.version_group_id));
    const national = (t.pokedexes ?? []).find((r) => r.identifier === 'national')?.id;
    for (const r of t.pokemon_dex_numbers ?? []) {
      if (r.pokedex_id === national) continue;
      for (const vg of vgsOfDex.get(r.pokedex_id!) ?? []) {
        const sid = Number(r.species_id), bit = 2 ** (vg - 1), cur = dexPresence.get(sid) ?? 0;
        if (Math.floor(cur / bit) % 2 === 0) dexPresence.set(sid, cur + bit);
      }
    }
  }

  // ---- movimentos, habilidades, locais (somente atributos relevantes)
  const moveNames = names(need(t, 'move_names'), 'move_id', 'name');
  const abilityNames = names(need(t, 'ability_names'), 'ability_id', 'name');
  const locNames = names(need(t, 'location_names'), 'location_id', 'name');
  return {
    core, index, species, encounters, learnsets, pokemonSpecies, dexPresence,
    genderDifferences: speciesRows.filter((r) => r.has_gender_differences === '1').map((r) => Number(r.id)),
    moves: byNum(need(t, 'moves').map((r) => [Number(r.id), r.identifier!, moveNames.get(Number(r.id)) ?? null, Number(r.generation_id), Number(r.type_id), Number(r.damage_class_id), vgMask.get(Number(r.id)) ?? 0, methodMask.get(Number(r.id)) ?? 0] as Normalized['moves'][number]), (x) => x[0]),
    abilities: byNum(need(t, 'abilities').map((r) => [Number(r.id), r.identifier!, abilityNames.get(Number(r.id)) ?? null, Number(r.generation_id), flag(r.is_main_series)] as Normalized['abilities'][number]), (x) => x[0]),
    locations: {
      locations: byNum(need(t, 'locations').map((r) => [Number(r.id), r.identifier!, locNames.get(Number(r.id)) ?? null, int(r.region_id)] as Normalized['locations']['locations'][number]), (x) => x[0]),
      areas: byNum(need(t, 'location_areas').map((r) => [Number(r.id), Number(r.location_id), r.identifier ?? ''] as Normalized['locations']['areas'][number]), (x) => x[0]),
    },
  };
}
