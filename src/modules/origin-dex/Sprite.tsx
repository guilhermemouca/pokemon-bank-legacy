import { useState } from 'react';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { spriteUrl, type Sprites } from '../../data/catalog';

const BOX = {
  40: style({ size: 40, objectFit: 'contain', display: 'block' }),
  56: style({ size: 56, objectFit: 'contain', display: 'block' }),
  72: style({ size: 72, objectFit: 'contain', display: 'block' }),
  96: style({ size: 96, objectFit: 'contain', display: 'block' }),
} as const;
const EMPTY = {
  40: style({ size: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', font: 'ui-sm' }),
  56: style({ size: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', font: 'ui-sm' }),
  72: style({ size: 72, display: 'flex', alignItems: 'center', justifyContent: 'center', font: 'ui-sm' }),
  96: style({ size: 96, display: 'flex', alignItems: 'center', justifyContent: 'center', font: 'ui-sm' }),
} as const;
export type SpriteSize = keyof typeof BOX;

/**
 * Sprite estático decorativo (`alt=""`; o nome está no texto adjacente), em dimensões fixas (sem CLS), `loading="lazy"`.
 * Usa `<img>` nativo em vez de `Image` do S2 de propósito: o `Image` pinta um fundo cinza quadrado atrás do sprite
 * (problema da primeira versão). Se o id (forma) não tem sprite próprio, usa o da espécie.
 */
export function Sprite({ sprites, ids, pokemonId, fallbackId, size }: { sprites: Sprites; ids: ReadonlySet<number>; pokemonId: number; fallbackId?: number; size: SpriteSize }) {
  const id = ids.has(pokemonId) ? pokemonId : fallbackId !== undefined && ids.has(fallbackId) ? fallbackId : null;
  const [failed, setFailed] = useState(false);
  if (id === null || failed) {
    return <div role="img" aria-label={failed ? 'Imagem indisponível' : 'Sem sprite disponível'} className={EMPTY[size]}>?</div>;
  }
  return <img src={spriteUrl(sprites, id)} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} className={BOX[size]} />;
}
