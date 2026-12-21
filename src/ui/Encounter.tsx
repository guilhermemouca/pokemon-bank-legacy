import type { ReactNode } from 'react';
import './encounter.css';

const path = {
  walk: <><path d="M5 2.5c1.4 0 2 1.3 2 3S6.4 9 5.2 9 3 7.6 3 5.7 3.600 2.5 5 2.5Z"/><path d="M3.6 11h3v1.2a1.5 1.5 0 0 1-3 0Z"/><path d="M11 5.500c1.400 0 2 1.3 2 3.2S12 12 10.8 12 9 10.400 9 8.600s.6-3.100 2-3.100Z"/></>,
  surf: <path d="M1.5 6c2-2 3.5-2 5 0s3.500 2 5 0c1-1.200 2-1.500 3-1M1.500 11c2-2 3.500-2 5 0s3.500 2 5 0c1-1.200 2-1.500 3-1"/>,
  rod: <path d="M9 1.5v8a3 3 0 0 1-6 0V8l2 1.500M9 1.500h.1"/>,
  tree: <path d="M8 1.5 3.500 7H6l-3 4h10l-3-4h2.500ZM8 11v3.500"/>,
  rock: <path d="M2 13.500 3.500 7 7 3.500l4 1.500 3 8.500ZM7 3.500 8.500 8 14 13.500"/>,
  grass: <path d="M2 14c0-4 1-6 2.500-8C5 9 6 11 6 14M6 14c0-6 1-9 2-12 1 3 2 6 2 12M10 14c0-3 1-5 2.500-8C13.500 8 14 10 14 14"/>,
  other: <path d="M8 2v3M8 11v3M2 8h3M11 8h3"/>,
};
const iconFor = (method: string): keyof typeof path =>
  /walk|a pé/i.test(method) ? 'walk' : /rod|vara/i.test(method) ? 'rod' : /surf|seaweed|water/i.test(method) ? 'surf'
    : /headbutt|cabeçada|tree/i.test(method) ? 'tree' : /rock|cave/i.test(method) ? 'rock' : /grass|flower/i.test(method) ? 'grass' : 'other';

/** Ícone decorativo do método; o nome continua escrito ao lado. */
export function Method({ method, children }: { method: string; children?: ReactNode }) {
  return <span className="enc-method">
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">{path[iconFor(method)]}</svg>
    {children ?? method}
  </span>;
}

export const rarity = (chance: number) => (chance >= 30 ? 'common' : chance >= 10 ? 'medium' : 'rare');
const RARITY_NAME = { common: 'comum', medium: 'intermediário', rare: 'raro' };

/** A cor reforça o número, que continua sendo a informação. */
export function Chance({ value }: { value: number | null }) {
  if (value === null) return <span className="enc-chance" title="Chance desconhecida" aria-label="Chance desconhecida">?%</span>;
  return <span className="enc-chance" data-rarity={rarity(value)} title={`Encontro ${RARITY_NAME[rarity(value)]}`}>{value}%</span>;
}
