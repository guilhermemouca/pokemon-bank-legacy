import { Suspense, lazy, useState } from 'react';
import { ActionButton, Text } from '@react-spectrum/s2/ActionButton';
import { Tooltip, TooltipTrigger } from '@react-spectrum/s2/Tooltip';
import MusicNote from '@react-spectrum/s2/icons/MusicNote';
import OpenIn from '@react-spectrum/s2/icons/OpenIn';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useRadioPrefs } from './useRadioPrefs';
import { toastNegative } from '../app/lazy-toast';

const RadioPlayer = lazy(() => import('./RadioPlayer'));
const RadioConsent = lazy(() => import('./RadioConsent'));

/** Ponto de entrada do rádio no cabeçalho: botão mínimo (sem rede) → aviso (1ª vez) → player sob demanda. */
export default function RadioLauncher({ active, onActivate, onDeactivate }: { active: boolean; onActivate: () => void; onDeactivate: () => void }) {
  const { radioPrefs, setRadioPrefs } = useRadioPrefs();
  const [asking, setAsking] = useState(false);
  if (active) {
    return (
      <Suspense fallback={<Text>Carregando rádio…</Text>}>
        <RadioPlayer onClose={onDeactivate} />
      </Suspense>
    );
  }
  /** Link-out: abre um vídeo oficial numa nova aba (nada do YouTube é carregado neste site; sem controles internos). */
  const external = async () => {
    const [{ loadRadioCatalog }, { pickExternal }] = await Promise.all([import('./catalog'), import('./external')]);
    const pick = pickExternal(await loadRadioCatalog(), radioPrefs.disabledGames);
    if (!pick) return;
    const w = window.open(pick.url, '_blank');
    if (w) w.opener = null; else toastNegative(`O navegador bloqueou a nova aba. Abra: ${pick.url}`);
  };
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
      <TooltipTrigger>
        <ActionButton isQuiet aria-label="Ouvir em outra aba do YouTube (segundo plano), sem carregar o player aqui" onPress={() => { void external(); }}><OpenIn /></ActionButton>
        <Tooltip>Ouvir em outra aba do YouTube (segue tocando em segundo plano)</Tooltip>
      </TooltipTrigger>
      {asking && <Suspense fallback={null}><RadioConsent onConfirm={confirm} onCancel={() => setAsking(false)} /></Suspense>}
    </>
  );
}
