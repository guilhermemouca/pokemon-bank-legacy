import { expect, test } from 'vitest';
import { nearestOccupied, nextMatchingBox, occupiedInDirection } from '../src/domain/box-navigation';

const occupied = (...positions: number[]) => Array.from({ length: 30 }, (_, slot) => positions.includes(slot) ? {} : null);

test('setas pulam vagas reservadas sem trocar de linha ou coluna', () => {
  const slots = occupied(1, 4, 6, 13, 19, 29);
  expect(occupiedInDirection(slots, 1, 'ArrowRight')).toBe(4);
  expect(occupiedInDirection(slots, 4, 'ArrowRight')).toBeNull();
  expect(occupiedInDirection(slots, 1, 'ArrowDown')).toBe(13);
  expect(occupiedInDirection(slots, 19, 'ArrowUp')).toBe(13);
});

test('limites e troca de caixa encontram posições ocupadas', () => {
  const slots = occupied(3, 8, 11, 25);
  expect(occupiedInDirection(slots, 11, 'Home')).toBe(8);
  expect(occupiedInDirection(slots, 8, 'End')).toBe(11);
  expect(occupiedInDirection(slots, 11, 'Home', true)).toBe(3);
  expect(occupiedInDirection(slots, 11, 'End', true)).toBe(25);
  expect(nearestOccupied(slots, 9)).toBe(8);
  expect(nearestOccupied(occupied(), 9)).toBeNull();
});

test('próxima caixa ignora as já visíveis e retoma do início', () => {
  const matches = [true, false, true, false, true];
  expect(nextMatchingBox(matches, 0, 2)).toBe(2);
  expect(nextMatchingBox(matches, 3, 2)).toBe(0);
  expect(nextMatchingBox(matches, 0, 5)).toBeNull();
  expect(nextMatchingBox([false, true, true, false], 1, 2)).toBeNull();
});
