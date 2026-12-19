import { expect, test } from 'vitest';
import { dexShortcuts, indexDexSearch, searchDex } from '../src/domain/dex-search';

// Termos e números sintéticos para cobrir a mecânica da busca.
const index = indexDexSearch([
  { id: 25, names: ['Super Alpa'] },
  { id: 6, names: ['Alpano'] },
  { id: 5, names: ['Alpá'] },
  { id: 8, names: ['Alpa♀'] },
  { id: 8, names: ['Alpa♂', 'alpa-m'] },
  { id: 1, names: ['Tri-Key'] },
], (entry) => ({ number: entry.id, names: entry.names }));

test('prioriza nome exato, prefixo e ocorrência parcial', () => {
  expect(searchDex(index, 'ALPA').hits.map((e) => e.names[0])).toEqual(['Alpá', 'Alpano', 'Alpa♀', 'Alpa♂', 'Super Alpa']);
});

test('ignora separadores e acentos, mantendo os símbolos de sexo distintos', () => {
  expect(searchDex(index, 'tri key').hits[0]?.id).toBe(1);
  expect(searchDex(index, 'alpa♂').hits.map((e) => e.names[0])).toEqual(['Alpa♂']);
  expect(searchDex(index, 'alpa♀').hits.map((e) => e.names[0])).toEqual(['Alpa♀']);
});

test('combina números e intervalos inclusivos sem duplicar formas', () => {
  expect(searchDex(index, '#025, 8–5; 0001, 5').hits.map((e) => e.id)).toEqual([1, 5, 6, 8, 8, 25]);
  expect(searchDex(index, ' #0005 ').hits.map((e) => e.id)).toEqual([5]);
  expect(searchDex(index, '999').hits).toEqual([]);
  expect(searchDex(index, '  # ').active).toBe(false);
});

test('reserva um atalho por espécie antes de completar com formas', () => {
  const matches = searchDex(index, '8,25').hits;
  expect(dexShortcuts(matches, (entry) => entry.id, 2).map((entry) => entry.names[0])).toEqual(['Alpa♀', 'Super Alpa']);
  expect(dexShortcuts(matches, (entry) => entry.id)).toEqual(matches);
});
