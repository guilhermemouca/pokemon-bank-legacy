import { cdnUrl } from '../domain/mirror';

// Referências externas, sem redistribuir as imagens. Ver DATA_SOURCES.
const root = 'https://www.nintendo.com/eu/media/images/';
const square = (path: string) => root + '11_square_images/games_18/' + path + '_image500w.jpg';
const gb = (game: string) => square('virtual_console_nintendo_3ds_8/SQ_3DSVC_Pokemon' + game + '_enGB');
const gbc = (game: string) => square('game_boy_color_6/SQ_GBC_Pokemon' + game + '_enGB');
const gba = (game: string) => square('game_boy_advance_9/SQ_GBA_Pokemon' + game + '_enGB');
const ds = (game: string) => square('nintendo_dsiware_9/nintendo_ds_18/SQ_NDS_Pokemon' + game + '_enGB');
const threeDS = (game: string) => square('nintendo_3ds_26/SQ_3DS_Pokemon' + game + (game.length === 1 ? '' : '_enGB'));
const sw = (game: string) => square('nintendo_switch_5/SQ_NSwitch_Pokemon' + game + '_enGB');
const pack = root + 'migration/games_7/packshot/';
const box = (platform: string, name: string) =>
  cdnUrl('https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_' + platform + '/master/Named_Boxarts/' + encodeURIComponent(name) + '.png');

export const covers: Readonly<Record<string, string>> = {
  red: gb('Red'), blue: gb('Blue'), yellow: gb('Yellow'),
  redjapan: box('Game_Boy', 'Pocket Monsters - Aka (Japan) (Rev 1) (SGB Enhanced)'),
  greenjapan: box('Game_Boy', 'Pocket Monsters - Midori (Japan) (SGB Enhanced)'),
  bluejapan: box('Game_Boy', 'Pocket Monsters - Ao (Japan) (SGB Enhanced)'),
  gold: gbc('Gold'), silver: gbc('Silver'), crystal: gbc('Crystal'),
  ruby: gba('Ruby'), sapphire: gba('Sapphire'), emerald: gba('Emerald'),
  firered: pack + 'gameboyadvance_1/other_5/pokmon_firered_rdax_90x90_image500w.png',
  leafgreen: pack + 'gameboyadvance_1/other_5/pokmon_leafgreen_rdax_90x90_image500w.png',
  colosseum: box('GameCube', 'Pokemon Colosseum (USA)'),
  xd: box('GameCube', 'Pokemon XD - Gale of Darkness (USA)'),
  diamond: pack + 'nintendods_1/square_5/pokemon_diamond_image500w.png',
  pearl: pack + 'nintendods_1/square_5/pokemon_perla_image500w.png',
  platinum: ds('Platinum'), heartgold: ds('HeartGold'), soulsilver: ds('SoulSilver'),
  black: ds('Black'), white: ds('White'), white2: ds('_White2'),
  black2: root + '05_packshots/games_13/nintendo_ds_6/PS_NDS_PokemonBlackAndWhite2_BLACK_enGB_image500w.png',
  x: threeDS('X'), y: threeDS('Y'), omegaruby: threeDS('OmegaRuby'), alphasapphire: threeDS('AlphaSapphire'),
  sun: threeDS('Sun'), moon: threeDS('Moon'), ultrasun: threeDS('UltraSun'), ultramoon: threeDS('UltraMoon'),
  letsgopikachu: sw('LetsGoPikachu'), letsgoeevee: sw('LetsGoEevee'),
  sword: sw('Sword'), shield: sw('Shield'), brilliantdiamond: sw('Diamond'), shiningpearl: sw('ShiningPearl'),
  legendsarceus: square('nintendo_switch_5/SQ_NSwitch_PokemonLegendsArceus_EN'),
  scarlet: square('nintendo_switch_5/1x1_NSwitch_PokemonScarletViolet_Scarlet_enGB'),
  violet: square('nintendo_switch_5/1x1_NSwitch_PokemonScarletViolet_Violet_enGB'),
  legendsza: root + 'assets/nintendo_switch_games/pokemonlegendsza/1x1_NSwitch2_PokemonLegendsZA_KV_GB_en_image500w.jpg',
  fireredswitch: root + 'assets/nintendo_switch_games/pokemonfireredleafgreen/1x1_NSwitch_PokemonFireRed_UK_image500w.jpg',
  leafgreenswitch: root + 'assets/nintendo_switch_games/pokemonfireredleafgreen/1x1_NSwitch_PokemonLeafGreen_UK_image500w.jpg',
  go: square('smart_device_6/SQ_SmartDevice_PokemonGo_London_enGB'),
  champions: root + 'assets/nintendo_switch_games/pokemonchampions/1x1_NSwitch_PokemonChampions_image500w.jpg',
  sunmoondemo: square('nintendo_3ds_26/SQ_3DS_PokemonSunMoon_Alternative_06'),
  home: square('smart_device_6/SQ_SmartDevice_PokemonHOME'),
};

function key(title: string) {
  return title.toLowerCase().replace(/^(game|version|group):/, '').replace(/^pok[eé]mon[:\s-]*/, '')
    .replace(/[-: ]vc$/, '').replace(/[^a-z0-9]/g, '');
}

export function gameArt(id: string, name: string) {
  const direct = covers[key(id)];
  if (direct) return [direct];
  if (key(id) === 'homegift') return [covers.home!];
  return name.split(' · ')[0]!.split(/\s*(?:\/| & | and )\s*/i)
    .map(title => {
      const edition = key(title);
      if (edition === 'megadimension') return covers.legendsza;
      // As expansões usam a arte da edição base indicada pelo catálogo.
      return covers[edition] ?? covers[key(title.split(':')[0]!)];
    }).filter((src): src is string => !!src);
}
