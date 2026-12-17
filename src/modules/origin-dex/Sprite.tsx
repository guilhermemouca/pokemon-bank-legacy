import { useState } from 'react';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { spriteUrl, type Sprites } from '../../data/catalog';
import { FEMALE_SPRITE_IDS } from '../../catalog/sprite-variants';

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
 * Origem da imagem: 'own' = sprite específico da variedade/forma; 'species-fallback' = sprite da espécie-base usado como
 * SUBSTITUTO (não é representação confirmada da variante); 'none' = sem sprite. Diferenças de sexo e formas que compartilham o
 * id da espécie na PokéAPI caem em 'species-fallback' (só `defaultFront` é referenciado; sprites de sexo/forma não foram listados).
 */
export type SpriteSource = 'own' | 'species-fallback' | 'none';
export function spriteSource(ids: ReadonlySet<number>, pokemonId: number, speciesId: number, isVariant: boolean, female = false): SpriteSource {
  if (female) return FEMALE_SPRITE_IDS.has(pokemonId) ? 'own' : ids.has(speciesId) ? 'species-fallback' : 'none';
  if (isVariant && pokemonId === speciesId) return ids.has(speciesId) ? 'species-fallback' : 'none';
  if (ids.has(pokemonId)) return 'own';
  return ids.has(speciesId) ? 'species-fallback' : 'none';
}
export const FALLBACK_TEXT = 'Sprite da espécie-base usado como substituto (não há sprite específico desta forma/sexo)';

/**
 * Sprite estático decorativo (`alt=""`; o nome está no texto adjacente), em dimensões fixas (sem CLS), `loading="lazy"`.
 * Usa `<img>` nativo em vez de `Image` do S2 de propósito: o `Image` pinta um fundo cinza quadrado atrás do sprite
 * (problema da primeira versão). Se o id (forma) não tem sprite próprio, usa o da espécie.
 */
export function Sprite({ sprites, ids, pokemonId, fallbackId, size, female }: { sprites: Sprites; ids: ReadonlySet<number>; pokemonId: number; fallbackId?: number; size: SpriteSize; female?: boolean }) {
  const hasFemale = female === true && FEMALE_SPRITE_IDS.has(pokemonId);
  const id = hasFemale || ids.has(pokemonId) ? pokemonId : fallbackId !== undefined && ids.has(fallbackId) ? fallbackId : null;
  const [failed, setFailed] = useState(false);
  if (id === null || failed) {
    return <div role="img" aria-label={failed ? 'Imagem indisponível' : 'Sem sprite disponível'} className={EMPTY[size]}>?</div>;
  }
  return <img src={hasFemale ? spriteUrl(sprites, id).replace('/pokemon/', '/pokemon/female/') : spriteUrl(sprites, id)} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} className={BOX[size]} />;
}
