import { expect, test } from 'vitest';
import { gameOptions } from '../src/progress/trainer-profiles';
import { gameArt } from '../src/ui/gameArt';

test('cada edição de treinador tem arte própria ou da edição base', () => {
  for (const game of gameOptions) {
    const images = gameArt(game.id, game.name);
    expect(images, game.id).toHaveLength(1);
    expect(images[0]).toMatch(/^https:\/\//);
  }
});

test('pares conservam a ordem das capas e as edições japonesas têm arte distinta', () => {
  const red = gameArt('game:red', 'Red');
  const blue = gameArt('game:blue', 'Blue');
  expect(gameArt('1', 'Red / Blue')).toEqual([...red, ...blue]);
  expect(gameArt('game:red-japan', 'Red')).not.toEqual(red);
  expect(gameArt('game:red-vc', 'Red VC')).toEqual(red);
  expect(gameArt('all', 'Jogo: todos')).toEqual([]);
});
