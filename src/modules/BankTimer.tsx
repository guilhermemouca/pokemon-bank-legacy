import { useEffect, useState } from 'react';
import { LinkButton } from '@react-spectrum/s2/LinkButton';
import { BANK_DEADLINE } from '../domain/special';
import { Icon } from './overview/Card';

const deadline = Date.parse(BANK_DEADLINE);
const endDate = new Date(deadline).toLocaleDateString('pt-BR');

function readClock() {
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

function parts(seconds: number) {
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
}

export default function BankTimer() {
  const [seconds, setClock] = useState(readClock);
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = readClock();
      setClock(now);
      if (now > 0) timer = window.setTimeout(refresh, Math.max(1, deadline - Date.now() - (now - 1) * 1000));
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const [days, hours, minutes, secs] = parts(seconds) as [number, number, number, number];
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    <section aria-labelledby="ov-bank" className="ov-bank">
      <header><span className="ov-icon"><Icon name="clock" /></span><h2 id="ov-bank">Pokémon Bank</h2></header>
      <div className="ov-ball" role="timer" aria-label={seconds > 0 ? `${days} dias, ${hours} horas e ${minutes} minutos até o encerramento` : 'Encerrado'}>
        <span className="ov-ball-button" aria-hidden="true"><strong>{seconds > 0 ? days : '×'}</strong><small>{seconds > 0 ? (days === 1 ? 'dia' : 'dias') : 'fechado'}</small></span>
      </div>
      {seconds > 0 && <b className="ov-ball-clock" aria-hidden="true">{[hours, minutes, secs].map((n, i) => <span key={i}>{two(n)}</span>)}</b>}
      <div className="ov-foot"><LinkButton size="S" variant="secondary" staticColor="white" href="#/capture-planner">{seconds > 0 ? `Até ${endDate}` : 'Ver alternativas'}</LinkButton></div>
    </section>
  );
}
