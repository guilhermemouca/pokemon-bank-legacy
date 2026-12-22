import { expect, test } from 'vitest';
import { dailyIndex, eventsOfDay, johtoPeriod, ribbonOfDay, unovaSeason, weatherSpots } from '../src/domain/game-calendar';

test('eventos e fita seguem o dia da semana', () => {
  expect(ribbonOfDay(2)).toEqual({ name: 'Shock Ribbon', johto: 'Tuscany, Route 29' });
  expect(eventsOfDay(5).map((e) => e.id)).toContain('lapras');
  expect(eventsOfDay(2).map((e) => e.id)).not.toContain('lapras');
});

test('estações de Unova, períodos de Johto e Lake of Rage', () => {
  expect([0, 1, 2, 3, 11].map(unovaSeason)).toEqual(['Primavera', 'Verão', 'Outono', 'Inverno', 'Inverno']);
  expect([4, 10, 20, 3].map(johtoPeriod)).toEqual(['Manhã', 'Dia', 'Noite', 'Noite']);
  expect(weatherSpots(new Date(2026, 11, 23))[0]!.sky).toBe('clear');
  expect(weatherSpots(new Date(2026, 11, 22))[0]!.sky).toBe('rain');
});

test('Pokémon do dia é estável na data', () => {
  expect(dailyIndex(new Date(2026, 11, 22, 1), 1025)).toBe(dailyIndex(new Date(2026, 11, 22, 23), 1025));
  expect(dailyIndex(new Date(2026, 11, 22), 1025)).not.toBe(dailyIndex(new Date(2026, 11, 23), 1025));
});
