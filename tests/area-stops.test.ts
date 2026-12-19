import { expect, it } from 'vitest';
import { areaStops } from '../src/domain/area-stops';

// Encontros sintéticos, sem fatos do catálogo.
const line = {
  id: '1', location: 'Ilha', area: 'Sul', method: 'Walk', pokemonId: 1,
  minLevel: 1, maxLevel: 3, chance: null, conditions: ['Time Night']
};
const labels = new Map([[1, ['Alfa', 'Alfa (fêmea)']], [2, ['Beta']]]);

it('filtra horários e métodos traduzidos e mantém somente contextos correspondentes', () => {
  const lines = [line, { ...line, method: 'Surf', conditions: [] }];
  expect([...areaStops(lines, 'noite', labels)[0]!.targets.get(1)!]).toEqual(['A pé · Noite']);
  expect(areaStops(lines, 'surfe', labels)).toHaveLength(1);
  expect(areaStops(lines, 'femea', labels)).toHaveLength(1);
});

it('ordena por variedades pendentes e retira um alvo de todas as áreas', () => {
  const lines = [line, line, { ...line, area: 'Norte' }, { ...line, pokemonId: 2 }];
  const stops = areaStops(lines, '', labels);
  expect(stops.map(stop => stop.targets.size)).toEqual([2, 1]);
  expect(areaStops(lines, '', new Map([[2, ['Beta']]])).map(stop => stop.name)).toEqual(['Ilha · Sul']);
});
