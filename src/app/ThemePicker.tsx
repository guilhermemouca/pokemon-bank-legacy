import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import type { ThemePref } from './context';

const THEMES: { id: ThemePref; label: string }[] = [
  { id: 'auto', label: 'Tema: automático' },
  { id: 'light', label: 'Tema: claro' },
  { id: 'dark', label: 'Tema: escuro' },
];

/** Seletor de tema em chunk próprio (carregado após a primeira renderização do shell). */
export default function ThemePicker({ value, onChange }: { value: ThemePref; onChange: (t: ThemePref) => void }) {
  return (
    <Picker aria-label="Tema de cores" size="S" selectedKey={value} onSelectionChange={(k) => onChange(k as ThemePref)} styles={style({ width: { default: 128, md: 168 }, flexShrink: 0 })}>
      {THEMES.map((t) => <PickerItem key={t.id} id={t.id}>{t.label}</PickerItem>)}
    </Picker>
  );
}
