import type { ReactNode } from 'react';
import { IconContext } from '@react-spectrum/s2/Icon';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { ROUTE_ICON, ROUTE_TONE, type Tone } from '../app/icons';
import type { RouteId } from '../app/routes';

const tile = style({
  display: 'grid', alignItems: 'center', justifyItems: 'center', flexShrink: 0, boxSizing: 'border-box',
  size: { size: { S: 28, M: 40, L: 48 } },
  borderRadius: { size: { S: 'default', M: 'lg', L: 'xl' } },
  '--iconPrimary': { type: 'fill', value: 'currentColor' },
  color: {
    tone: {
      red: 'red-1000', orange: 'orange-1000', yellow: 'yellow-1000', green: 'green-1000', turquoise: 'turquoise-1000', cyan: 'cyan-1000', blue: 'blue-1000',
      indigo: 'indigo-1000', purple: 'purple-1000', magenta: 'magenta-1000', pink: 'pink-1000', brown: 'brown-1000', gray: 'gray-800',
    },
  },
  backgroundColor: {
    tone: {
      red: 'red-subtle', orange: 'orange-subtle', yellow: 'yellow-subtle', green: 'green-subtle', turquoise: 'turquoise-subtle', cyan: 'cyan-subtle', blue: 'blue-subtle',
      indigo: 'indigo-subtle', purple: 'purple-subtle', magenta: 'magenta-subtle', pink: 'pink-subtle', brown: 'brown-subtle', gray: 'gray-subtle',
    },
  },
});
const icon = { S: style({ size: 18 }), M: style({ size: 22 }), L: style({ size: 26 }) };

/** Azulejo colorido com um ícone. Sempre decorativo: o nome vem ao lado (D-02). */
export function Tile({ tone, size = 'M', children }: { tone: Tone; size?: 'S' | 'M' | 'L'; children: ReactNode }) {
  return <span className={tile({ tone, size })} aria-hidden="true"><IconContext.Provider value={{ styles: icon[size] }}>{children}</IconContext.Provider></span>;
}

/** O símbolo de cada tela, igual no menu, no título, na Ajuda e no histórico. */
export function RouteTile({ id, size = 'M' }: { id: RouteId; size?: 'S' | 'M' | 'L' }) {
  const RouteIcon = ROUTE_ICON[id];
  return <Tile tone={ROUTE_TONE[id]} size={size}><RouteIcon /></Tile>;
}
