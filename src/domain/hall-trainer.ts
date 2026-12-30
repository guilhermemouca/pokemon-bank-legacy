/** Vínculo entre um save do Hall da Fama e um treinador do Perfil. */
import { canonicalGame, type TrainerProfile } from '../progress/trainer-profiles';
import type { HallSave } from './hall';
import { ORIGIN_GROUPS } from './origin-equivalence';

/** O Hall não separa Virtual Console nem as edições japonesas: `game:red-vc` e `game:red` são o mesmo `red`. */
const hallId = (id: string) => canonicalGame(id).replace(/^game:/, '').replace(/[-:](vc|japan)$/, '').replaceAll('-', '');
const gamesOf = (p: TrainerProfile) => p.games.flatMap((id) => ORIGIN_GROUPS.find((g) => g.id === id)?.members ?? [id]).map(hallId);

/** Treinadores que servem ao jogo: os dele, depois os que valem para todos. "Outro jogo" aceita qualquer um. */
export function profilesForGame(profiles: readonly TrainerProfile[], gameId: string): TrainerProfile[] {
  if (gameId === 'other') return [...profiles];
  return [...profiles.filter((p) => gamesOf(p).includes(gameId)), ...profiles.filter((p) => !p.games.length)];
}
export const profileOf = (save: HallSave, profiles: readonly TrainerProfile[]) => profiles.find((p) => p.id === save.profileId);

/** Copia nome e ID para o save, que continua legível sem o Perfil. Sem ID no Perfil, vale o do save. */
export const linkTrainer = (save: HallSave, p: TrainerProfile): HallSave => ({ ...save, profileId: p.id, trainer: p.name, trainerId: p.trainerId || save.trainerId });
export const unlinkTrainer = (save: HallSave): HallSave => ({ ...save, profileId: undefined });

/** Save como deve aparecer: com os dados atuais do treinador vinculado. */
export function withTrainer(save: HallSave, profiles: readonly TrainerProfile[]): HallSave {
  const p = profileOf(save, profiles);
  return p ? linkTrainer(save, p) : save;
}

/** Com o treinador ainda vazio, vincula o único que é deste jogo; na dúvida, não escolhe. */
export function suggestTrainer(save: HallSave, profiles: readonly TrainerProfile[]): HallSave {
  if (save.gameId === 'other' || save.trainer || save.trainerId) return save;
  const own = profiles.filter((p) => gamesOf(p).includes(save.gameId));
  return own.length === 1 ? linkTrainer(save, own[0]!) : save;
}

/** Trocar o jogo desfaz o vínculo com treinador de outro jogo, sem deixar o nome dele para trás. */
export function changeGame(save: HallSave, gameId: string, profiles: readonly TrainerProfile[]): HallSave {
  const p = profileOf(save, profiles);
  const next = { ...save, gameId };
  return p && !profilesForGame(profiles, gameId).includes(p) ? { ...unlinkTrainer(next), trainer: '', trainerId: '', secretId: '' } : next;
}
