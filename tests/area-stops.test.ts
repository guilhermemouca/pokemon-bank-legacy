import { areaAccess, directions } from '../src/domain/area-links';
import { expect, it } from 'vitest';
import { areaStops, encounterPeriod, matchesClock } from '../src/domain/area-stops';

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

it('distingue os limites de manhã, dia e noite por geração', () => {
  expect([3, 4, 9, 10, 17, 18].map(hour => encounterPeriod(hour, 2)))
    .toEqual(['Time Night', 'Time Morning', 'Time Morning', 'Time Day', 'Time Day', 'Time Night']);
  expect(encounterPeriod(19, 4)).toBe('Time Day');
  expect(encounterPeriod(20, 4)).toBe('Time Night');
});

it('preserva o método sem restrição ao ocultar um encontro noturno', () => {
  const lines = [line, { ...line, conditions: [], method: 'Surf' }];
  expect([...areaStops(lines, '', labels, 'Time Day')[0]!.targets.get(1)!]).toEqual(['Surfe']);
  expect(areaStops(lines, '', labels, 'all')[0]!.targets.get(1)!.size).toBe(2);
  expect(areaStops([line], '', labels, 'Time Day')).toHaveLength(0);
});

it('respeita minutos e faixas que atravessam a meia-noite', () => {
  const now = new Date(2026, 0, 1, 3, 20);
  expect(matchesClock('Time 21 00 To 03 59', 'clock', now)).toBe(true);
  expect(matchesClock('Time Minute 00 To 19', 'clock', now)).toBe(false);
  expect(matchesClock('Time Minute 20 To 39', 'clock', now)).toBe(true);
});

it('separa rotas homônimas e pesquisa pela região e por Rota', () => {
  const kanto = { ...line, location: 'Route 1', locationSlug: 'kanto-route-1', mapRegion: 'Kanto' };
  const unova = { ...kanto, locationSlug: 'unova-route-1', mapRegion: 'Unova' };
  expect(areaStops([kanto, unova], 'rota 1', labels)).toHaveLength(2);
  expect(areaStops([kanto, unova], 'unova', labels)[0]?.slug).toBe('unova-route-1');
  expect(directions('kanto-route-1', 'red')).toEqual(['Viridian City','','','Pallet Town']);
  expect(directions('unova-route-1', 'black')?.[3]).toBe('Nuvema Town');
  expect(directions('kanto-route-23', 'crystal')?.[3]).toBe('Victory Road');
  expect(directions('desconhecido', 'red')).toBeUndefined();
});

it('busca rotas pelo número exato e ordena sem confundir 2 e 10', () => {
  const lines = [10, 1, 2].map(n => ({ ...line, location: 'Route ' + n }));
  expect(areaStops(lines, 'rota 01', labels).map(x => x.name)).toEqual(['Route 1 · Sul']);
  expect(areaStops(lines, 'route 1', labels)).toHaveLength(1);
  expect(areaStops(lines, '', labels, 'all', new Date(), '', 'name').map(x => x.name))
    .toEqual(['Route 1 · Sul','Route 2 · Sul','Route 10 · Sul']);
});
it('combina método e horário antes de agrupar', () => {
  const lines = [line, { ...line, method: 'Surf', conditions: [] }];
  expect(areaStops(lines, '', labels, 'Time Day', new Date(), 'Walk')).toHaveLength(0);
  expect([...areaStops(lines, '', labels, 'all', new Date(), 'Surf')[0]!.targets.get(1)!]).toEqual(['Surfe']);
});
it('distingue os acessos por edição sem substituir os remakes', () => {
  expect(directions('mt-moon', 'red')?.[1]).toBe('Route 4');
  expect(directions('mt-moon', 'gold')?.[1]).toBe('Route 3');
  expect(directions('fuchsia-city', 'silver')?.[0]).toBe('');
  expect(areaAccess('union-cave','crystal')).toContain('Ruins of Alph');
  expect(areaAccess('roaming-johto','gold')).toContain('itinerante');
  expect(areaAccess('johto-route-45','heartgold')).toBeUndefined();
});

it('combina local, espécie e método em qualquer ordem sem misturar rotas', () => {
  const routes = [1,10].map(n => ({ ...line, location: 'Route ' + n, mapRegion: 'Kanto' }));
  expect(areaStops(routes, 'alfa rota 01 kanto pé', labels).map(s => s.name)).toEqual(['Route 1 · Sul']);
  expect(areaStops(routes, 'alfa rota 1 surfe', labels)).toHaveLength(0);
});
it('separa regiões e descarta encontros de outra região mesmo com nome igual', () => {
  const rows = ['Kanto','Johto'].map(mapRegion => ({...line, mapRegion, locationSlug: mapRegion}));
  expect(areaStops(rows, '', labels, 'all', new Date(), '', 'count', {region:'Johto'}).map(s => s.region)).toEqual(['Johto']);
  expect(areaStops(rows, '', labels, 'all', new Date(), '', 'count', {region:''})).toHaveLength(2);
});
it('mantém nível, método, período e chance no mesmo encontro', () => {
  const rows = [line, {...line, conditions:['Time Day'], method:'Surf', chance:15, minLevel:3}];
  const areas = areaStops(rows, '', labels, 'all', new Date(), '', 'count', {details:true});
  expect([...areas[0]!.targets.get(1)!]).toEqual(['A pé · Noite · Nv. 1–3 · Chance desconhecida','Surfe · Dia · Nv. 3 · 15%']);
  expect([...areaStops(rows, '', labels, 'Time Night', new Date(), '', 'count', {details:true})[0]!.targets.get(1)!])
    .toEqual(['A pé · Noite · Nv. 1–3 · Chance desconhecida']);
});
it('distingue chance zero de chance ausente e preserva o resumo', () => {
  const rows = [{...line,chance:0}];
  expect([...areaStops(rows, '', labels, 'all', new Date(), '', 'count', {details:true})[0]!.targets.get(1)!])
    .toEqual(['A pé · Noite · Nv. 1–3 · 0%']);
  expect([...areaStops(rows, '', labels)[0]!.targets.get(1)!]).toEqual(['A pé · Noite']);
});
