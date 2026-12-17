import { useCallback, useSyncExternalStore } from 'react';
import type { GoalState } from '../progress/schema';
import type { Goal } from '../progress/schema';
import { useApp } from './context';

/** Re-renderiza a cada alteração do progresso (para visões agregadas). */
export function useProgressVersion(): number {
  const { store } = useApp();
  return useSyncExternalStore(store.subscribe, store.getVersion);
}

/** Re-renderiza somente quando o objetivo DESTA espécie muda. */
export function useGoal(identifier: string): Goal | undefined {
  const { store } = useApp();
  const sub = useCallback((fn: () => void) => store.subscribeKey(identifier, fn), [store, identifier]);
  return useSyncExternalStore(sub, () => store.get(identifier));
}

export const useGoalState = (identifier: string): GoalState => useGoal(identifier)?.state ?? 'pending';

/** Re-renderiza a cada alteração das conclusões de HOME Challenges. */
export function useChallengeVersion(): number {
  const { challenges } = useApp();
  return useSyncExternalStore(challenges.subscribe, challenges.getVersion);
}
