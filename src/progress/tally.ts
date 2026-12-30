import type { RegistryStore } from './registry-store';

/** Contagens declaradas de um módulo: só o que o usuário marcou (o total do catálogo é parcial, então não há percentual). */
export function tally(r: RegistryStore) {
  let reg = 0, pend = 0;
  for (const k of r.keys()) { const st = r.statusOf(k); if (st === 'registered') reg++; else if (st === 'pending') pend++; }
  return { reg, pend };
}
