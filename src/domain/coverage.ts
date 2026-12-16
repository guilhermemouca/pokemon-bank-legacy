/**
 * Progresso sobre um universo possivelmente incompleto nunca é "conclusão integral".
 * `universe: 'partial'` (padrão enquanto houver lacunas de cobertura) impede `complete`.
 */
export interface ProgressSummary { done: number; knownTotal: number; complete: boolean; label: 'parcial' | 'completo'; percentOfKnown: number | null }

export function summarizeProgress(done: number, knownTotal: number, universe: 'partial' | 'complete' = 'partial'): ProgressSummary {
  const complete = universe === 'complete' && knownTotal > 0 && done >= knownTotal;
  return { done, knownTotal, complete, label: universe === 'complete' ? 'completo' : 'parcial', percentOfKnown: knownTotal > 0 ? Math.round((done / knownTotal) * 1000) / 10 : null };
}
