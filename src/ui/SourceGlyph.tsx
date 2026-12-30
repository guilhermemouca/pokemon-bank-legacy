import type { ReactNode } from 'react';
import './source-glyph.css';

const SOURCE: Record<string, ReactNode> = {
  raid: <><path d="M8 1.5 14 4v4c0 3.5-2.5 5.5-6 6.5C4.5 13.5 2 11.5 2 8V4Z" /><path d="m8 5 .9 1.9 2.1.3-1.5 1.5.4 2.1L8 9.8l-1.9 1 .4-2.1L5 7.2l2.1-.3Z" fill="currentColor" stroke="none" /></>,
  egg: <><path d="M8 1.5c2.5 0 4.8 4 4.8 7.2a4.8 4.8 0 0 1-9.6 0C3.2 5.5 5.5 1.5 8 1.5Z" /><path d="m3.5 8 1.5-1 1.5 1L8 7l1.5 1L11 7l1.5 1" /></>,
  event: <><rect x="2" y="3" width="12" height="11" rx="2" /><path d="M2 6.5h12M5 1.5v3M11 1.5v3" /></>,
  research: <><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 4 4" /></>,
  evolve: <path d="M8 14V3M3.5 7.5 8 3l4.5 4.5" />,
};
/** De onde vem um Pokémon no GO: reide, ovo, evento ou pesquisa. O nome vem sempre junto. */
export const SourceGlyph = ({ src, size = 14 }: { src: string; size?: number }) =>
  <svg className="source-glyph" data-src={src} viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{SOURCE[src]}</svg>;
