import { isObtainedState } from '../data/origins-view';
import type { ProgressStore } from '../progress/store';

const KEY = 'pbl-dex-day';
/**
 * Marcados hoje neste aparelho: a diferença para o total na primeira abertura do dia. Não é progresso nem entra nos backups,
 * e desmarcar reduz a conta (nunca abaixo de zero). Registros antigos que chegam de um backup não contam como novidade.
 */
export function obtainedToday(store: ProgressStore, now = new Date()): number {
  let done = 0, touched = 0;
  const day = now.toLocaleDateString('sv');
  for (const [, g] of store.entries()) if (isObtainedState(g.state)) {
    done++;
    if (new Date(g.updatedAt).toLocaleDateString('sv') === day) touched++;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { day?: string; done?: number } | null;
    if (saved?.day === day && typeof saved.done === 'number') return Math.max(0, Math.min(done - saved.done, touched));
    localStorage.setItem(KEY, JSON.stringify({ day, done }));
  } catch { /* sem armazenamento não há contagem do dia */ }
  return 0;
}
