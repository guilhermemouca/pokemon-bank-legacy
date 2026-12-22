import { expect, test } from 'vitest';
import { dailyIndex, eventsOfDay, ribbonOfDay, unovaSeason, forecast, skyAt } from '../src/domain/game-calendar';

test('eventos e fita seguem o dia da semana', () => {
  expect(ribbonOfDay(2)).toEqual({ name: 'Shock Ribbon', johto: 'Tuscany, Route 29' });
  expect(eventsOfDay(5).map((e) => e.id)).toContain('lapras');
  expect(eventsOfDay(2).map((e) => e.id)).not.toContain('lapras');
});

test('estações de Unova ', () => {
  expect([0, 1, 2, 3, 11].map(unovaSeason)).toEqual(['Primavera', 'Verão', 'Outono', 'Inverno', 'Inverno']);
});

test('Pokémon do dia é estável na data', () => {
  expect(dailyIndex(new Date(2026, 11, 22, 1), 1025)).toBe(dailyIndex(new Date(2026, 11, 22, 23), 1025));
  expect(dailyIndex(new Date(2026, 11, 22), 1025)).not.toBe(dailyIndex(new Date(2026, 11, 23), 1025));
});

test('clima por data, sem climas permanentes', () => {
  expect(forecast('driftveil', new Date(2026, 11, 22)).map((d) => d.sky)).toEqual(['snow', 'snow', 'snow', 'clear', 'clear']);
  expect(skyAt('driftveil', new Date(2026, 11, 18))).toBe('hail');
  expect(skyAt('mistralton', new Date(2026, 1, 9))).toBe('rain');
  expect(skyAt('driftveil', new Date(2026, 1, 9))).toBe('clear');
  expect(skyAt('rage', new Date(2026, 11, 23))).toBe('clear');
  expect(skyAt('rage', new Date(2026, 11, 22))).toBe('rain');
});
