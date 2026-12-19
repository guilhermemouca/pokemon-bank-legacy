/**
 * Perfis de treinador (OT próprio). Guardados em `settings['trainer-profiles']` (entram nos backups).
 * Um usuário pode ter nomes/IDs diferentes por jogo: `games` lista ids `game:`/`version:`/`group:`; vazio = todos.
 */
import { groupOf, memberKey, ORIGIN_GROUPS } from '../domain/origin-equivalence';

export const TRAINER_PROFILES_KEY = 'trainer-profiles';
export interface TrainerProfile { id: string; name: string; games: string[]; trainerId?: string; gender?: 'male' | 'female'; notes?: string }
export interface TrainerProfiles { version: 1; profiles: TrainerProfile[]; nickname?: string; homeId?: string; friendCode?: string; avatar?: string }
export const EMPTY_PROFILES: TrainerProfiles = { version: 1, profiles: [] };

const strOr = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
export function normalizeProfiles(raw: unknown): TrainerProfiles {
  const list = (raw && typeof raw === 'object' && Array.isArray((raw as TrainerProfiles).profiles) ? (raw as TrainerProfiles).profiles : []) as unknown[];
  const seen = new Set<string>();
  const profiles: TrainerProfile[] = [];
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const id = strOr(o.id), name = strOr(o.name);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    const trainerId = strOr(o.trainerId), notes = strOr(o.notes);
    profiles.push({ id, name, ...(o.gender === 'male' || o.gender === 'female' ? { gender: o.gender } : {}), games: Array.isArray(o.games) ? o.games.filter((g): g is string => typeof g === 'string') : [], ...(trainerId ? { trainerId } : {}), ...(notes ? { notes } : {}) });
  }
  const source = (raw ?? {}) as Partial<TrainerProfiles>;
  const avatar = strOr(source.avatar);
  return {
    version: 1, profiles, nickname: strOr(source.nickname), homeId: strOr(source.homeId),
    friendCode: strOr(source.friendCode),
    avatar: avatar && avatar.length < 400000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(avatar) ? avatar : undefined,
  };
}

/** Perfis que cobrem a origem (por jogo exato ou grupo); `games` vazio cobre qualquer origem. */
export function profilesFor(profiles: readonly TrainerProfile[], originIds: readonly string[]): TrainerProfile[] {
  const ids = new Set(originIds.map(canonicalGame));
  return profiles.filter(p => !p.games.length || p.games.some(g => ids.has(canonicalGame(g))));
}

export function canonicalGame(id: string) {
  if (id === 'group:go') return 'game:pokemon-go';
  const normalized = id.replace(/^version:/, 'game:');
  return normalized === 'game:go' ? 'game:pokemon-go' : normalized;
}

const titles: Record<string, string> = {
  xd: 'XD', 'pokemon-go': 'Pokémon GO', firered: 'FireRed', leafgreen: 'LeafGreen', heartgold: 'HeartGold',
  soulsilver: 'SoulSilver', 'firered-switch': 'FireRed (Switch)', 'leafgreen-switch': 'LeafGreen (Switch)',
  'lets-go-pikachu': 'Let’s Go, Pikachu!', 'lets-go-eevee': 'Let’s Go, Eevee!',
  'legends-za': 'Legends: Z-A', 'legends-arceus': 'Legends: Arceus', 'sun-moon-demo': 'Sun / Moon Demo',
};
export const gameOptions = ORIGIN_GROUPS.flatMap(group => group.members.filter(member => member !== 'go').map(member => {
  const id = 'game:' + member.replace(':vc', '-vc');
  const name = titles[member] ?? member.replace(':vc', ' VC').split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ');
  return { id, name };
}));

export function applicableProfiles(data: TrainerProfiles, origin?: string) {
  if (!origin) return profilesFor(data.profiles, []);
  const group = groupOf(origin);
  const games = memberKey(origin) ? [origin] : group.members.map(m => 'game:' + m.replace(':vc', '-vc'));
  return profilesFor(data.profiles, [group.id, ...games]);
}

export function defaultTrainer(data: TrainerProfiles, origin?: string) {
  const exact = origin && memberKey(origin)
    ? data.profiles.filter(p => p.games.some(g => canonicalGame(g) === canonicalGame(origin)))
    : [];
  const profile = exact.length === 1 ? exact.at(0) : undefined;
  return {
    name: profile?.name.trim() || data.nickname?.trim(),
    trainerId: profile?.trainerId?.trim() || data.homeId?.trim(),
    source: profile && origin ? gameOptions.find(g => g.id === canonicalGame(origin))?.name : 'HOME',
  };
}
