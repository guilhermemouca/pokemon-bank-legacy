import { describe, expect, it } from 'vitest';
import { int, parseCsv } from '../src/importer/csv';
import { normalize } from '../src/importer/normalize';
import { buildFiles, spriteRefs, stableStringify } from '../src/importer/shards';
import type { Tables } from '../src/importer/types';

describe('CSV', () => {
  it('trata aspas, vírgulas, quebras de linha em campo, CRLF e BOM', () => {
    const rows = parseCsv('﻿id,name,note\r\n1,"Mr. Mime, Jr.","linha1\nlinha2"\r\n2,"a ""b""",\r\n');
    expect(rows).toEqual([{ id: '1', name: 'Mr. Mime, Jr.', note: 'linha1\nlinha2' }, { id: '2', name: 'a "b"', note: '' }]);
  });
  it('vazio vira null (ausente), nunca 0', () => {
    expect(int('')).toBeNull();
    expect(int('0')).toBe(0);
    expect(int(undefined)).toBeNull();
  });
});

// Fixture SINTÉTICA mínima no formato dos CSV da PokéAPI (ids e identificadores fictícios, não fatos Pokémon).
const row = (...pairs: [string, string][]) => Object.fromEntries(pairs);
function fixture(): Tables {
  const lang = [{ id: '9', iso639: 'en', identifier: 'en' }];
  return {
    languages: lang,
    generations: [{ id: '1', main_region_id: '1', identifier: 'generation-i' }, { id: '2', main_region_id: '2', identifier: 'generation-ii' }],
    regions: [{ id: '1', identifier: 'alpha' }, { id: '2', identifier: 'beta' }],
    region_names: [{ region_id: '1', local_language_id: '9', name: 'Alpha' }],
    version_groups: [{ id: '1', identifier: 'vg-a', generation_id: '1', order: '1' }, { id: '2', identifier: 'vg-b', generation_id: '2', order: '2' }],
    version_group_regions: [{ version_group_id: '1', region_id: '1' }, { version_group_id: '2', region_id: '2' }],
    versions: [{ id: '1', version_group_id: '1', identifier: 'ver-a' }, { id: '2', version_group_id: '2', identifier: 'ver-b' }],
    version_names: [{ version_id: '1', local_language_id: '9', name: 'Ver A' }],
    encounter_methods: [{ id: '1', identifier: 'walk', order: '1' }],
    encounter_conditions: [{ id: '1', identifier: 'time' }],
    encounter_condition_values: [{ id: '1', encounter_condition_id: '1', identifier: 'time-night', is_default: '0' }],
    encounter_condition_value_map: [{ encounter_id: '2', encounter_condition_value_id: '1' }],
    encounter_slots: [{ id: '1', version_group_id: '1', encounter_method_id: '1', slot: '1', rarity: '10' }, { id: '2', version_group_id: '1', encounter_method_id: '1', slot: '2', rarity: '20' }, { id: '3', version_group_id: '1', encounter_method_id: '1', slot: '3', rarity: '' }],
    encounters: [
      { id: '1', version_id: '1', location_area_id: '1', encounter_slot_id: '1', pokemon_id: '1', min_level: '3', max_level: '5' },
      { id: '2', version_id: '1', location_area_id: '1', encounter_slot_id: '2', pokemon_id: '1', min_level: '3', max_level: '5' },
      { id: '3', version_id: '1', location_area_id: '1', encounter_slot_id: '1', pokemon_id: '1', min_level: '3', max_level: '5' },
      { id: '4', version_id: '1', location_area_id: '1', encounter_slot_id: '3', pokemon_id: '2', min_level: '7', max_level: '7' },
    ],
    evolution_triggers: [{ id: '1', identifier: 'level-up' }, { id: '2', identifier: 'use-item' }],
    items: [{ id: '5', identifier: 'sample-stone' }],
    pokemon_species: [
      row(['id', '1'], ['identifier', 'alfa'], ['generation_id', '1'], ['evolves_from_species_id', ''], ['is_baby', '0'], ['is_legendary', '0'], ['is_mythical', '0']),
      row(['id', '2'], ['identifier', 'beta'], ['generation_id', '1'], ['evolves_from_species_id', '1'], ['is_baby', '0'], ['is_legendary', '0'], ['is_mythical', '1']),
    ],
    pokemon_species_names: [{ pokemon_species_id: '1', local_language_id: '9', name: 'Alfa', genus: '' }],
    pokemon: [
      { id: '1', identifier: 'alfa', species_id: '1', is_default: '1' }, { id: '2', identifier: 'beta', species_id: '2', is_default: '1' },
      { id: '10001', identifier: 'beta-mega', species_id: '2', is_default: '0' }, { id: '10002', identifier: 'beta-battle', species_id: '2', is_default: '0' }, { id: '10003', identifier: 'beta-cosmetic', species_id: '2', is_default: '0' },
    ],
    pokemon_forms: [
      { id: '1', identifier: 'alfa', form_identifier: '', pokemon_id: '1', introduced_in_version_group_id: '1', is_default: '1', is_battle_only: '0', is_mega: '0' },
      { id: '10001', identifier: 'beta-mega', form_identifier: 'mega', pokemon_id: '10001', introduced_in_version_group_id: '2', is_default: '1', is_battle_only: '1', is_mega: '1' },
      { id: '10002', identifier: 'beta-battle', form_identifier: 'battle', pokemon_id: '10002', introduced_in_version_group_id: '2', is_default: '1', is_battle_only: '1', is_mega: '0' },
      { id: '10003', identifier: 'beta-cosmetic', form_identifier: 'cosmetic', pokemon_id: '10003', introduced_in_version_group_id: '', is_default: '0', is_battle_only: '0', is_mega: '0' },
    ],
    pokemon_form_names: [{ pokemon_form_id: '10001', local_language_id: '9', form_name: 'Mega', pokemon_name: 'Mega Beta' }],
    pokemon_evolution: [
      row(['id', '1'], ['evolved_species_id', '2'], ['evolution_trigger_id', '2'], ['trigger_item_id', '5'], ['minimum_level', ''], ['time_of_day', ''], ['needs_overworld_rain', '1'], ['version_group_id', '']),
      row(['id', '2'], ['evolved_species_id', '2'], ['evolution_trigger_id', '2'], ['trigger_item_id', '5'], ['minimum_level', ''], ['time_of_day', ''], ['needs_overworld_rain', '1'], ['version_group_id', '']),
      row(['id', '3'], ['evolved_species_id', '1'], ['evolution_trigger_id', '1'], ['minimum_level', '16'], ['time_of_day', 'night']),
    ],
    abilities: [{ id: '1', identifier: 'sample-ability', generation_id: '1', is_main_series: '1' }],
    ability_names: [{ ability_id: '1', local_language_id: '9', name: 'Sample Ability' }],
    pokemon_abilities: [{ pokemon_id: '1', ability_id: '1', is_hidden: '1', slot: '3' }, { pokemon_id: '1', ability_id: '1', is_hidden: '0', slot: '1' }],
    pokemon_abilities_past: [{ pokemon_id: '1', generation_id: '1', ability_id: '1', is_hidden: '0', slot: '1' }],
    moves: [{ id: '1', identifier: 'sample-move', generation_id: '1' }, { id: '2', identifier: 'other-move', generation_id: '1' }],
    move_names: [{ move_id: '1', local_language_id: '9', name: 'Sample Move' }],
    pokemon_move_methods: [{ id: '1', identifier: 'level-up' }, { id: '4', identifier: 'machine' }],
    pokemon_moves: [
      { pokemon_id: '1', version_group_id: '1', move_id: '2', pokemon_move_method_id: '1', level: '9', order: '2' },
      { pokemon_id: '1', version_group_id: '1', move_id: '1', pokemon_move_method_id: '1', level: '1', order: '1' },
      { pokemon_id: '1', version_group_id: '1', move_id: '2', pokemon_move_method_id: '4', level: '0', order: '' },
    ],
    locations: [{ id: '1', region_id: '1', identifier: 'sample-place' }],
    location_names: [{ location_id: '1', local_language_id: '9', name: 'Sample Place', subtitle: '' }],
    location_areas: [{ id: '1', location_id: '1', game_index: '1', identifier: '' }],
  };
}

describe('Normalização (fixture sintética)', () => {
  const n = normalize(fixture());
  it('separa variedades, formas armazenáveis e transformações temporárias', () => {
    const forms = n.species.get(2)!.varieties.flatMap((v) => v.forms);
    const byId = Object.fromEntries(forms.map((f) => [f.id, f]));
    expect(byId[10001]).toMatchObject({ kind: 'mega', storable: false, name: 'Mega' });
    expect(byId[10002]).toMatchObject({ kind: 'battle-only', storable: false });
    expect(byId[10003]).toMatchObject({ kind: 'other', storable: true });
    expect(n.species.get(2)!.varieties.map((v) => v.isDefault)).toEqual([true, false, false, false]);
  });
  it('agrega encontros somando probabilidades por slot e preserva condições; vazio ⇒ null', () => {
    const rows = n.encounters.get(1)!.get(1)!;
    expect(rows).toEqual([[1, 1, 1, 1, 3, 5, 10, []], [1, 1, 1, 1, 3, 5, 20, [1]]]); // linha repetida do mesmo slot não soma; slot 2 tem condição
    expect(n.encounters.get(1)!.get(2)![0]![6]).toBeNull();
  });
  it('soma slots distintos; >100 só vale 100 se o slot é garantido, senão desconhecida', () => {
    const t = fixture();
    t.encounter_slots!.push({ id: '4', version_group_id: '1', encounter_method_id: '1', slot: '1', rarity: '100' }, { id: '5', version_group_id: '1', encounter_method_id: '1', slot: '2', rarity: '100' }, { id: '6', version_group_id: '1', encounter_method_id: '1', slot: '3', rarity: '60' }, { id: '7', version_group_id: '1', encounter_method_id: '1', slot: '4', rarity: '60' });
    t.encounters!.push(
      { id: '10', version_id: '1', location_area_id: '2', encounter_slot_id: '4', pokemon_id: '1', min_level: '30', max_level: '30' },
      { id: '11', version_id: '1', location_area_id: '2', encounter_slot_id: '5', pokemon_id: '1', min_level: '30', max_level: '30' },
      { id: '12', version_id: '1', location_area_id: '3', encounter_slot_id: '6', pokemon_id: '1', min_level: '9', max_level: '9' },
      { id: '13', version_id: '1', location_area_id: '3', encounter_slot_id: '7', pokemon_id: '1', min_level: '9', max_level: '9' },
    );
    const rows = normalize(t).encounters.get(1)!.get(1)!;
    expect(rows.find((r) => r[2] === 2)![6]).toBe(100);
    expect(rows.find((r) => r[2] === 3)![6]).toBeNull();
  });
  it('evoluções: condições compactas, itens por identificador, duplicatas removidas', () => {
    expect(n.species.get(1)!.evolvesTo).toEqual([
      { to: 2, trigger: 'use-item', condition: { item: 'sample-stone', needsOverworldRain: true } },
    ]);
    expect(n.species.get(2)!.evolvesFrom).toBe(1);
  });
  it('aprendizagem agrupada por geração, grupo de versões e método', () => {
    const ls = n.learnsets.get(1)!.get(1)!;
    expect(ls['1']!['1']).toEqual([[1, 1], [2, 9]]);
    expect(ls['1']!['4']).toEqual([2]);
  });
  it('habilidades com slot e ocultas ordenadas; passadas por geração; índice compacto com flags', () => {
    expect(n.species.get(1)!.varieties[0]!.abilities).toEqual([[1, 0, 1], [1, 1, 3]]);
    expect(n.species.get(1)!.varieties[0]!.pastAbilities).toEqual([[1, 1, 0, 1]]);
    expect(n.index[1]).toEqual([2, 'beta', 'beta', 1, 1, 4, 4]); // sem nome em inglês ⇒ identificador; mítico = 4
  });
  it('referência inválida falha em vez de ser ignorada', () => {
    const t = fixture();
    t.encounters![0]!.encounter_slot_id = '999';
    expect(() => normalize(t)).toThrow(/encounter_slot/);
    const u = fixture();
    delete (u as Record<string, unknown>).moves;
    expect(() => normalize(u)).toThrow(/tabela ausente/);
  });
});

describe('Determinismo', () => {
  const sprites = spriteRefs({ tree: [{ path: '2.png', type: 'blob' }, { path: '1.png', type: 'blob' }, { path: 'shiny', type: 'tree' }] }, { revision: 'r', urlTemplate: 'u', license: 'l' });
  it('mesmos dados em outra ordem de linhas produzem os mesmos bytes', () => {
    const a = buildFiles(normalize(fixture()), sprites);
    const t = fixture();
    for (const k of Object.keys(t)) t[k]!.reverse();
    const b = buildFiles(normalize(t), sprites);
    expect([...b.keys()]).toEqual([...a.keys()]);
    for (const [p, c] of a) expect(b.get(p), p).toBe(c);
  });
  it('JSON estável ordena chaves e preserva arrays', () => {
    expect(stableStringify({ b: 1, a: [3, 1], 10: 'x', 2: 'y' })).toBe('{"2":"y","10":"x","a":[3,1],"b":1}');
  });
  it('sprites: apenas referências a ids numéricos (sem pastas)', () => {
    expect(sprites.defaultFront).toEqual([1, 2]);
  });
});
