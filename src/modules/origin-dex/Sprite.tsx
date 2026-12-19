import { useState } from 'react';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { spriteUrl, type Sprites } from '../../data/catalog';
import { FEMALE_SPRITE_IDS, NAMED_FORM_SPRITES } from '../../catalog/sprite-variants';

const BOX = {
  32: style({ size: 32, objectFit: 'contain', display: 'block' }),
  40: style({ size: 40, objectFit: 'contain', display: 'block' }),
  48: style({ size: 48, objectFit: 'contain', display: 'block' }),
  56: style({ size: 56, objectFit: 'contain', display: 'block' }),
  72: style({ size: 72, objectFit: 'contain', display: 'block' }),
  96: style({ size: 96, objectFit: 'contain', display: 'block' }),
} as const;
const EMPTY = {
  32: style({ size: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', font: 'ui-sm' }),
  40: style({ size: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', font: 'ui-sm' }),
  48: style({ size: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', font: 'ui-sm' }),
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
/** Sprite nomeado `{espécie}-{forma}` (formas cosméticas que compartilham o id da espécie), se existir no commit fixado. */
export const namedFormSprite = (speciesId: number, formKey?: string): string | null => (formKey && NAMED_FORM_SPRITES.has(`${speciesId}-${formKey}`) ? `${speciesId}-${formKey}` : null);
export function spriteSource(ids: ReadonlySet<number>, pokemonId: number, speciesId: number, isVariant: boolean, female = false, formKey?: string): SpriteSource {
  if (!female && pokemonId === speciesId && namedFormSprite(speciesId, formKey)) return 'own';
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
export function Sprite({ sprites, ids, pokemonId, fallbackId, size, female, formKey }: { sprites: Sprites; ids: ReadonlySet<number>; pokemonId: number; fallbackId?: number; size: SpriteSize; female?: boolean; formKey?: string }) {
  const named = !female && (fallbackId ?? pokemonId) === pokemonId ? namedFormSprite(pokemonId, formKey) : null;
  const hasFemale = female === true && FEMALE_SPRITE_IDS.has(pokemonId);
  const id = hasFemale || ids.has(pokemonId) ? pokemonId : fallbackId !== undefined && ids.has(fallbackId) ? fallbackId : null;
  const [failed, setFailed] = useState(false);
  if (named && !failed) return <img src={spriteUrl(sprites, 0).replace('/0.png', `/${named}.png`)} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} className={BOX[size]} />;
  if (id === null || failed) {
    return <div role="img" aria-label={failed ? 'Imagem indisponível' : 'Sem sprite disponível'} className={EMPTY[size]}>?</div>;
  }
  return <img src={hasFemale ? spriteUrl(sprites, id).replace('/pokemon/', '/pokemon/female/') : spriteUrl(sprites, id)} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} className={BOX[size]} />;
}
