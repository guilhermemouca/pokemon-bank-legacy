/** Hall da Fama: saves jogados e os Pokémon de cada um. Lógica pura; nada aqui marca posse ou registro em outros módulos. */
import { fold } from './text';
import { BALLS, type PkData } from './pkfile';
import { placeNear, type DropSpot } from './reorder';

export interface HallGame { id: string; name: string; released: string; versions: number[] }
/** Ordem de lançamento original (Japão). `versions` = identificadores de versão gravados nos arquivos. */
export const HALL_GAMES: HallGame[] = ([
  ['red', 'Red', '1996-02-27', [35]], ['green', 'Green', '1996-02-27', [36]], ['blue', 'Blue', '1996-10-15', [37]], ['yellow', 'Yellow', '1998-09-12', [38]],
  ['gold', 'Gold', '1999-11-21', [39]], ['silver', 'Silver', '1999-11-21', [40]], ['crystal', 'Crystal', '2000-12-14', [41]],
  ['ruby', 'Ruby', '2002-11-21', [2]], ['sapphire', 'Sapphire', '2002-11-21', [1]], ['colosseum', 'Colosseum', '2003-11-21', [15]],
  ['firered', 'FireRed', '2004-01-29', [4]], ['leafgreen', 'LeafGreen', '2004-01-29', [5]], ['emerald', 'Emerald', '2004-09-16', [3]], ['xd', 'XD', '2005-08-04', []],
  ['diamond', 'Diamond', '2006-09-28', [10]], ['pearl', 'Pearl', '2006-09-28', [11]], ['platinum', 'Platinum', '2008-09-13', [12]],
  ['heartgold', 'HeartGold', '2009-09-12', [7]], ['soulsilver', 'SoulSilver', '2009-09-12', [8]],
  ['black', 'Black', '2010-09-18', [21]], ['white', 'White', '2010-09-18', [20]], ['black2', 'Black 2', '2012-06-23', [23]], ['white2', 'White 2', '2012-06-23', [22]],
  ['x', 'X', '2013-10-12', [24]], ['y', 'Y', '2013-10-12', [25]], ['omegaruby', 'Omega Ruby', '2014-11-21', [27]], ['alphasapphire', 'Alpha Sapphire', '2014-11-21', [26]],
  ['sun', 'Sun', '2016-11-18', [30]], ['moon', 'Moon', '2016-11-18', [31]], ['ultrasun', 'Ultra Sun', '2017-11-17', [32]], ['ultramoon', 'Ultra Moon', '2017-11-17', [33]],
  ['letsgopikachu', 'Let’s Go, Pikachu!', '2018-11-16', [42]], ['letsgoeevee', 'Let’s Go, Eevee!', '2018-11-16', [43]],
  ['sword', 'Sword', '2019-11-15', [44]], ['shield', 'Shield', '2019-11-15', [45]],
  ['brilliantdiamond', 'Brilliant Diamond', '2021-11-19', [48]], ['shiningpearl', 'Shining Pearl', '2021-11-19', [49]], ['legendsarceus', 'Legends: Arceus', '2022-01-28', [47]],
  ['scarlet', 'Scarlet', '2022-11-18', [50]], ['violet', 'Violet', '2022-11-18', [51]], ['legendsza', 'Legends: Z-A', '2025-10-16', [52]],
  ['fireredswitch', 'FireRed (Switch)', '2026-02-27', []], ['leafgreenswitch', 'LeafGreen (Switch)', '2026-02-27', []],
  ['other', 'Outro jogo', '9999-12-31', []],
] as [string, string, string, number[]][]).map(([id, name, released, versions]) => ({ id, name, released, versions }));
const byId = new Map(HALL_GAMES.map((g, i) => [g.id, { ...g, order: i }]));
export const hallGame = (id: string) => byId.get(id) ?? byId.get('other')!;
export const gameOfVersion = (version: number | undefined) => (version ? HALL_GAMES.find((g) => g.versions.includes(version)) : undefined);

export const STAT_COUNT = 6;
export interface HallMember {
  id: string; species: number; nickname: string; form: string; level?: number; gender?: 'M' | 'F' | '-'; shiny: boolean;
  nature?: number; abilityId?: number; item: string; ball?: number; moves: number[]; ivs?: number[]; evs?: number[];
  ot: string; trainerId: string; secretId: string; metLevel?: number; metDate?: string; teraType?: number; version?: number;
  role: 'team' | 'key'; mvp: boolean; notes: string; addedAt: string;
  /** Arquivo original, guardado para poder baixar de volta. */
  file?: { name: string; data: string };
}
export interface HallSave {
  id: string; gameId: string; title: string; trainer: string; trainerId: string; secretId: string;
  fameDate: string; playTime: string; challenge: string; notes: string; addedAt: string; members: HallMember[];
  /** Treinador do Perfil vinculado; `trainer` e `trainerId` ficam como cópia. */
  profileId?: string;
}

export const newMember = (id: string, now: string): HallMember => ({
  id, species: 25, nickname: '', form: '', shiny: false, item: '', moves: [], ot: '', trainerId: '', secretId: '', role: 'team', mvp: false, notes: '', addedAt: now,
});
export const newSave = (id: string, now: string, gameId = 'red'): HallSave => ({
  id, gameId, title: '', trainer: '', trainerId: '', secretId: '', fameDate: '', playTime: '', challenge: '', notes: '', addedAt: now, members: [],
});

/** ID como o jogo mostra: a partir de Sun/Moon (e nos Virtual Console) são 6 dígitos; antes, 5 dígitos. */
export function shownIds(d: Pick<PkData, 'format' | 'tid' | 'sid' | 'version'>): { trainerId: string; secretId: string } {
  const sixDigits = !['pk1', 'pk2', 'pk3', 'pk4', 'pk5', 'pk6'].includes(d.format) && (d.version ?? 0) >= 30;
  if (sixDigits && d.sid !== undefined) {
    const full = d.sid * 65536 + d.tid;
    return { trainerId: String(full % 1000000).padStart(6, '0'), secretId: String(Math.floor(full / 1000000)).padStart(4, '0') };
  }
  return { trainerId: String(d.tid).padStart(5, '0'), secretId: d.sid === undefined ? '' : String(d.sid).padStart(5, '0') };
}

export function memberFromPk(d: PkData, base: HallMember): HallMember {
  return {
    ...base, ...shownIds(d), species: d.species,
    nickname: d.nickname, form: d.form ? 'Forma alternativa (confira)' : '',
    level: d.level, gender: d.gender, shiny: d.shiny, nature: d.nature, abilityId: d.abilityId,
    ball: d.ball && d.ball < BALLS.length ? d.ball : undefined, moves: d.moves, ivs: d.ivs, evs: d.evs, ot: d.ot,
    metLevel: d.metLevel || undefined, metDate: d.metDate, teraType: d.teraType, version: d.version,
  };
}

export type HallSort = 'release' | 'fame' | 'added' | 'manual';
export const HALL_SORTS: { id: HallSort; name: string }[] = [
  { id: 'release', name: 'Lançamento do jogo' }, { id: 'fame', name: 'Data no Hall da Fama' }, { id: 'added', name: 'Inclusão no site' }, { id: 'manual', name: 'Manual' },
];
/** Como a lista de saves é mostrada. `ids` é a ordem montada à mão; save fora dela fica no fim, pela data de inclusão. */
export interface HallView { sort: HallSort; reverse: boolean; ids: string[] }
/** `reverse` inverte a ordem; saves sem data no Hall da Fama ficam sempre no fim. */
export function sortSaves(saves: HallSave[], sort: HallSort, reverse: boolean, ids: readonly string[] = []): HallSave[] {
  const dir = reverse ? -1 : 1;
  const rank = new Map(ids.map((id, i) => [id, i]));
  const at = (s: HallSave) => rank.get(s.id) ?? ids.length;
  return [...saves].sort((a, b) => {
    if (sort === 'fame') {
      if (!a.fameDate || !b.fameDate) return Number(!a.fameDate) - Number(!b.fameDate) || a.addedAt.localeCompare(b.addedAt);
      return dir * (a.fameDate.localeCompare(b.fameDate) || a.addedAt.localeCompare(b.addedAt));
    }
    if (sort === 'manual') return dir * (at(a) - at(b) || a.addedAt.localeCompare(b.addedAt));
    if (sort === 'added') return dir * a.addedAt.localeCompare(b.addedAt);
    return dir * (hallGame(a.gameId).order - hallGame(b.gameId).order || (a.fameDate || a.addedAt).localeCompare(b.fameDate || b.addedAt));
  });
}

/** Leva um Pokémon para outra posição ou outro save. Devolve só os saves que mudaram, o de destino primeiro. */
export function moveMember(saves: readonly HallSave[], memberId: string, spot: DropSpot): HallSave[] {
  const from = saves.find((s) => s.members.some((m) => m.id === memberId));
  const to = saves.find((s) => s.id === spot.list);
  const member = from?.members.find((m) => m.id === memberId);
  if (!from || !to || !member) return [];
  const moved = { ...to, members: placeNear(to.members, member, spot) };
  return from === to ? [moved] : [moved, { ...from, members: from.members.filter((m) => m !== member) }];
}
/** Posição atual de um Pokémon, para poder devolvê-lo ao mesmo lugar. */
export function memberSpot(saves: readonly HallSave[], memberId: string): DropSpot | null {
  for (const s of saves) {
    const i = s.members.findIndex((m) => m.id === memberId);
    if (i >= 0) return i ? { list: s.id, near: s.members[i - 1]!.id, after: true } : { list: s.id, near: s.members[1]?.id, after: false };
  }
  return null;
}

export function filterSaves(saves: HallSave[], query: string, speciesName: (id: number) => string): HallSave[] {
  const q = fold(query.trim());
  if (!q) return saves;
  return saves.filter((s) => [hallGame(s.gameId).name, s.title, s.trainer, s.challenge, ...s.members.flatMap((m) => [m.nickname, speciesName(m.species)])].some((t) => fold(t).includes(q)));
}

export function hallStats(saves: HallSave[]) {
  const members = saves.flatMap((s) => s.members);
  const per = new Map<number, number>();
  for (const s of saves) for (const species of new Set(s.members.map((m) => m.species))) per.set(species, (per.get(species) ?? 0) + 1);
  const [species, times] = [...per].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] ?? [0, 0];
  return { saves: saves.length, members: members.length, species: per.size, shiny: members.filter((m) => m.shiny).length, favorite: times > 1 ? { species, times } : null };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' ? v : '');
const int = (v: unknown) => (Number.isInteger(v) ? (v as number) : undefined);
const ints = (v: unknown) => (Array.isArray(v) && v.every(Number.isInteger) ? (v as number[]) : undefined);

export function readHallView(raw: unknown): HallView {
  const v = isObj(raw) ? raw : {};
  return {
    sort: HALL_SORTS.find((s) => s.id === v.sort)?.id ?? 'release', reverse: v.reverse === true,
    ids: Array.isArray(v.ids) ? [...new Set(v.ids.filter((id): id is string => typeof id === 'string'))] : [],
  };
}

/** Lê um save gravado (ou de backup). Campos inválidos viram vazios; registro sem identificação é ignorado. */
export function readSave(raw: unknown): HallSave | null {
  if (!isObj(raw) || !text(raw.id)) return null;
  const base = newSave(text(raw.id), text(raw.addedAt), text(raw.gameId) || 'other');
  for (const k of ['title', 'trainer', 'trainerId', 'secretId', 'fameDate', 'playTime', 'challenge', 'notes'] as const) base[k] = text(raw[k]);
  if (text(raw.profileId)) base.profileId = text(raw.profileId);
  base.members = (Array.isArray(raw.members) ? raw.members : []).flatMap((m): HallMember[] => {
    if (!isObj(m) || !text(m.id) || !int(m.species)) return [];
    const file = isObj(m.file) && text(m.file.name) && text(m.file.data) ? { name: text(m.file.name), data: text(m.file.data) } : undefined;
    return [{
      id: text(m.id), species: m.species as number, nickname: text(m.nickname), form: text(m.form), level: int(m.level),
      gender: m.gender === 'M' || m.gender === 'F' || m.gender === '-' ? m.gender : undefined, shiny: m.shiny === true,
      nature: int(m.nature), abilityId: int(m.abilityId), item: text(m.item), ball: int(m.ball), moves: ints(m.moves) ?? [], ivs: ints(m.ivs), evs: ints(m.evs),
      ot: text(m.ot), trainerId: text(m.trainerId), secretId: text(m.secretId), metLevel: int(m.metLevel), metDate: text(m.metDate) || undefined,
      teraType: int(m.teraType), version: int(m.version), role: m.role === 'key' ? 'key' : 'team', mvp: m.mvp === true, notes: text(m.notes), addedAt: text(m.addedAt), file,
    }];
  });
  return base;
}
