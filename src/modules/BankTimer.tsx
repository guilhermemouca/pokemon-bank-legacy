import { useEffect, useState } from 'react';
import { Link } from '@react-spectrum/s2/Link';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { BANK_DEADLINE } from '../domain/special';

const track = style({ color: 'gray-300' });
const dials = [
  { unit: 'dias', scale: 100, color: style({ color: 'blue-800' }) },
  { unit: 'h', scale: 24, color: style({ color: 'cyan-800' }) },
  { unit: 'min', scale: 60, color: style({ color: 'green-800' }) },
];

export default function BankTimer() {
  const deadline = Date.parse(BANK_DEADLINE);
  const [minutes, setMinutes] = useState(() => Math.ceil((deadline - Date.now()) / 60000));
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const remaining = deadline - Date.now();
      setMinutes(Math.ceil(remaining / 60000));
      if (remaining > 0) timer = window.setTimeout(refresh, remaining % 60000 + 1);
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [deadline]);
  const values = [Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60];
  const dayScale = Math.max(100, Math.ceil(minutes / 144000) * 100);
  return (
    <section aria-labelledby="ov-bank" className={style({ display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: 'layer-1', padding: 16, gap: 8, borderRadius: 'lg', textAlign: 'center' })}>
      <h2 id="ov-bank" className={style({ font: 'heading', margin: 0 })}>Encerramento do Pokémon Bank</h2>
      {minutes > 0 ? (
        <div role="timer" className={style({ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: { default: 8, sm: 16 }, width: 'full', maxWidth: 428, paddingY: 12 })}>
          {dials.map(({ unit, scale, color }, i) => {
            const value = values[i]!;
            const max = i === 0 ? dayScale : scale;
            const fraction = (i === 0 ? minutes / 1440 : value) / max;
            return (
              <div key={unit} title={'Escala: ' + max + ' ' + unit} className={style({ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative', aspectRatio: 'square' })}>
                <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" strokeWidth="7"
                  className={style({ position: 'absolute', inset: 0, width: 'full', height: 'full' })}>
                  <circle stroke="currentColor" className={track} cx="50" cy="50" r="45" />
                  <circle stroke="currentColor" className={color} cx="50" cy="50" r="45" pathLength="100" transform="rotate(-90 50 50)"
                    strokeDasharray={String(fraction * 100) + ' 100'} strokeLinecap={value ? 'round' : 'butt'} />
                </svg>
                <strong className={style({ font: { default: 'heading', sm: 'heading-xl' } })}>{String(value).padStart(2, '0')}</strong>
                <span className={style({ font: 'body-sm' })}>{i === 0 && value === 1 ? 'dia' : unit}</span>
              </div>
            );
          })}
        </div>
      ) : <strong>Encerrado</strong>}
      <div className={style({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 })}>
        <time dateTime={BANK_DEADLINE}>{new Date(deadline).toLocaleDateString('pt-BR')}</time>
        <Link href="#/capture-planner">{minutes > 0 ? 'Ver oportunidades' : 'Ver alternativas'}</Link>
      </div>
    </section>
  );
}
