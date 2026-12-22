import { expect, test } from 'vitest';
import { localDay } from '../src/domain/local-date';

test('usa o dia do aparelho, não o dia UTC', () => {
  const late = new Date(2026, 11, 22, 23, 30);
  expect(localDay(late.toISOString())).toBe('2026-12-22');
});
