import type { GoalState } from '../../progress/schema';

export function ProgressIcon({ state, size = 18 }: { state: GoalState; size?: number }) {
  const home = state === 'transferred' || state === 'registration_confirmed';
  if (!home && state !== 'obtained') return null;
  return <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label={home ? 'No Pokémon HOME' : 'Obtido'} style={{ verticalAlign: 'middle', flexShrink: 0 }}>
    {home ? <><path d="M2 11 12 2l10 9v10H2Z" fill="#39d9a4" stroke="#104c48" strokeWidth="1.5"/><path d="M6 12 12 6.5 18 12v6H6Z" fill="white"/><circle cx="12" cy="14" r="3.6" fill="#148477"/><circle cx="12" cy="14" r="1.7" fill="white"/></> :
      <g stroke="#20242b" strokeWidth="1.7"><circle cx="12" cy="12" r="10" fill="white"/><path d="M2 12a10 10 0 0 1 20 0Z" fill="#ff4747"/><circle cx="12" cy="12" r="3.6" fill="white"/></g>}
  </svg>;
}
