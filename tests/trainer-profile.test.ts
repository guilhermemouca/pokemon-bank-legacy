import { expect, it } from 'vitest';
import { applicableProfiles, canonicalGame, defaultTrainer, gameOptions, normalizeProfiles } from '../src/progress/trainer-profiles';
import { trainerPortrait } from '../src/domain/trainer-art';

// Perfis fictícios e valores de identificação sintéticos.
const data = normalizeProfiles({
  nickname: 'Base', homeId: '001234', friendCode: 'SW-0000-1111-2222',
  profiles: [
    { id: 'a', name: 'Alpha', games: ['game:omega-ruby'], gender: 'male', trainerId: '00012' },
    { id: 'b', name: 'Beta', games: ['version:alpha-sapphire'], gender: 'female' },
    { id: 'c', name: 'Antigo', games: ['game:go'] },
  ],
});

it('resolve a edição exata e usa o ID do HOME quando falta o ID do jogo', () => {
  expect(defaultTrainer(data, 'version:omega-ruby')).toMatchObject({ name: 'Alpha', trainerId: '00012' });
  expect(defaultTrainer(data, 'game:alpha-sapphire')).toMatchObject({ name: 'Beta', trainerId: '001234' });
  expect(defaultTrainer(data)).toMatchObject({ name: 'Base', trainerId: '001234' });
  expect(defaultTrainer(data, 'group:hoenn-gen6').name).toBe('Base');
  expect(applicableProfiles(data, 'group:hoenn-gen6')).toHaveLength(2);
  expect(applicableProfiles(data, 'game:omega-ruby')).toHaveLength(1);
});

it('unifica GO sem invalidar vínculos antigos', () => {
  expect(gameOptions.filter(g => g.name === 'Pokémon GO')).toHaveLength(1);
  expect(canonicalGame('version:go')).toBe(canonicalGame('game:pokemon-go'));
  expect(defaultTrainer(data, 'game:pokemon-go').name).toBe('Antigo');
});

it('mantém o retrato adequado à edição e rejeita URLs externas como avatar pessoal', () => {
  const restored = normalizeProfiles(JSON.parse(JSON.stringify(data)));
  expect(restored.friendCode).toBe(data.friendCode);
  expect(trainerPortrait(restored.profiles[0]!)).toMatch(/brendan\.png$/);
  expect(trainerPortrait(restored.profiles[1]!)).toMatch(/may\.png$/);
  expect(normalizeProfiles({ avatar: 'https://example.org/a.png' }).avatar).toBeUndefined();
});
