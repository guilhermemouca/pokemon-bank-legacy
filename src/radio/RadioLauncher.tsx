import { Suspense, lazy, useState } from 'react';
import { ActionButton, Text } from '@react-spectrum/s2/ActionButton';
import { Tooltip, TooltipTrigger } from '@react-spectrum/s2/Tooltip';
import MusicNote from '@react-spectrum/s2/icons/MusicNote';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../app/context';

const RadioPlayer = lazy(() => import('./RadioPlayer'));
const RadioConsent = lazy(() => import('./RadioConsent'));

/** Ponto de entrada do rádio no cabeçalho: botão mínimo (sem rede) → aviso (1ª vez) → player sob demanda. */
export default function RadioLauncher({ active, onActivate, onDeactivate }: { active: boolean; onActivate: () => void; onDeactivate: () => void }) {
  const { radioPrefs, setRadioPrefs } = useApp();
  const [asking, setAsking] = useState(false);
  if (active) {
    return (
      <Suspense fallback={<Text>Carregando rádio…</Text>}>
        <RadioPlayer onClose={onDeactivate} />
      </Suspense>
    );
  }
  const confirm = () => { setRadioPrefs((p) => ({ ...p, consent: true })); setAsking(false); onActivate(); };
  return (
    <>
      <TooltipTrigger>
        <ActionButton isQuiet aria-label="Pokémon Radio: ativar trilhas sonoras oficiais" onPress={() => (radioPrefs.consent ? onActivate() : setAsking(true))}>
          <MusicNote />
          <Text styles={style({ display: { default: 'none', lg: 'block' } })}>Pokémon Radio</Text>
        </ActionButton>
        <Tooltip>Pokémon Radio — carrega o player do YouTube só após clicar</Tooltip>
      </TooltipTrigger>
      {asking && <Suspense fallback={null}><RadioConsent onConfirm={confirm} onCancel={() => setAsking(false)} /></Suspense>}
    </>
  );
}
