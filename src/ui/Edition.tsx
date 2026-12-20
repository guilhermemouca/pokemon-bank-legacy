import { gameArt } from './gameArt';
import { PickerItem, Text } from '@react-spectrum/s2/Picker';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };

const colors = {
  red: style({ backgroundColor: 'red-600' }), blue: style({ backgroundColor: 'blue-600' }),
  gold: style({ backgroundColor: 'yellow-600' }),
  green: style({ backgroundColor: 'green-600' }), teal: style({ backgroundColor: 'turquoise-600' }),
  pink: style({ backgroundColor: 'pink-600' }), purple: style({ backgroundColor: 'purple-600' }),
  orange: style({ backgroundColor: 'orange-600' }), ink: style({ backgroundColor: 'gray-900' }),
};
type Emblem = [string, keyof typeof colors];

const regions: Record<string, Emblem> = {
  kanto: ['KA','red'], johto: ['JO','gold'], hoenn: ['HO','green'], sinnoh: ['SI','blue'],
  unova: ['UN','ink'], kalos: ['KL','pink'], alola: ['AL','orange'], galar: ['GA','purple'],
  hisui: ['HI','teal'], paldea: ['PA','red'], orre: ['OR','orange'], lumiose: ['LU','green'],
};

export function EditionIcon({ id, name = id, region = false }: { id: string; name?: string; region?: boolean }) {
  if (['all', '__none__', 'unknown', 'switch'].includes(id)) return null;
  const place = region || id.startsWith('group:') ? regions[id.replace(/^group:/, '').split('-')[0]!.toLowerCase()] : undefined;
  if (!place) {
    const images = gameArt(id, name);
    if (!images.length) return null;
    return <span aria-hidden="true" className={style({ display: 'inline-flex', verticalAlign: 'middle', gap: 2, marginEnd: 4 })}>
      {images.map(src => <img key={src} src={src} alt="" width="24" height="24" decoding="async"
        loading="lazy" referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; }}
        className={style({ objectFit: 'contain', borderRadius: 'sm' })} />)}
    </span>;
  }
  const [code, tone] = place;
  return <span aria-hidden="true" className={style({
    display: 'inline-flex', flexDirection: 'column', verticalAlign: 'middle', alignItems: 'center',
    size: 20, flexShrink: 0, marginEnd: 4, backgroundColor: 'gray-100', overflow: 'hidden',
    borderWidth: 1, borderStyle: 'solid', borderColor: 'gray-400', boxSizing: 'border-box',
    borderRadius: 'full',
  })}>
    <span className={colors[tone] + ' ' + stripe} />
    <span className={style({ font: 'detail-sm', fontWeight: 'bold', fontSize: '[9px]', lineHeight: '[13px]', color: 'neutral' })}>
      {code}
    </span>
  </span>;
}
const stripe = style({ width: 'full', height: 4 });

export function editionItem({ id, name, region, game }: { id: string | number; name: string; region?: string; game?: string }) {
  return <PickerItem key={id} id={id} textValue={name}>
    <Text slot="label">
      <span className={style({ display: 'inline-flex', alignItems: 'center', maxWidth: 'full' })}>
        <EditionIcon id={region ?? game ?? String(id)} name={name} region={!!region} />
        <span>{name}</span>
      </span>
    </Text>
  </PickerItem>;
}
