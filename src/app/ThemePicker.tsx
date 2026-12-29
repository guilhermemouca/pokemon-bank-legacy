import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { DialogTrigger, Popover } from '@react-spectrum/s2/Popover';
import { Radio, RadioGroup } from '@react-spectrum/s2/RadioGroup';
import { Text } from '@react-spectrum/s2/Text';
import BrightnessContrast from '@react-spectrum/s2/icons/BrightnessContrast';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp, type ThemePref, type Prefs } from './context';

const modes = { dark: 'Escuro', light: 'Claro', auto: 'Sistema' };

/** Seletor de tema em chunk próprio (carregado após a primeira renderização do shell). */
export default function ThemePicker() {
  const { prefs, setPref } = useApp();
  return (
    <DialogTrigger>
      <ActionButton styles={style({ flexShrink: 0 })}>
        <BrightnessContrast />
        <Text>{`Tema · ${modes[prefs.theme]}`}</Text>
      </ActionButton>
      <Popover aria-label="Tema" placement="bottom end" styles={style({ width: 264 })}>
        <div className={style({ display: 'flex', flexDirection: 'column', gap: 16, padding: 16 })}>
          <RadioGroup label="Modo de cor" value={prefs.theme}
            onChange={value => setPref('theme', value as ThemePref)}>
            {Object.entries(modes).map(([id, label]) => <Radio key={id} value={id}>{label}</Radio>)}
          </RadioGroup>
          <RadioGroup label="Estilo visual" value={prefs.appearance ?? 'classic'}
            onChange={value => setPref('appearance', value as Prefs['appearance'])}>
            <Radio value="classic">Original</Radio>
            <Radio value="go">Pokémon GO</Radio>
            <Radio value="home">Pokémon HOME</Radio>
            <Radio value="3ds">Nintendo 3DS</Radio>
            <Radio value="scarlet">Pokémon Scarlet</Radio>
          </RadioGroup>
        </div>
      </Popover>
    </DialogTrigger>
  );
}
