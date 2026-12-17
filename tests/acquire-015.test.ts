import { describe, expect, it } from 'vitest';
import { buildBreeding } from '../src/importer/breeding';
import { breedingIn, describeEvolution, makeBreedingIndex, type VersionPresence } from '../src/domain/breeding';
import { suggestCandidates, type CandidateCtx, type OpenPool } from '../src/domain/planner-candidates';
import { emptyNeed, type Objective } from '../src/domain/planner';
import type { Normalized, Tables } from '../src/importer/types';

// Fixture SINTÉTICA (identificadores fictícios; não são fatos Pokémon).
const tables: Tables = {
  egg_groups: [{ id: '1', identifier: 'alpha' }, { id: '13', identifier: 'ditto' }, { id: '15', identifier: 'no-eggs' }],
  pokemon_egg_groups: [
    { species_id: '1', egg_group_id: '15' }, // baby (indescoberto)
    { species_id: '2', egg_group_id: '1' }, // forma evoluída fêmea/macho
    { species_id: '3', egg_group_id: '1' }, // parceiro
    { species_id: '4', egg_group_id: '13' }, // ditto
    { species_id: '5', egg_group_id: '1' }, // sem gênero
    { species_id: '6', egg_group_id: '15' }, // lendário
  ],
  pokemon_species: [
    { id: '1', identifier: 'baby', gender_rate: '4', hatch_counter: '10', is_baby: '1', evolves_from_species_id: '' },
    { id: '2', identifier: 'adult', gender_rate: '4', hatch_counter: '10', is_baby: '0', evolves_from_species_id: '1' },
    { id: '3', identifier: 'partner', gender_rate: '4', hatch_counter: '20', is_baby: '0', evolves_from_species_id: '' },
    { id: '4', identifier: 'blob', gender_rate: '-1', hatch_counter: '20', is_baby: '0', evolves_from_species_id: '' },
    { id: '5', identifier: 'orb', gender_rate: '-1', hatch_counter: '20', is_baby: '0', evolves_from_species_id: '' },
    { id: '6', identifier: 'myth', gender_rate: '-1', hatch_counter: '120', is_baby: '0', evolves_from_species_id: '' },
  ],
};
const n = { core: { learnMethods: [{ id: 2, identifier: 'egg' }] }, learnsets: new Map([[3, new Map([[10, { '5': { '2': [[1, 0]] }, '7': { '1': [[2, 5]] } }]])]]) } as unknown as Normalized;
const data = buildBreeding(tables, n)!;
const ix = makeBreedingIndex(data);
const pres = (present: string[], ditto: boolean, male: number[]): VersionPresence => ({ present: new Set(present), ditto, maleByGroup: new Set(male) });

describe('Reprodução derivada de dados estruturados', () => {
  it('importa grupos, gênero e linhagem; ausência de tabelas ⇒ null (sem inventar)', () => {
    expect(data.species.adult).toEqual([4, 10, [1], 0, 'baby']);
    expect(buildBreeding({}, n)).toBeNull();
  });
  it('grupos de versões com reprodução vêm apenas de golpes de ovo importados', () => {
    expect(data.breedingVersionGroups).toEqual([5]);
    expect(ix.hasBreeding(5)).toBe(true);
    expect(ix.hasBreeding(7)).toBe(false);
  });
  it('a linhagem usa os grupos dos estágios não-indescobertos (bebê é no-eggs, adulto não)', () => {
    expect(ix.rootOf('adult')).toBe('baby');
    expect(ix.lineGroups('baby')).toEqual([1]);
    expect(ix.lineGroups('myth')).toEqual([]);
  });
  it('par fêmea da linhagem + macho do mesmo grupo permite ovo; sem membro da linhagem, não', () => {
    expect(breedingIn(ix, 'baby', pres(['adult', 'partner'], false, [1]))).toMatchObject({ ok: true, via: 'partner' });
    expect(breedingIn(ix, 'baby', pres(['partner'], false, [1]))).toMatchObject({ ok: false });
    expect(breedingIn(ix, 'baby', pres(['adult'], false, []))).toMatchObject({ ok: false });
  });
  it('Ditto basta para linhagem sem gênero; sem Ditto, não; Ditto não gera Ditto; lendário não se reproduz', () => {
    expect(breedingIn(ix, 'orb', pres(['orb'], true, []))).toMatchObject({ ok: true, via: 'ditto' });
    expect(breedingIn(ix, 'orb', pres(['orb'], false, [1]))).toMatchObject({ ok: false });
    expect(breedingIn(ix, 'blob', pres(['blob'], true, []))).toMatchObject({ ok: false });
    expect(breedingIn(ix, 'myth', pres(['myth'], true, []))).toMatchObject({ ok: false });
  });
});

describe('Requisitos de evolução', () => {
  it('descreve só os campos presentes', () => {
    expect(describeEvolution('level-up', { minLevel: 16 })).toEqual(['Subir de nível', 'nível ≥ 16']);
    expect(describeEvolution('use-item', { item: 'fire-stone' })).toEqual(['Usar item', 'com fire stone']);
    expect(describeEvolution('trade', { heldItem: 'metal-coat' })).toEqual(['Troca', 'segurando metal coat']);
    expect(describeEvolution('level-up', {})).toEqual(['Subir de nível']);
  });
});

const obj = (id: string, kind: 'move' | 'ability'): Objective => ({
  id, module: kind === 'move' ? 'move-dex' : 'ability-dex', title: id, assessment: 'confirmed', species: null, form: null, need: { ...emptyNeed(), ...(kind === 'move' ? { moves: [id] } : { ability: id }) },
  ...(kind === 'move' ? { move: id } : { ability: id }), bank: 'unknown', availability: 'unverified', grade: 'missing', gaps: [], alternatives: [],
});
describe('Candidatos para objetivos abertos', () => {
  const mA = obj('mv:a', 'move'), mB = obj('mv:b', 'move'), ab = obj('ab:x', 'ability');
  const pool: OpenPool = {
    moves: new Map([
      ['mv:a', { s1: [{ vg: 7, level: 10, method: 1 }], s2: [{ vg: 7, level: 5, method: 1 }], s3: [{ vg: 5, level: null, method: 2 }] }],
      ['mv:b', { s1: [{ vg: 7, level: 20, method: 1 }], s2: [{ vg: 9, level: 1, method: 1 }], s3: [{ vg: 5, level: null, method: 2 }] }],
    ]),
    abilities: new Map([['ab:x', { s1: [{ hidden: true, variety: 's1' }] }]]),
  };
  const ctx = (over: Partial<CandidateCtx> = {}): CandidateCtx => ({
    owned: (s) => s === 's2', obtainability: (s) => (s === 's4' ? { status: 'none', bank: 'unknown' } : { status: 'unverified', bank: s === 's1' ? 'required' : 'none' }), nameOf: (s) => s, ...over,
  });
  it('prioriza quem satisfaz mais objetivos e verifica o grupo de versões comum', () => {
    const r = suggestCandidates([mA, mB, ab], pool, ctx());
    const s1 = r.combined.find((c) => c.species === 's1')!;
    expect(s1.objectiveIds.sort()).toEqual(['ab:x', 'mv:a', 'mv:b']);
    expect(s1.simultaneity).toBe('verified');
    expect(s1.learnVg).toBe(7);
    expect(s1.level).toBe(20);
    expect(s1.hiddenAbility).toBe(true);
    expect(r.combined[0]!.species).toBe('s1');
  });
  it('sem grupo de versões comum, os movimentos NÃO são combinados (simultaneidade não demonstrada)', () => {
    const r = suggestCandidates([mA, mB], pool, ctx());
    expect(r.byObjective.get('mv:a')!.find((c) => c.species === 's2')!.objectiveIds).toEqual(['mv:a']);
  });
  it('espécie já possuída ganha prioridade entre candidatos equivalentes', () => {
    const only = suggestCandidates([mA], { moves: new Map([['mv:a', { s1: [{ vg: 7, level: 1, method: 1 }], s2: [{ vg: 7, level: 1, method: 1 }] }]]), abilities: new Map() }, ctx());
    expect(only.byObjective.get('mv:a')![0]!.species).toBe('s2');
  });
  it('movimento só por ovo exige linhagem que se reproduz; espécie sem obtenção é excluída', () => {
    const noBreed = suggestCandidates([mA, mB], pool, ctx({ canBreed: (s) => s !== 's3' }));
    expect(noBreed.byObjective.get('mv:a')!.some((c) => c.species === 's3')).toBe(false);
    const withBreed = suggestCandidates([mA, mB], pool, ctx({ canBreed: () => true }));
    const s3 = withBreed.byObjective.get('mv:a')!.find((c) => c.species === 's3')!;
    expect(s3.needsBreeding).toBe(true);
    const none = suggestCandidates([mA], { moves: new Map([['mv:a', { s4: [{ vg: 7, level: 1, method: 1 }] }]]), abilities: new Map() }, ctx());
    expect(none.byObjective.get('mv:a')).toEqual([]);
  });
  it('limita a 4 movimentos por exemplar e sempre registra a ressalva de transferência', () => {
    const five = ['m1', 'm2', 'm3', 'm4', 'm5'].map((m) => obj(`mv:${m}`, 'move'));
    const p: OpenPool = { moves: new Map(five.map((o) => [o.id, { s1: [{ vg: 7, level: 1, method: 1 }] }])), abilities: new Map() };
    const c = suggestCandidates(five, p, ctx()).combined[0]!;
    expect(c.moveIds).toHaveLength(4);
    expect(c.caveats.join(' ')).toContain('transferências');
    expect(c.caveats.join(' ')).toContain('não cabem');
  });
});

import { generateCandidates, type ImportedView } from '../src/domain/origin-candidates';
import { catalog } from './helpers';

describe('Candidatos por reprodução no motor de origens', () => {
  const view = (withBreeding: boolean): ImportedView => ({
    versions: [{ id: 1, identifier: 'sun', generationId: 7, regionIds: [1] }],
    generationRegion: new Map([[7, 1]]),
    species: [{ id: 1, identifier: 'baby', generationId: 7, evolvesFromId: null }, { id: 2, identifier: 'adult', generationId: 7, evolvesFromId: 1 }, { id: 4, identifier: 'blob', generationId: 7, evolvesFromId: null }],
    encounterMethods: (id) => (id === 2 ? new Map([['sun', ['walk']]]) : id === 4 ? new Map([['sun', ['walk']]]) : new Map()),
    ...(withBreeding ? { breeding: { index: ix, presence: () => pres(['adult', 'blob'], true, []), versionGroupOf: () => 5 } } : {}),
  });
  it('sem dados de reprodução, a espécie-bebê continua sem candidatos (nada é inventado)', () => {
    expect(generateCandidates({ catalog }, view(false)).get('baby')).toEqual([]);
  });
  it('com linhagem obtenível + Ditto na versão, gera candidato "breeding" marcado como inferido e com ressalvas', () => {
    const c = generateCandidates({ catalog }, view(true));
    const b = c.get('baby')!.filter((x) => x.acquisition === 'breeding');
    expect(b.length).toBeGreaterThan(0);
    expect(b[0]!.grade).toBe('inferred');
    expect(b[0]!.start).toBe('game:sun');
    expect(b[0]!.notes).toContain('breeding-origin-assumed-game-where-egg-received');
    expect(b[0]!.notes).toContain('baby-incense-or-item-unverified');
    // Ditto não gera Ditto; espécie com encontro direto na versão não ganha candidato redundante
    expect(c.get('blob')!.some((x) => x.acquisition === 'breeding')).toBe(false);
    expect(c.get('adult')!.some((x) => x.acquisition === 'breeding')).toBe(false);
  });
});
