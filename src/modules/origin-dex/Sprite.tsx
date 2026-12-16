import { Image } from '@react-spectrum/s2/Image';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { spriteUrl, type Sprites } from '../../data/catalog';

/** Sprite estático em dimensões fixas (sem CLS), carregado sob demanda; decorativo (o nome está no texto adjacente, D-07). */
export function Sprite({ sprites, ids, pokemonId, size }: { sprites: Sprites; ids: ReadonlySet<number>; pokemonId: number; size: 56 | 96 }) {
  if (!ids.has(pokemonId)) {
    return <div role="img" aria-label="Sem sprite disponível" className={style({ size: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', font: 'ui-sm' })}>?</div>;
  }
  return (
    <Image
      src={spriteUrl(sprites, pokemonId)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      renderError={() => <span className={style({ font: 'ui-sm' })}>Sem imagem</span>}
      styles={style({ size: 56 })}
    />
  );
}
