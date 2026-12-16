import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeCandidates, filterSpecies, groupOrigins, originLabel, originVersionIdentifier, encounterLines } from '../src/data/origins-view';
import type { SpeciesEntry } from '../src/data/catalog';
import { goalSchema } from '../src/progress/schema';
import { validate } from '../src/schema/core';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../public/data/v1/${p}`, import.meta.url), 'utf8'));
const index = read('index.json');
const species: SpeciesEntry[] = index.rows.map(([id, identifier, name, generationId, evolvesFromId, varieties, flags]: SpeciesEntry[keyof SpeciesEntry][]) => ({ id, identifier, name, generationId, evolvesFromId, varieties, flags }));
const regionOf = new Map<number, number | null>(read('core.json').generations.map((g: { id: number; regionId: number | null }) => [g.id, g.regionId]));

describe('Origin Living Dex — dados reais da interface', () => {
  it('1025 espécies; todas têm sprite padrão e ids válidos para o progresso', () => {
    expect(species).toHaveLength(1025);
    const sprites = new Set<number>(read('sprites.json').defaultFront);
    expect(species.filter((s) => !sprites.has(s.id)).map((s) => s.identifier)).toEqual([]);
    for (const s of species) {
      const g = { id: `goal:old-${s.identifier}`, module: 'origin-living-dex', kind: 'specimen', subjectId: `species:${s.identifier}`, desiredOriginId: 'version:ultra-sun', state: 'pending', updatedAt: '2026-12-16T00:00:00Z' };
      expect(validate(goalSchema, g).ok, s.identifier).toBe(true);
    }
  });

  it('busca por número e nome (sem acento/caixa) e filtros combinados', () => {
    const f = (query: string, extra = {}) => filterSpecies(species, { query, generation: null, region: null, state: null, ...extra }, regionOf, () => 'pending');
    expect(f('25').map((s) => s.id)).toContain(25);
    expect(f('#0025')[0]?.identifier).toBe('pikachu');
    expect(f('PIKA').map((s) => s.identifier)).toContain('pikachu');
    expect(f('', { generation: 1 })).toHaveLength(151);
    expect(f('', { region: 2 }).every((s) => s.generationId === 2)).toBe(true);
    expect(f('', { state: 'obtained' })).toHaveLength(0);
    expect(f('zzzz')).toHaveLength(0);
  });

  it('origens: ordem do motor, preferencial é a primeira e origens `version:` têm rótulo', () => {
    const shard = read('origins/s00.json').species.caterpie;
    const opts = groupOrigins(decodeCandidates(shard));
    expect(opts[0]!.origin).toBe('game:red-vc');
    expect(new Set(opts.map((o) => o.origin)).size).toBe(opts.length);
    expect(opts.some((o) => o.origin.startsWith('version:'))).toBe(true);
    const names = new Map([['red', 'Red'], ['ultra-sun', 'Ultra Sun']]);
    expect(originLabel('game:red-vc', names)).toBe('Red (VC)');
    expect(originLabel('version:ultra-sun', names)).toBe('Ultra Sun');
    expect(originLabel('unknown', names)).toBe('Origem desconhecida');
    expect(originVersionIdentifier('game:red-vc')).toBe('red');
  });

  it('encontros: locais, níveis, chance e condições; chance nula permanece desconhecida', () => {
    const core = read('core.json');
    const loc = read('locations.json');
    const rows = read('encounters/g1.json')['10'];
    const red = core.versions.find((v: { identifier: string }) => v.identifier === 'red').id;
    const lines = encounterLines(rows, red, core, loc);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((l) => l.location && l.method && l.minLevel <= l.maxLevel)).toBe(true);
    expect(encounterLines(rows, 99999, core, loc)).toEqual([]); // sem dados ≠ impossível: lista vazia, tratada na UI
  });
});
