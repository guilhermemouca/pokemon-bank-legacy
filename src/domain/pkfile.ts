/**
 * Leitor próprio de arquivos de um Pokémon (.pk1–.pk9, .pb7, .pb8, .pa8, .pa9), lógica pura.
 * PKHeX foi usado apenas como referência factual do formato (posições e cifragem); nenhum código dele é distribuído.
 * Lê o que está gravado; não verifica legalidade. Campo ausente no formato fica indefinido, nunca presumido.
 */
import { GENDER_RATE, GROWTH } from './species-traits';

export type PkFormat = 'pk1' | 'pk2' | 'pk3' | 'pk4' | 'pk5' | 'pk6' | 'pk7' | 'pb7' | 'pk8' | 'pb8' | 'pa8' | 'pk9' | 'pa9';
export interface PkData {
  format: PkFormat; species: number; form?: number; nickname: string; isNicknamed?: boolean; level?: number; gender?: 'M' | 'F' | '-';
  shiny: boolean; egg?: boolean; nature?: number; abilityId?: number; abilitySlot?: number; heldItem?: number; ball?: number;
  moves: number[]; ivs?: number[]; evs?: number[]; ot: string; tid: number; sid?: number; version?: number;
  metLevel?: number; metDate?: string; teraType?: number; pid?: number;
}
export const STAT_ORDER = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'] as const;
export const NATURES = ['Hardy', 'Lonely', 'Brave', 'Adamant', 'Naughty', 'Bold', 'Docile', 'Relaxed', 'Impish', 'Lax', 'Timid', 'Hasty', 'Serious', 'Jolly', 'Naive', 'Modest', 'Mild', 'Quiet', 'Bashful', 'Rash', 'Calm', 'Gentle', 'Sassy', 'Careful', 'Quirky'];
export const BALLS = ['', 'Master Ball', 'Ultra Ball', 'Great Ball', 'Poké Ball', 'Safari Ball', 'Net Ball', 'Dive Ball', 'Nest Ball', 'Repeat Ball', 'Timer Ball', 'Luxury Ball', 'Premier Ball', 'Dusk Ball', 'Heal Ball', 'Quick Ball', 'Cherish Ball', 'Fast Ball', 'Level Ball', 'Lure Ball', 'Heavy Ball', 'Love Ball', 'Friend Ball', 'Moon Ball', 'Sport Ball', 'Dream Ball', 'Beast Ball', 'Strange Ball', 'Poké Ball (Hisui)', 'Great Ball (Hisui)', 'Ultra Ball (Hisui)', 'Feather Ball', 'Wing Ball', 'Jet Ball', 'Heavy Ball (Hisui)', 'Leaden Ball', 'Gigaton Ball', 'Origin Ball'];
export const TERA_TYPES = ['Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel', 'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark', 'Fairy'];

// ------------------------------------------------------------------ bytes
const u16 = (d: Uint8Array, o: number) => d[o]! | (d[o + 1]! << 8);
const u32 = (d: Uint8Array, o: number) => (u16(d, o) | (u16(d, o + 2) << 16)) >>> 0;
const be16 = (d: Uint8Array, o: number) => (d[o]! << 8) | d[o + 1]!;
const sum16 = (d: Uint8Array, from: number, to: number) => { let s = 0; for (let o = from; o < to; o += 2) s = (s + u16(d, o)) & 0xffff; return s; };

// ------------------------------------------------------------------ cifragem
const ORDERS = '0123 0132 0213 0312 0231 0321 1023 1032 2013 3012 2031 3021 1203 1302 2103 3102 2301 3201 1230 1320 2130 3120 2310 3210'.split(' ');
function unshuffle(d: Uint8Array, start: number, block: number, sv: number) {
  const src = d.slice(start, start + block * 4);
  [...ORDERS[sv % 24]!].forEach((from, i) => d.set(src.subarray(Number(from) * block, (Number(from) + 1) * block), start + i * block));
}
function crypt(d: Uint8Array, from: number, to: number, seed: number) {
  for (let o = from; o < to; o += 2) {
    seed = (Math.imul(seed, 0x41c64e6d) + 0x6073) >>> 0;
    const x = seed >>> 16;
    d[o] = d[o]! ^ (x & 0xff);
    d[o + 1] = d[o + 1]! ^ (x >>> 8);
  }
}
function decrypt3(d: Uint8Array) {
  if (sum16(d, 32, 80) === u16(d, 0x1c)) return;
  const key = (u32(d, 0) ^ u32(d, 4)) >>> 0;
  for (let o = 32; o < 80; o++) d[o] = d[o]! ^ ((key >>> ((o & 3) * 8)) & 0xff);
  unshuffle(d, 32, 12, u32(d, 0) % 24);
}
/** Gerações 4+: `stored` = fim dos quatro blocos; a chave do corpo é o checksum (4/5) ou o EC (6+). */
function decryptModern(d: Uint8Array, stored: number, seed: number) {
  const pv = u32(d, 0);
  crypt(d, 8, stored, seed);
  if (d.length > stored) crypt(d, stored, d.length, pv);
  unshuffle(d, 8, (stored - 8) / 4, (pv >>> 13) & 31);
}

// ------------------------------------------------------------------ textos
function utf16(d: Uint8Array, o: number, bytes: number) {
  let s = '';
  for (let i = o; i < o + bytes; i += 2) {
    const c = u16(d, i);
    if (c === 0 || c === 0xffff) break;
    // Símbolos de sexo da fonte dos jogos (área privada do Unicode).
    s += c === 0xe08e ? '♂' : c === 0xe08f ? '♀' : String.fromCharCode(c);
  }
  return s;
}
const G3 = ' ÀÁÂÇÈÉÊËÌ?ÎÏÒÓÔŒÙÚÛÑßàá?çèéêëì?îïòóôœùúûñºª?&+'; // 0x00–0x2E
const G3_KANA = '　あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんぁぃぅぇぉゃゅょがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽっアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンァィゥェォャュョガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポッ０１２３４５６７８９！？。ー・…『』「」♂♀';
const g3Char = (b: number, jp: boolean) => {
  if (jp && b < G3_KANA.length) return G3_KANA[b]!;
  if (b <= 0x2e) return G3[b]!;
  if (b >= 0xa1 && b <= 0xaa) return String(b - 0xa1);
  if (b >= 0xbb && b <= 0xd4) return String.fromCharCode(65 + b - 0xbb);
  if (b >= 0xd5 && b <= 0xee) return String.fromCharCode(97 + b - 0xd5);
  const extra: Record<number, string> = { 0x34: '=', 0x35: ';', 0x5a: 'Í', 0x5b: '%', 0x5c: '(', 0x5d: ')', 0x68: 'â', 0x6f: 'í', 0xab: '!', 0xac: '?', 0xad: '.', 0xae: '-', 0xaf: '·', 0xb1: '“', 0xb2: '”', 0xb3: '‘', 0xb4: '’', 0xb5: '♂', 0xb6: '♀', 0xb8: ',', 0xba: '/', 0xf0: ':', 0xf1: 'Ä', 0xf2: 'Ö', 0xf3: 'Ü', 0xf4: 'ä', 0xf5: 'ö', 0xf6: 'ü' };
  return extra[b] ?? '?';
};
function str3(d: Uint8Array, o: number, n: number, jp: boolean) {
  let s = '';
  for (let i = o; i < o + n && d[i] !== 0xff; i++) s += g3Char(d[i]!, jp);
  return s;
}
const G4_ACCENTS = 'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ?ØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõö?øùúûüýþÿŒœ'; // a partir de 0x15F
/** 0x001–0x11F: kana, largura cheia e símbolos. */
const G4_JP = '　ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろわをんァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロワヲン０１２３４５６７８９ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ?！？、。…・／「」『』（）♂♀＋ー×÷＝～：；．，♠♣♥♦★◎○□△◇＠♪％☀☁☂☃①②③④⑤⑥⑦円♈♉♊♋♌♍♎♏←↑↓→►';
const g4Char = (v: number) => {
  if (v >= 1 && v <= 0x11f) return G4_JP[v - 1]!;
  if (v >= 0x121 && v <= 0x12a) return String(v - 0x121);
  if (v >= 0x12b && v <= 0x144) return String.fromCharCode(65 + v - 0x12b);
  if (v >= 0x145 && v <= 0x15e) return String.fromCharCode(97 + v - 0x145);
  if (v >= 0x15f && v <= 0x1a0) return G4_ACCENTS[v - 0x15f] ?? '?';
  const extra: Record<number, string> = { 0x1ab: '!', 0x1ac: '?', 0x1ad: ',', 0x1ae: '.', 0x1b1: '/', 0x1b2: '‘', 0x1b3: '’', 0x1b4: '“', 0x1b5: '”', 0x1b9: '(', 0x1ba: ')', 0x1bb: '♂', 0x1bc: '♀', 0x1bd: '+', 0x1be: '-', 0x1c4: ':', 0x1c5: ';', 0x1d0: '@', 0x1d2: '%', 0x1de: ' ' };
  return extra[v] ?? '?';
};
function str4(d: Uint8Array, o: number, bytes: number) {
  let s = '';
  for (let i = o; i < o + bytes; i += 2) {
    const c = u16(d, i);
    if (c === 0 || c === 0xffff) break;
    s += g4Char(c);
  }
  return s;
}
const gbChar = (b: number) => {
  if (b >= 0x80 && b <= 0x99) return String.fromCharCode(65 + b - 0x80);
  if (b >= 0xa0 && b <= 0xb9) return String.fromCharCode(97 + b - 0xa0);
  if (b >= 0xf6) return String(b - 0xf6);
  const extra: Record<number, string> = { 0x7f: ' ', 0x9a: '(', 0x9b: ')', 0x9c: ':', 0x9d: ';', 0xba: 'à', 0xbb: 'è', 0xbc: 'é', 0xe0: '’', 0xe3: '-', 0xe6: '?', 0xe7: '!', 0xe8: '.', 0xef: '♂', 0xf3: '/', 0xf4: ',', 0xf5: '♀' };
  return extra[b] ?? '?';
};
function strGb(d: Uint8Array, o: number) {
  let s = '';
  for (let i = o; i < o + 11 && d[i] !== 0x50 && d[i] !== 0; i++) s += gbChar(d[i]!);
  return s;
}

// ------------------------------------------------------------------ espécies internas
const list = (s: string) => s.split(' ').map(Number);
/** Gen 1: índice interno → nº nacional. */
const GEN1 = list('0 112 115 32 35 21 100 34 80 2 103 108 102 88 94 29 31 104 111 131 59 151 130 90 72 92 123 120 9 127 114 0 0 58 95 22 16 79 64 75 113 67 122 106 107 24 47 54 96 76 0 126 0 125 82 109 0 56 86 50 128 0 0 0 83 48 149 0 0 0 84 60 124 146 144 145 132 52 98 0 0 0 37 38 25 26 0 0 147 148 140 141 116 117 0 0 27 28 138 139 39 40 133 136 135 134 66 41 23 46 61 62 13 14 15 0 85 57 51 49 87 0 0 10 11 12 68 0 55 97 42 150 143 129 0 0 89 0 99 91 0 101 36 110 53 105 0 93 63 65 17 18 121 1 3 73 0 118 119 0 0 0 0 77 78 19 20 33 30 74 137 142 0 81 0 0 4 7 5 8 6 0 0 0 0 43 44 45 69 70 71');
/** Gen 3: diferença nacional − interno a partir do índice interno 277. */
const GEN3 = list('-25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -25 -11 -11 -11 -28 -28 -21 -21 19 -31 -31 -28 -28 7 7 -15 -15 35 25 25 -21 3 -20 16 16 45 15 15 21 21 -12 -12 -4 -4 -4 -39 -39 -28 -28 -17 -17 22 22 22 -13 -13 15 15 -11 -11 -52 -26 -26 -42 -42 -52 -49 -49 -25 -25 0 -6 -6 -48 -77 -77 -77 -51 -51 -12 -77 -77 -77 -7 -7 -7 -17 -24 -24 -43 -45 -12 -78 -78 -78 -34 -73 -73 -43 -43 -43 -43 -112 -112 -112 -24 -24 -24 -24 -24 -24 -24 -24 -24 -22 -22 -22 -27 -27 -24 -24 -53');
const species3 = (raw: number) => (raw < 252 ? raw : raw >= 277 && raw - 277 < GEN3.length ? raw + GEN3[raw - 277]! : 0);
/** Gen 9: diferença nacional − interno a partir do índice interno 917. */
const GEN9 = list('65 -1 -1 -1 -1 31 31 47 47 29 29 53 31 31 46 44 30 30 -7 -7 -7 13 13 -2 -2 23 23 24 -21 -21 27 27 47 47 47 26 14 -33 -33 -33 -17 -17 3 -29 12 -12 -31 -31 -31 3 3 -24 -24 -44 -44 -30 -30 -28 -28 23 23 6 7 29 8 3 4 4 20 4 23 6 3 3 4 -1 13 9 7 5 7 9 9 -43 -43 -43 -68 -68 -68 -58 -58 -25 -29 -31 6 -1 6 0 0 0 3 3 4 2 3 3 -5 -12 -12');
const species9 = (raw: number) => (raw >= 917 && raw - 917 < GEN9.length ? raw + GEN9[raw - 917]! : raw);

// ------------------------------------------------------------------ derivados
/** Nível a partir da experiência (arquivos sem bloco de equipe). */
export function levelFromExp(species: number, exp: number): number | undefined {
  const rate = GROWTH[species - 1];
  if (!rate) return undefined;
  const need = (n: number): number => {
    const c = n * n * n;
    if (rate === '1') return Math.floor((5 * c) / 4);
    if (rate === '2') return c;
    if (rate === '3') return Math.floor((4 * c) / 5);
    if (rate === '4') return Math.floor((6 * c) / 5) - 15 * n * n + 100 * n - 140;
    if (rate === '5') return n <= 50 ? Math.floor((c * (100 - n)) / 50) : n <= 68 ? Math.floor((c * (150 - n)) / 100) : n <= 98 ? Math.floor((c * Math.floor((1911 - 10 * n) / 3)) / 500) : Math.floor((c * (160 - n)) / 100);
    return n <= 15 ? Math.floor((c * (Math.floor((n + 1) / 3) + 24)) / 50) : n <= 36 ? Math.floor((c * (n + 14)) / 50) : Math.floor((c * (Math.floor(n / 2) + 32)) / 50);
  };
  let level = 1;
  while (level < 100 && exp >= need(level + 1)) level++;
  return level;
}
const genderFromPid = (species: number, pid: number): PkData['gender'] => {
  const r = GENDER_RATE[species - 1];
  if (!r) return undefined;
  if (r === 'n') return '-';
  const eighths = Number(r);
  return eighths === 0 ? 'M' : eighths === 8 ? 'F' : (pid & 0xff) < eighths * 32 - 1 ? 'F' : 'M';
};
const isShiny = (pid: number, tid: number, sid: number, limit: number) => ((pid >>> 16) ^ (pid & 0xffff) ^ tid ^ sid) < limit;
/** IV32 guarda HP, Atk, Def, Spe, SpA, SpD; a saída segue a ordem dos jogos atuais (STAT_ORDER). */
const ivs = (v: number) => [0, 5, 10, 20, 25, 15].map((s) => (v >>> s) & 31);
const evs = (d: Uint8Array, o: number) => [0, 1, 2, 4, 5, 3].map((i) => d[o + i]!);
const moves = (d: Uint8Array, o: number) => [0, 1, 2, 3].map((i) => u16(d, o + i * 2)).filter(Boolean);
const date = (d: Uint8Array, o: number) => (d[o + 1]! >= 1 && d[o + 1]! <= 12 && d[o + 2]! >= 1 && d[o + 2]! <= 31 && d[o]! < 100
  ? `${2000 + d[o]!}-${String(d[o + 1]!).padStart(2, '0')}-${String(d[o + 2]!).padStart(2, '0')}` : undefined);
const GENDERS = ['M', 'F', '-'] as const;
const clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

// ------------------------------------------------------------------ formatos
function readGb(d: Uint8Array, format: 'pk1' | 'pk2'): PkData {
  const gen2 = format === 'pk2';
  const b = d.slice(3, 3 + (gen2 ? 48 : 44));
  const names = 3 + b.length;
  const species = gen2 ? b[0]! : GEN1[b[0]!] ?? 0;
  const dv = be16(b, gen2 ? 0x15 : 0x1b);
  const [atk, def, spe, spc] = [dv >> 12, (dv >> 8) & 15, (dv >> 4) & 15, dv & 15];
  const moveAt = gen2 ? 2 : 8;
  return clean({
    format, species, nickname: strGb(d, names + 11), ot: strGb(d, names), tid: be16(b, gen2 ? 6 : 0x0c),
    level: b[gen2 ? 0x1f : 0x21] || (gen2 ? undefined : b[3] || undefined), shiny: def === 10 && spe === 10 && spc === 10 && (atk & 2) !== 0,
    heldItem: gen2 ? b[1] || undefined : undefined, moves: [...b.slice(moveAt, moveAt + 4)].filter(Boolean),
  });
}
function read3(d: Uint8Array): PkData {
  decrypt3(d);
  const pid = u32(d, 0), tid = u16(d, 4), sid = u16(d, 6);
  const species = species3(u16(d, 0x20));
  const origins = u16(d, 0x46), iv = u32(d, 0x48);
  return clean({
    format: 'pk3' as const, species, pid, tid, sid, nickname: str3(d, 0x08, 10, d[0x12] === 1), ot: str3(d, 0x14, 7, d[0x12] === 1),
    level: (d.length >= 100 && d[0x54]) || levelFromExp(species, u32(d, 0x24)), gender: genderFromPid(species, pid), shiny: isShiny(pid, tid, sid, 8),
    egg: ((iv >>> 30) & 1) === 1 || undefined, nature: pid % 25, abilitySlot: (iv >>> 31) + 1, heldItem: u16(d, 0x22) || undefined,
    ball: (origins >> 11) & 15 || undefined, moves: moves(d, 0x2c), ivs: ivs(iv), evs: evs(d, 0x38), version: (origins >> 7) & 15 || undefined, metLevel: origins & 127,
  });
}
function read45(d: Uint8Array, format: 'pk4' | 'pk5'): PkData {
  if (u32(d, 0x64) !== 0) decryptModern(d, 136, u16(d, 6));
  const pid = u32(d, 0), tid = u16(d, 0x0c), sid = u16(d, 0x0e), species = u16(d, 0x08), iv = u32(d, 0x38);
  const g5 = format === 'pk5';
  const text = g5 ? utf16 : str4;
  return clean({
    format, species, pid, tid, sid, form: d[0x40]! >> 3, nickname: text(d, 0x48, 22), ot: text(d, 0x68, 16), isNicknamed: iv >>> 31 === 1,
    level: (d.length > 136 && d[0x8c]) || levelFromExp(species, u32(d, 0x10)), gender: GENDERS[(d[0x40]! >> 1) & 3], shiny: isShiny(pid, tid, sid, 8),
    egg: ((iv >>> 30) & 1) === 1 || undefined, nature: g5 ? d[0x41] : pid % 25, abilityId: d[0x15], heldItem: u16(d, 0x0a) || undefined,
    ball: (g5 ? d[0x83] : Math.max(d[0x83]!, d[0x86]!)) || undefined, moves: moves(d, 0x28), ivs: ivs(iv), evs: evs(d, 0x18),
    version: d[0x5f] || undefined, metLevel: d[0x84]! & 127, metDate: date(d, 0x7b),
  });
}
function read67(d: Uint8Array, format: 'pk6' | 'pk7' | 'pb7'): PkData {
  if (u16(d, 0xc8) !== 0 || u16(d, 0x58) !== 0) decryptModern(d, 232, u32(d, 0));
  const pid = u32(d, 0x18), tid = u16(d, 0x0c), sid = u16(d, 0x0e), species = u16(d, 0x08), iv = u32(d, 0x74);
  return clean({
    format, species, pid, tid, sid, form: d[0x1d]! >> 3, nickname: utf16(d, 0x40, 26), ot: utf16(d, 0xb0, 26), isNicknamed: iv >>> 31 === 1,
    level: (d.length > 232 && d[0xec]) || levelFromExp(species, u32(d, 0x10)), gender: GENDERS[(d[0x1d]! >> 1) & 3], shiny: isShiny(pid, tid, sid, 16),
    egg: ((iv >>> 30) & 1) === 1 || undefined, nature: d[0x1c], abilityId: d[0x14], heldItem: u16(d, 0x0a) || undefined, ball: d[0xdc] || undefined,
    moves: moves(d, 0x5a), ivs: ivs(iv), evs: format === 'pb7' ? undefined : evs(d, 0x1e), version: d[0xdf] || undefined, metLevel: d[0xdd]! & 127, metDate: date(d, 0xd4),
  });
}
/** Posições que mudam entre os formatos da Switch. */
const SWITCH = {
  pk8: { stored: 328, gender: 2, nick: 0x58, moves: 0x72, iv: 0x8c, ot: 0xf8, version: 0xde, met: 0x11c, ball: 0x124, level: 0x125, party: 0x148, probe: [0x70, 0x110] },
  pb8: { stored: 328, gender: 2, nick: 0x58, moves: 0x72, iv: 0x8c, ot: 0xf8, version: 0xde, met: 0x11c, ball: 0x124, level: 0x125, party: 0x148, probe: [0x70, 0x110] },
  pa8: { stored: 360, gender: 2, nick: 0x60, moves: 0x54, iv: 0x94, ot: 0x110, version: 0xee, met: 0x134, ball: 0x137, level: 0x13d, party: 0x168, probe: [0x78, 0x128] },
  pk9: { stored: 328, gender: 1, nick: 0x58, moves: 0x72, iv: 0x8c, ot: 0xf8, version: 0xce, met: 0x11c, ball: 0x124, level: 0x125, party: 0x148, probe: [0x70, 0x110] },
  pa9: { stored: 328, gender: 1, nick: 0x58, moves: 0x72, iv: 0x8c, ot: 0xf8, version: 0xce, met: 0x11c, ball: 0x124, level: 0x125, party: 0x148, probe: [0x70, 0x110] },
} as const;
function readSwitch(d: Uint8Array, format: keyof typeof SWITCH): PkData {
  const o = SWITCH[format];
  // Blocos de equipe ausentes (arquivo só armazenado): a segunda sonda cai fora do arquivo ou no vazio.
  if (o.probe.some((p) => p + 1 < d.length && u16(d, p) !== 0)) decryptModern(d, o.stored, u32(d, 0));
  const pid = u32(d, 0x1c), tid = u16(d, 0x0c), sid = u16(d, 0x0e), iv = u32(d, o.iv);
  const species = format === 'pk9' || format === 'pa9' ? species9(u16(d, 0x08)) : u16(d, 0x08);
  const tera = format === 'pk9' ? (d[0x95] === 19 ? d[0x94] : d[0x95]) : undefined;
  return clean({
    format, species, pid, tid, sid, form: d[0x24], nickname: utf16(d, o.nick, 26), ot: utf16(d, o.ot, 26), isNicknamed: iv >>> 31 === 1,
    level: (d.length > o.stored && d[o.party]) || levelFromExp(species, u32(d, 0x10)), gender: GENDERS[(d[0x22]! >> o.gender) & 3], shiny: isShiny(pid, tid, sid, 16),
    egg: ((iv >>> 30) & 1) === 1 || undefined, nature: d[0x20], abilityId: u16(d, 0x14), heldItem: u16(d, 0x0a) || undefined, ball: d[o.ball] || undefined,
    moves: moves(d, o.moves), ivs: ivs(iv), evs: format === 'pa8' ? undefined : evs(d, 0x26), version: d[o.version] || undefined,
    metLevel: d[o.level]! & 127, metDate: date(d, o.met), teraType: tera,
  });
}

/** Tamanhos aceitos por extensão (armazenado, equipe). */
const SIZES: Record<PkFormat, readonly number[]> = {
  pk1: [69], pk2: [73], pk3: [80, 100], pk4: [136, 236], pk5: [136, 220], pk6: [232, 260], pk7: [232, 260], pb7: [232, 260],
  pk8: [328, 344], pb8: [328, 344], pa8: [360, 376], pk9: [328, 344], pa9: [328, 344],
};
export const PK_ACCEPT = Object.keys(SIZES).map((f) => `.${f}`);
export type PkResult = { ok: true; data: PkData } | { ok: false; error: string };

export function parsePk(name: string, bytes: Uint8Array): PkResult {
  const format = /\.([a-z]{2}\d)$/i.exec(name)?.[1]?.toLowerCase() as PkFormat | undefined;
  if (!format || !(format in SIZES)) return { ok: false, error: `${name}: extensão não reconhecida. Aceitos: ${PK_ACCEPT.join(', ')}.` };
  if (!SIZES[format].includes(bytes.length)) return { ok: false, error: `${name}: ${bytes.length} bytes não é um tamanho válido de .${format}${format === 'pk1' || format === 'pk2' ? ' (arquivos japoneses não são lidos)' : ''}.` };
  const d = bytes.slice();
  const data = format === 'pk1' || format === 'pk2' ? readGb(d, format)
    : format === 'pk3' ? read3(d)
    : format === 'pk4' || format === 'pk5' ? read45(d, format)
    : format === 'pk6' || format === 'pk7' || format === 'pb7' ? read67(d, format)
    : readSwitch(d, format);
  if (data.species < 1 || data.species > 1025 || (data.nature !== undefined && data.nature > 24)) return { ok: false, error: `${name}: o conteúdo não parece um Pokémon válido.` };
  return { ok: true, data };
}
