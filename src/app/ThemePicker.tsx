import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { DialogTrigger, Popover } from '@react-spectrum/s2/Popover';
import { Text } from '@react-spectrum/s2/Text';
import Contrast from '@react-spectrum/s2/icons/Contrast';
import DeviceDesktopMobile from '@react-spectrum/s2/icons/DeviceDesktopMobile';
import Lighten from '@react-spectrum/s2/icons/Lighten';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { ModeChoice } from '../ui/ModeChoice';
import { useApp } from './context';

const modes = { dark: ['Escuro', Contrast], light: ['Claro', Lighten], auto: ['Sistema', DeviceDesktopMobile] } as const;

/** Seletor de modo de cor em chunk próprio (carregado após a primeira renderização do shell). */
export default function ThemePicker() {
  const { prefs } = useApp();
  const [name, Icon] = modes[prefs.theme];
  return (
    <DialogTrigger>
      <ActionButton aria-label={`Tema: ${name}`} styles={style({ flexShrink: 0 })}>
        <Icon />
        <Text>Tema</Text>
      </ActionButton>
      <Popover aria-label="Tema" placement="bottom end">
        <div className={style({ padding: 16 })}><ModeChoice label="Tema" /></div>
      </Popover>
    </DialogTrigger>
  );
}
