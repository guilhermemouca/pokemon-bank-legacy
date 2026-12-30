import { Radio, RadioGroup } from '@react-spectrum/s2/RadioGroup';
import { useApp, type ThemePref } from '../app/context';
import './mode-choice.css';

const MODES: [ThemePref, string][] = [['light', 'Claro'], ['dark', 'Escuro'], ['auto', 'Sistema']];

/** Claro, escuro ou o do aparelho, cada um com uma miniatura da tela. */
export function ModeChoice({ label }: { label?: string }) {
  const { prefs, setPref } = useApp();
  return <RadioGroup {...(label ? { label } : { 'aria-label': 'Modo de cor' })} orientation="horizontal" value={prefs.theme} onChange={(v) => setPref('theme', v as ThemePref)}>
    {MODES.map(([id, name]) => <Radio key={id} value={id}>
      <span className="mode-choice">
        <span className="mode-preview" aria-hidden="true">{(id === 'auto' ? ['light', 'dark'] : [id]).map((m) => <span key={m} data-mode={m}><i /><i /><i /></span>)}</span>
        <span>{name}</span>
      </span>
    </Radio>)}
  </RadioGroup>;
}
