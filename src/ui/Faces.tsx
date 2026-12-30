import type { ReactNode } from 'react';
import type { Sprites } from '../data/catalog';
import { Sprite, type SpriteSize } from '../modules/origin-dex/Sprite';
import './faces.css';

/** Um Pokémon a desenhar. `species` serve de substituto quando a forma não tem sprite. */
export interface Face { id: number; species?: number; formKey?: string; female?: boolean }

const sets = new WeakMap<Sprites, ReadonlySet<number>>();
/** Ids com sprite, uma vez por catálogo: cartões às centenas não refazem o conjunto. */
export function spriteIdsOf(sprites: Sprites): ReadonlySet<number> {
  let ids = sets.get(sprites);
  if (!ids) sets.set(sprites, ids = new Set(sprites.defaultFront));
  return ids;
}

/** Pokémon lado a lado, um pouco sobrepostos. Decorativo: os nomes ou a contagem estão no texto ao lado. */
export function Faces({ sprites, faces, max = 3, size = 48, trade = false, star = false }: {
  sprites: Sprites; faces: readonly Face[]; max?: number; size?: SpriteSize; /** Troca: seta entre os dois. */ trade?: boolean; /** Estrela dos Shiny. */ star?: boolean;
}) {
  const ids = spriteIdsOf(sprites);
  const shown = faces.length > max + 1 ? faces.slice(0, max) : faces.slice(0, max + 1);
  const rest = faces.length - shown.length;
  const out: ReactNode[] = [];
  shown.forEach((f, i) => {
    if (trade && i) out.push(<svg key="swap" className="faces-swap" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5.5h9.5L10 3M13 10.5H3.5L6 13" /></svg>);
    out.push(<Sprite key={`${f.id}-${f.formKey ?? ''}-${i}`} sprites={sprites} ids={ids} pokemonId={f.id} fallbackId={f.species ?? f.id} size={size} {...(f.formKey ? { formKey: f.formKey } : {})} {...(f.female ? { female: true } : {})} />);
  });
  return <span className="faces" data-trade={trade || undefined} data-n={shown.length} aria-hidden="true">{out}{rest > 0 && <small>+{rest}</small>}{star && <b className="faces-star">★</b>}</span>;
}
