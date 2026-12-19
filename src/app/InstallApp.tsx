import { useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { promptInstall, usePwa } from './pwa';

function instructions() {
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'Abra no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início. Ative Abrir como App da Web, se disponível, e toque em Adicionar.';
  }
  if (/Android/.test(agent)) {
    return 'Abra o site no Chrome. No menu ⋮, escolha Instalar e criar atalho ou Adicionar à tela inicial. Toque em Instalar e confirme.';
  }
  return 'No Chrome ou Edge, use o ícone de instalação na barra de endereço ou procure Instalar no menu do navegador. Se o app já estiver instalado, abra-o pela lista de aplicativos.';
}

export function InstallApp() {
  const pwa = usePwa();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (pwa.standalone) return null;

  async function install() {
    if (busy) return;
    setBusy(true);
    const result = await promptInstall();
    setBusy(false);
    if (result === 'accepted') setMessage('Instalação solicitada. Confira a lista de aplicativos.');
    else setMessage((result === 'dismissed' ? 'Instalação cancelada. ' : '') + instructions());
  }

  return <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'start' })}>
    <Button variant="secondary" isDisabled={busy} onPress={() => void install()}>Instalar o app</Button>
    {message && <span role="status" className={style({ font: 'body-sm', maxWidth: 360 })}>{message}</span>}
  </div>;
}
