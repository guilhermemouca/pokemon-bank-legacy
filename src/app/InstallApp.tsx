import { useEffect, useRef, useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { promptInstall, usePwa } from './pwa';

function firefoxInstructions(agent: string) {
  if (/FxiOS/i.test(agent)) {
    return 'No Firefox, toque em Compartilhar na barra de endereço. Escolha Adicionar à Tela de Início e confirme em Adicionar.';
  }
  if (!/Firefox\//i.test(agent)) return null;
  if (/Android/i.test(agent)) {
    return 'Na barra de endereço do Firefox, toque em ⋮ e escolha Instalar ou Adicionar à tela inicial. No painel da tela inicial, toque em Adicionar automaticamente ou arraste o ícone para a posição desejada.';
  }
  if (/Windows/i.test(agent)) {
    return 'No Firefox para Windows, clique no ícone de aplicativos web na barra de endereço. Confirme a fixação na barra de tarefas. Se o ícone não aparecer, confira se o Firefox está atualizado.';
  }
  return 'Use o site diretamente no Firefox e salve um favorito pelo menu do navegador para facilitar o acesso.';
}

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
  const firefox = firefoxInstructions(navigator.userAgent);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (message) notice.current?.scrollIntoView({ block: 'nearest' });
  }, [message]);
  if (pwa.standalone) return null;

  async function install() {
    if (busy) return;
    if (firefox && !pwa.installable) {
      setMessage(firefox);
      return;
    }
    setBusy(true);
    const result = await promptInstall();
    setBusy(false);
    if (result === 'accepted') setMessage('Instalação solicitada. Confira a lista de aplicativos.');
    else setMessage((result === 'dismissed' ? 'Instalação cancelada. ' : '') + (firefox ?? instructions()));
  }

  return <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'start' })}>
    {message ? <div ref={notice} className={style({ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, backgroundColor: 'layer-2', borderRadius: 'lg', maxWidth: 360 })}>
      <strong>Instalação do app</strong>
      <span role="status" className={style({ font: 'body-sm' })}>{message}</span>
      <Button variant="secondary" onPress={() => setMessage('')}>Entendi</Button>
    </div> : <Button variant="secondary" isDisabled={busy} onPress={() => void install()}>
      {firefox && !pwa.installable ? 'Como instalar no Firefox' : 'Instalar o app'}
    </Button>}
  </div>;
}
