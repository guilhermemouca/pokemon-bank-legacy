/**
 * Perfis de treinador (OT próprio). Guardados em `settings['trainer-profiles']` (entram nos backups).
 * Um usuário pode ter nomes/IDs diferentes por jogo: `games` lista ids `game:`/`version:`/`group:`; vazio = todos.
 */
export const TRAINER_PROFILES_KEY = 'trainer-profiles';
export interface TrainerProfile { id: string; name: string; games: string[]; trainerId?: string; notes?: string }
export interface TrainerProfiles { version: 1; profiles: TrainerProfile[] }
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
    profiles.push({ id, name, games: Array.isArray(o.games) ? o.games.filter((g): g is string => typeof g === 'string') : [], ...(trainerId ? { trainerId } : {}), ...(notes ? { notes } : {}) });
  }
  return { version: 1, profiles };
}
export const newProfileId = (existing: readonly TrainerProfile[]) => { let n = existing.length + 1; while (existing.some((p) => p.id === `profile-${n}`)) n++; return `profile-${n}`; };

/** Perfis que cobrem a origem (por jogo exato ou grupo); `games` vazio cobre qualquer origem. */
export function profilesFor(profiles: readonly TrainerProfile[], originIds: readonly string[]): TrainerProfile[] {
  return profiles.filter((p) => p.games.length === 0 || p.games.some((g) => originIds.includes(g)));
}
