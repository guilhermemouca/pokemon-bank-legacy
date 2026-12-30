import type { HcChallenge } from '../catalog/hc';
import { TYPE_NAME } from './movedex';

/**
 * Imagem de cada HOME Challenge, tirada do próprio texto da tarefa: os Pokémon citados, a Poké Ball, o tipo, a nature ou os jogos.
 * É só ilustração. Não acrescenta requisito, e o que o texto não diz cai em um símbolo genérico.
 */
export interface ArtFace { id: number; species: number; formKey?: string; female?: boolean }
export type NatureStat = 'Atk' | 'Def' | 'SpA' | 'SpD' | 'Spe';
export type ArtSymbol = 'ball' | 'bank' | 'star' | 'ribbon' | 'effort' | 'trade' | 'room' | 'globe' | 'box' | 'news' | 'label' | 'sticker' | 'gift' | 'calendar' | 'points' | 'user' | 'voice' | 'ability' | 'alpha' | 'move';
export type ArtPicture =
  | { kind: 'faces'; faces: ArtFace[]; trade: boolean; star: boolean }
  | { kind: 'ball'; item: string }
  | { kind: 'type'; typeId: number }
  | { kind: 'class'; classId: number }
  | { kind: 'nature'; up: NatureStat | null; down: NatureStat | null }
  | { kind: 'contest'; quality: string }
  /** Só os jogos: completar uma Pokédex, mover entre dois títulos. */
  | { kind: 'games' }
  | { kind: 'symbol'; symbol: ArtSymbol };
/** `games`: chaves das capas de `ui/gameArt`. */
export interface ChallengeArt { picture: ArtPicture; games: string[] }

const STATS: NatureStat[] = ['Atk', 'Def', 'Spe', 'SpA', 'SpD'];
/** Ordem dos jogos: cinco por atributo que sobe, na ordem do que desce (conferida em `natures.csv` da PokéAPI, 2026-12-30). */
const NATURE_ORDER = 'hardy lonely brave adamant naughty bold docile relaxed impish lax timid hasty serious jolly naive modest mild quiet bashful rash calm gentle sassy careful quirky'.split(' ');
/** Atk, Def, Spe, SpA, SpD é a ordem interna do atributo que sobe e do que desce. */
const DOWN: Record<string, NatureStat> = {
  lonely: 'Def', brave: 'Spe', adamant: 'SpA', naughty: 'SpD', bold: 'Atk', relaxed: 'Spe', impish: 'SpA', lax: 'SpD', timid: 'Atk', hasty: 'Def', jolly: 'SpA', naive: 'SpD',
  modest: 'Atk', mild: 'Def', quiet: 'Spe', rash: 'SpD', calm: 'Atk', gentle: 'Def', sassy: 'Spe', careful: 'SpA',
};
export function natureStats(nature: string): { up: NatureStat | null; down: NatureStat | null } {
  const down = DOWN[nature] ?? null;
  return { up: down ? STATS[Math.floor(NATURE_ORDER.indexOf(nature) / 5)]! : null, down };
}

/** Iniciais por região (ids da Pokédex nacional). */
const STARTERS: Record<string, number[]> = {
  kanto: [1, 4, 7], johto: [152, 155, 158], hoenn: [252, 255, 258], sinnoh: [387, 390, 393], unova: [495, 498, 501], kalos: [650, 653, 656], alola: [722, 725, 728], galar: [810, 813, 816],
};
/** Desafios que descrevem um grupo sem citar os nomes. */
const GROUPS: Record<string, number[]> = {
  'alola-100-species': STARTERS.alola!, 'eevee-evolutions': [133, 134, 135, 136, 196, 197, 470, 471, 700],
  'register-applin-its-four-evolutions': [840, 841, 842, 1011, 1019], 'register-all-4-treasures-of-ruin': [1001, 1002, 1003, 1004],
  'register-alola-s-guardian-deities': [785, 786, 787, 788], 'register-5-ultra-beast-species': [793, 794, 795, 796, 797], 'register-20-fossil-pokemon-species': [138, 140, 142, 345, 347],
};
/** Nome do item em PokeAPI/sprites para as Poké Balls feitas em Hisui. */
const HISUI_BALL: Record<string, string> = { poke: 'lapoke', great: 'lagreat', ultra: 'laultra', heavy: 'laheavy', leaden: 'laleaden', gigaton: 'lagigaton', feather: 'lafeather', wing: 'lawing', jet: 'lajet' };
const SYMBOLS: [match: RegExp, symbol: ArtSymbol][] = [
  [/bank/, 'bank'], [/shiny/, 'star'], [/(mark|ribbon)/, 'ribbon'], [/effort/, 'effort'], [/alpha/, 'alpha'], [/room/, 'room'], [/gts/, 'globe'], [/wonder-box/, 'box'], [/^trade/, 'trade'],
  [/news/, 'news'], [/labels/, 'label'], [/stickers/, 'sticker'], [/gifts/, 'gift'], [/days/, 'calendar'], [/points/, 'points'], [/profile-icon/, 'user'], [/voice/, 'voice'], [/abilities/, 'ability'],
];
/** Títulos como aparecem nas tarefas, do mais longo para o mais curto, e a capa correspondente. */
const GAMES: [title: string, cover: string][] = [
  ["Let's Go, Pikachu", 'letsgopikachu'], ["Let's Go, Eevee", 'letsgoeevee'], ['Legends: Arceus', 'legendsarceus'], ['Legends: Z-A', 'legendsza'], ['Brilliant Diamond', 'brilliantdiamond'], ['Shining Pearl', 'shiningpearl'],
  ['Omega Ruby', 'omegaruby'], ['Alpha Sapphire', 'alphasapphire'], ['Ultra Sun', 'ultrasun'], ['Ultra Moon', 'ultramoon'], ['HeartGold', 'heartgold'], ['SoulSilver', 'soulsilver'], ['LeafGreen', 'leafgreen'], ['FireRed', 'firered'],
  ['Platinum', 'platinum'], ['Sapphire', 'sapphire'], ['Emerald', 'emerald'], ['Diamond', 'diamond'], ['Scarlet', 'scarlet'], ['Black 2', 'black2'], ['White 2', 'white2'], ['Violet', 'violet'], ['Shield', 'shield'], ['Sword', 'sword'],
  ['Pearl', 'pearl'], ['Black', 'black'], ['White', 'white'], ['Ruby', 'ruby'], ['Moon', 'moon'], ['Sun', 'sun'], ['GO', 'go'], ['X', 'x'], ['Y', 'y'],
];

export interface ArtDex {
  species: readonly { id: number; identifier: string; name: string }[];
  /** Tabela de variedades da PokéAPI (`pokemon.json`). */
  pokemon: readonly (readonly [pokemonId: number, speciesId: number, identifier: string])[];
}
const REGIONAL: Record<string, string> = { Alolan: 'alola', Galarian: 'galar', Hisuian: 'hisui', Paldean: 'paldea' };
const letter = /[\p{L}\p{N}]/u;

/** Prepara os índices uma vez e devolve a função que ilustra cada desafio. */
export function challengeArtist(dex: ArtDex): (c: Pick<HcChallenge, 'id' | 'label'>) => ChallengeArt {
  const byIdent = new Map(dex.pokemon.map(([id, species, ident]) => [ident, { id, species }]));
  const names = [...dex.species].sort((a, b) => b.name.length - a.name.length);
  const plain = (id: number): ArtFace => ({ id, species: id });

  function facesIn(text: string): ArtFace[] {
    let rest = text;
    const found: { at: number; face: ArtFace }[] = [];
    for (const s of names) {
      for (let at = rest.indexOf(s.name); at >= 0; at = rest.indexOf(s.name, at + 1)) {
        const end = at + s.name.length;
        if ((at > 0 && letter.test(rest[at - 1]!)) || (end < rest.length && letter.test(rest[end]!))) continue;
        const before = text.slice(0, at).trimEnd();
        const region = REGIONAL[/(\S+)$/.exec(before)?.[1] ?? ''];
        const season = /(Summer|Autumn|Winter) Form$/.exec(before)?.[1]?.toLowerCase();
        const variant = [
          region && `${s.identifier}-${region}`, region && `${s.identifier}-${region}-standard`, region === 'paldea' && `${s.identifier}-paldea-combat-breed`,
          /\bfemale$/.test(before) && `${s.identifier}-female`, /Eternal Flower$/.test(before) && `${s.identifier}-eternal`, /Bloodmoon$/.test(before) && `${s.identifier}-bloodmoon`,
          /Roaming Form$/.test(before) && `${s.identifier}-roaming`,
        ].flatMap((k) => (k && byIdent.get(k)) || [])[0];
        const formKey = season ?? (/East Sea$/.test(before) ? 'east' : undefined);
        found.push({ at, face: variant ?? { ...plain(s.id), ...(formKey ? { formKey } : {}) } });
        rest = rest.slice(0, at) + '\0'.repeat(s.name.length) + rest.slice(end);
      }
    }
    return found.sort((a, b) => a.at - b.at).map((f) => f.face);
  }

  return ({ id: full, label }) => {
    const id = full.replace(/^challenge:/, '');
    const text = label.replaceAll('’', "'");
    // O que vem depois de "from/in Pokémon …" é o jogo; antes dele, os Pokémon.
    const cut = text.search(/ (?:from|in|to) Pokémon:? /);
    const caught = text.search(/ that was caught in /);
    const split = cut >= 0 ? cut : caught >= 0 ? caught : text.length;
    let tail = text.slice(split);
    const games: string[] = [];
    if (/good ol' Kanto/.test(text)) games.push('red', 'blue', 'yellow');
    else if (/good ol' Johto/.test(text)) games.push('gold', 'silver', 'crystal');
    else {
      const at: [number, string][] = [];
      const onSwitch = /for Nintendo Switch/.test(tail);
      for (const [title, cover] of GAMES) {
        const m = new RegExp(`(?<![\\p{L}])${title}(?![\\p{L}])`, 'u').exec(tail);
        if (!m) continue;
        at.push([m.index, onSwitch && (cover === 'firered' || cover === 'leafgreen') ? `${cover}switch` : cover]);
        tail = tail.slice(0, m.index) + '\0'.repeat(title.length) + tail.slice(m.index + title.length);
      }
      games.push(...at.sort((a, b) => a[0] - b[0]).map(([, g]) => g));
    }
    const done = (picture: ArtPicture): ChallengeArt => ({ picture, games });

    const ball = /^deposit-pokemon-(.+)-ball(-hisui)?$/.exec(id);
    if (ball) return done({ kind: 'ball', item: `${ball[2] ? HISUI_BALL[ball[1]!] ?? ball[1] : ball[1]}-ball` });
    const nature = /^deposit-10-pokemon-(.+)-nature$/.exec(id);
    if (nature) return done({ kind: 'nature', ...natureStats(nature[1]!) });
    const type = /^register-(.+)-type-pokemon$/.exec(id);
    const typeId = type && Object.entries(TYPE_NAME).find(([, n]) => n.toLowerCase() === type[1])?.[0];
    if (typeId) return done({ kind: 'type', typeId: Number(typeId) });
    const moves = /^register-(physical|special|status)-moves$/.exec(id);
    if (moves) return done({ kind: 'class', classId: { status: 1, physical: 2, special: 3 }[moves[1] as 'status'] });
    const contest = /^deposit-pokemon-max-(.+)$/.exec(id);
    if (contest) return done({ kind: 'contest', quality: contest[1]! });
    const partners = /^register-the-(.+)-first-partner-pokemon$/.exec(id);
    const group = partners ? STARTERS[partners[1]!] : GROUPS[id];
    const cap = id === 'register-pikachu-in-a-cap' ? byIdent.get('pikachu-original-cap') : undefined;
    const faces = cap ? [cap] : group ? group.map(plain) : facesIn(text.slice(0, split));
    if (faces.length) return done({ kind: 'faces', faces, trade: id.startsWith('trade-') && faces.length === 2, star: /\bShiny\b/.test(label) });
    const symbol = SYMBOLS.find(([re]) => re.test(id))?.[1];
    return done(symbol ? { kind: 'symbol', symbol } : games.length ? { kind: 'games' } : { kind: 'symbol', symbol: 'ball' });
  };
}
