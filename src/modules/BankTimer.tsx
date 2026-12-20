import { useEffect, useState } from 'react';
import { Link } from '@react-spectrum/s2/Link';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { BANK_DEADLINE } from '../domain/special';

const deadline = Date.parse(BANK_DEADLINE);
const endDate = new Date(deadline).toLocaleDateString('pt-BR');

function readClock() {
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

function parts(seconds: number) {
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
}

export default function BankTimer() {
  const [{ seconds, previous }, setClock] = useState(() => ({ seconds: readClock(), previous: 0 }));
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const now = readClock();
      setClock(last => last.seconds === now ? last : { seconds: now, previous: last.seconds });
      if (now > 0) timer = window.setTimeout(refresh, Math.max(1, deadline - Date.now() - (now - 1) * 1000));
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const values = parts(seconds);
  const before = parts(previous === seconds + 1 ? previous : seconds);
  const units = [values[0] === 1 ? 'dia' : 'dias', 'h', 'min', 's'];
  return (
    <section aria-labelledby="ov-bank" className={style({ display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: 'layer-1', padding: 16, gap: 8, borderRadius: 'lg', textAlign: 'center' })}>
      <h2 id="ov-bank" className={style({ font: 'heading', margin: 0 })}>Encerramento do Pokémon Bank</h2>
      {seconds > 0 ? (
        <div role="timer" aria-label={values.map((v, i) => v + ' ' + units[i]).join(' ')}
          className={style({ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', width: 'full', maxWidth: 420, paddingY: 8 })}>
          {values.map((value, i) => {
            const old = String(before[i]).padStart(2, '0');
            return <div key={i} aria-hidden="true" className={style({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 })}>
              <strong className={style({ font: { default: 'heading-xl', sm: 'heading-2xl' }, display: 'flex' })}>
                {[...String(value).padStart(2, '0')].map((digit, j) =>
                  <span className="bank-digit" key={j + '-' + digit}>
                    {old[j] !== digit && <span>{old[j]}</span>}
                    <span>{digit}</span>
                  </span>
                )}
              </strong>
              <span className={style({ font: 'body-sm', color: 'neutral-subdued' })}>{units[i]}</span>
            </div>;
          })}
        </div>
      ) : <strong>Encerrado</strong>}
      <div className={style({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 })}>
        <time dateTime={BANK_DEADLINE}>{endDate}</time>
        <Link href="#/capture-planner">{seconds > 0 ? 'Ver oportunidades' : 'Ver alternativas'}</Link>
      </div>
    </section>
  );
}
