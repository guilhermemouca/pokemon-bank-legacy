import type { AppCtx } from './context';

/** Espera todas as gravações pendentes antes de exportar, restaurar, sincronizar ou atualizar o app. */
export const flushAll = (s: Pick<AppCtx, 'store' | 'challenges' | 'moveDex' | 'abilityDex' | 'special' | 'specialLinks'>) =>
  Promise.all([s.store, s.challenges, s.moveDex, s.abilityDex, s.special, s.specialLinks].map((x) => x.flush()));
