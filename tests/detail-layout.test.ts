import { expect, it } from 'vitest';
import { fitsDetails } from '../src/app/useDetailLayout';

it.each([400, 440, 480, 500])('reserva 560 px para a lista junto ao guia de %i px', guide => {
  expect(fitsDetails(guide + 559, guide)).toBe(false);
  expect(fitsDetails(guide + 560, guide)).toBe(true);
  expect(fitsDetails(360, guide)).toBe(false);
});

it('alterna o guia conforme o espaço ocupado pela navegação na mesma janela', () => {
  expect(fitsDetails(1200 - 272, 480)).toBe(false);
  expect(fitsDetails(1200 - 68, 480)).toBe(true);
});
