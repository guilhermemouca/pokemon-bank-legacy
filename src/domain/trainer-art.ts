import { memberKey } from './origin-equivalence';
import type { TrainerProfile } from '../progress/trainer-profiles';

const pairs: [string, string, string][] = [
  ['red blue yellow red-japan green-japan blue-japan', 'red-gen1', ''],
  ['gold silver', 'ethan-gen2', ''],
  ['crystal', 'ethan-gen2c', 'kris-gen2'],
  ['ruby sapphire', 'brendan-gen3rs', 'may-gen3rs'],
  ['emerald', 'brendan-gen3', 'may-gen3'],
  ['firered leafgreen firered-switch leafgreen-switch', 'red-gen3', 'leaf-gen3'],
  ['diamond pearl brilliant-diamond shining-pearl', 'lucas', 'dawn'],
  ['platinum', 'lucas-gen4pt', 'dawn-gen4pt'],
  ['heartgold soulsilver', 'ethan', 'lyra'],
  ['black white', 'hilbert', 'hilda'],
  ['black-2 white-2', 'nate', 'rosa'],
  ['x y', 'calem', 'serena'],
  ['omega-ruby alpha-sapphire', 'brendan', 'may'],
  ['sun moon', 'elio', 'selene'],
  ['ultra-sun ultra-moon', 'elio-usum', 'selene-usum'],
  ['lets-go-pikachu lets-go-eevee', 'chase', 'elaine'],
  ['sword shield', 'victor', 'gloria'],
  ['legends-arceus', 'rei', 'akari'],
];

export function trainerPortrait(profile: TrainerProfile) {
  if (profile.games.length !== 1 || !profile.gender) return;
  const game = memberKey(profile.games[0]!)?.replace(/:vc$/, '');
  if (!game) return;
  const pair = pairs.find(([games]) => games.split(' ').includes(game));
  const sprite = pair?.[profile.gender === 'male' ? 1 : 2];
  return sprite ? 'https://play.pokemonshowdown.com/sprites/trainers/' + sprite + '.png' : undefined;
}
