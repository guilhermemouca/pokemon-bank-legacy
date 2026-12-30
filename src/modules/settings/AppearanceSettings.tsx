import { Button } from '@react-spectrum/s2/Button';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import BrightnessContrast from '@react-spectrum/s2/icons/BrightnessContrast';
import Lightbulb from '@react-spectrum/s2/icons/Lightbulb';
import LineHeight from '@react-spectrum/s2/icons/LineHeight';
import PinOn from '@react-spectrum/s2/icons/PinOn';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { choices, quickIds } from '../../app/quick-nav';
import { ModeChoice } from '../../ui/ModeChoice';
import { SettingCard, SettingRow, SwitchRow } from './parts';

export default function AppearanceSettings() {
  const { prefs, setPref } = useApp();
  const pins = quickIds(prefs.quickModules);
  return <>
    <SettingCard title="Aparência">
      <SettingRow icon={BrightnessContrast} title="Modo de cor" text="“Sistema” acompanha o aparelho." below={<ModeChoice />} />
      <SwitchRow icon={LineHeight} title="Layout compacto" text="Menos espaço entre os itens, para ver mais de uma vez."
        isSelected={prefs.compactLayout === true} onChange={(on) => setPref('compactLayout', on)} />
    </SettingCard>
    <SettingCard title="Ajuda na tela">
      <SwitchRow icon={Lightbulb} title="Dicas da Brigette e do Professor Willow" text="Recados na Visão geral e no Pokémon GO e o botão de dicas em cada tela."
        isSelected={prefs.assistant !== false} onChange={(on) => setPref('assistant', on)} />
    </SettingCard>
    <SettingCard title="Atalhos">
      <SettingRow icon={PinOn} title="Duas telas sempre à mão" text="Aparecem na barra inferior do celular e no topo da busca de telas. Escolher a que já está no outro atalho troca as duas de lugar." below={
        <div className="shortcut-pickers">
          {pins.map((id, i) => <Picker key={i} label={`Atalho ${i + 1}`} selectedKey={id} styles={style({ width: 'full', minWidth: 0 })}
            onSelectionChange={(key) => {
              if (key == null) return;
              setPref('quickModules', pins.map((value, index) => index === i ? String(key) : value === key ? id : value));
            }}>
            {choices.map((r) => <PickerItem id={r.id} key={r.id}>{r.title}</PickerItem>)}
          </Picker>)}
          <div><Button variant="secondary" onPress={() => setPref('quickModules', quickIds(null))}>Restaurar atalhos</Button></div>
        </div>} />
    </SettingCard>
  </>;
}
