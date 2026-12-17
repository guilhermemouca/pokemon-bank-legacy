import { Button } from '@react-spectrum/s2/Button';
import { Switch } from '@react-spectrum/s2/Switch';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useRadioPrefs } from './useRadioPrefs';
import { PrivacyNotice } from './PrivacyNotice';

/** Pokémon Radio: interruptor geral (desligado = sem controles, sem chunks, sem requisições) e aviso de privacidade. */
export default function RadioSettings() {
  const { radioPrefs: p, setRadioPrefs } = useRadioPrefs();
  return (
    <section aria-labelledby="st-radio" className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
      <h2 id="st-radio" className={style({ font: 'heading', margin: 0 })}>Pokémon Radio</h2>
      <Switch isSelected={p.enabled} onChange={(v) => setRadioPrefs((x) => ({ ...x, enabled: v }))}>Exibir o Pokémon Radio no cabeçalho</Switch>
      <p className={style({ font: 'body-sm', color: 'neutral-subdued' })}>
        Opcional. Desligado, nenhum controle é exibido e nada é carregado. Ligado, o rádio continua descarregado e pausado até você clicar nele; a reprodução nunca é retomada ao recarregar a página. Volume, aleatório e filtros ficam salvos.
      </p>
      <PrivacyNotice />
      {p.consent && <div><Button variant="secondary" size="S" onPress={() => setRadioPrefs((x) => ({ ...x, consent: false }))}>Mostrar o aviso de privacidade ao ativar novamente</Button></div>}
    </section>
  );
}
