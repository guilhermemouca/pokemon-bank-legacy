import { Button } from '@react-spectrum/s2/Button';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { Radio, RadioGroup } from '@react-spectrum/s2/RadioGroup';
import { SegmentedControl, SegmentedControlItem, Text } from '@react-spectrum/s2/SegmentedControl';
import Asset from '@react-spectrum/s2/icons/Asset';
import BrightnessContrast from '@react-spectrum/s2/icons/BrightnessContrast';
import Contrast from '@react-spectrum/s2/icons/Contrast';
import DeviceDesktopMobile from '@react-spectrum/s2/icons/DeviceDesktopMobile';
import Lightbulb from '@react-spectrum/s2/icons/Lightbulb';
import Lighten from '@react-spectrum/s2/icons/Lighten';
import LineHeight from '@react-spectrum/s2/icons/LineHeight';
import PinOn from '@react-spectrum/s2/icons/PinOn';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp, type Prefs, type ThemePref } from '../../app/context';
import { choices, quickIds } from '../../app/quick-nav';
import { useMediaQuery } from '../../app/routes';
import { LOOKS } from './labels';
import { SettingCard, SettingRow, SwitchRow } from './parts';

export default function AppearanceSettings() {
  const { prefs, setPref } = useApp();
  const phone = useMediaQuery('(max-width: 599px)'); // sem ícones, as três opções cabem
  const pins = quickIds(prefs.quickModules);
  return <>
    <SettingCard title="Aparência">
      <SettingRow icon={BrightnessContrast} title="Modo de cor" text="“Sistema” acompanha o aparelho.">
        <SegmentedControl aria-label="Modo de cor" selectedKey={prefs.theme} onSelectionChange={(k) => setPref('theme', k as ThemePref)}>
          <SegmentedControlItem id="light">{!phone && <Lighten />}<Text>Claro</Text></SegmentedControlItem>
          <SegmentedControlItem id="dark">{!phone && <Contrast />}<Text>Escuro</Text></SegmentedControlItem>
          <SegmentedControlItem id="auto">{!phone && <DeviceDesktopMobile />}<Text>Sistema</Text></SegmentedControlItem>
        </SegmentedControl>
      </SettingRow>
      <SettingRow icon={Asset} title="Estilo visual" text="Muda cores e molduras. As funções são as mesmas." below={
        <RadioGroup aria-label="Estilo visual" orientation="horizontal" value={prefs.appearance ?? 'classic'} onChange={(v) => setPref('appearance', v as Prefs['appearance'])}>
          {LOOKS.map(([id, name]) => <Radio key={id} value={id}>
            <span className="look-choice"><span className="look-preview" data-look={id} aria-hidden="true"><i /><i /><i /></span><span>{name}</span></span>
          </Radio>)}
        </RadioGroup>} />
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
