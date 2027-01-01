import { lightDark, style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { TYPE_NAME } from '../domain/movedex';

/** Matizes do Spectrum mais próximos dos usados nos jogos. O nome do tipo sempre acompanha a cor (D-02). */
const tag = style({
  display: 'inline-flex', alignItems: 'center', gap: 4, paddingStart: 4, paddingEnd: 8, borderRadius: 'full', font: 'detail-sm', color: 'gray-1000',
  backgroundColor: {
    default: 'gray-subtle',
    type: {
      2: 'red-subtle', 3: 'cyan-subtle', 4: 'fuchsia-subtle', 5: 'brown-subtle', 6: 'cinnamon-subtle', 7: 'chartreuse-subtle', 8: 'purple-subtle',
      9: 'silver-subtle', 10: 'orange-subtle', 11: 'blue-subtle', 12: 'green-subtle', 13: 'yellow-subtle', 14: 'magenta-subtle', 15: 'turquoise-subtle',
      16: 'indigo-subtle', 17: 'neutral-subtle', 18: 'pink-subtle', 10002: 'purple-subtle',
    },
  },
});
const dot = style({
  size: 8, borderRadius: 'full', flexShrink: 0,
  backgroundColor: {
    default: 'gray',
    type: {
      2: 'red', 3: 'cyan', 4: 'fuchsia', 5: 'brown', 6: 'cinnamon', 7: 'chartreuse', 8: 'purple', 9: 'silver', 10: 'orange', 11: 'blue', 12: 'green',
      13: 'yellow', 14: 'magenta', 15: 'turquoise', 16: 'indigo', 17: lightDark('gray-800', 'gray-600'), 18: 'pink', 10002: 'purple',
    },
  },
});

export function TypeTag({ typeId }: { typeId: number }) {
  const type = String(typeId) as '2';
  return <span className={tag({ type })} lang="en"><span className={dot({ type })} aria-hidden="true" />{TYPE_NAME[typeId] ?? '—'}</span>;
}
