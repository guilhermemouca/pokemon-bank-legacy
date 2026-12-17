import type { GoalState } from '../progress/schema';
/** Estados da Living Dex que indicam POSSE (usado para priorizar Pokémon já possuídos; não presume que conheçam o movimento). */
export const POSSESSED_STATES: ReadonlySet<GoalState> = new Set<GoalState>(['obtained', 'transferred', 'registration_confirmed']);
