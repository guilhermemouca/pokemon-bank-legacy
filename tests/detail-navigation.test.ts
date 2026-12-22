import { expect, test } from 'vitest';
import { detailNeighbors } from '../src/domain/detail-navigation';

test('navega pela ordem dos resultados e distingue o próximo faltante', () => {
  const keys = ['a', 'c', 'e', 'g'];
  expect(detailNeighbors(keys, 'c', ['a', 'b', 'c', 'd', 'e', 'f', 'g'], (key) => key === 'g')).toEqual({
    index: 1, prev: 'a', next: 'e', nextMissing: 'g',
  });
});

test('mantém a posição de uma entrada que saiu do filtro após registrar progresso', () => {
  const previous = ['a', 'c', 'e', 'g'];
  expect(detailNeighbors(['a', 'g'], 'c', previous, () => true)).toEqual({
    index: -1, prev: 'a', next: 'g', nextMissing: 'g',
  });
  expect(detailNeighbors(['a'], 'g', previous, () => true).next).toBeUndefined();
});

test('um detalhe aberto fora do recorte só pode avançar para resultados visíveis', () => {
  expect(detailNeighbors(['a'], 'b', ['a'], () => true)).toEqual({
    index: -1, prev: undefined, next: 'a', nextMissing: 'a',
  });
  expect(detailNeighbors([], 'b', ['a', 'b'], () => true).next).toBeUndefined();
});

test('próximo faltante volta ao início quando só há pendências para trás', () => {
  expect(detailNeighbors(['a', 'b', 'c'], 'c', [], (key) => key === 'a').nextMissing).toBe('a');
});
