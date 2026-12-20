import { useId } from 'react';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import './bank-flow.css';

// A posição usa uma janela de 100 dias. As ondas só dão movimento ao trecho restante.
export default function BankFlow({ seconds }: { seconds: number }) {
  const id = useId();
  const x = 100 * Math.max(0, 1 - seconds / 8640000) + '%';
  return (
    <svg aria-hidden="true" className={style({ width: 'full', height: 48, maxWidth: 580, overflow: 'visible' })}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x2="100" spreadMethod="reflect">
          <stop offset="0" stopColor="var(--flow-start)" />
          <stop offset="1" stopColor="var(--flow-end)" />
        </linearGradient>
        <clipPath id={id + '-future'}>
          <rect x={x} width="100%" height="48" />
        </clipPath>
      </defs>
      <svg width="100%" height="48" viewBox="0 0 400 48" preserveAspectRatio="none">
        <path d="M0 24H400" stroke="var(--flow-muted)" strokeWidth="2" strokeDasharray="2 6" />
      </svg>
      <g clipPath={'url(#' + id + '-future)'}>
        <svg width="100%" height="48" viewBox="0 0 400 48" preserveAspectRatio="none">
          <g fill={'url(#' + id + ')'}>
            <path className="bank-wave" opacity=".32" d="M0 24c38 -24 62 24 100 0s62 24 100 0c38 -24 62 24 100 0s62 24 100 0c38 -24 62 24 100 0s62 24 100 0V30Q550 45 500 30t-100 0t-100 0t-100 0t-100 0t-100 0Z" />
            <path className="bank-wave" opacity=".52" d="M0 20q50 30 100 0t100 0t100 0t100 0t100 0t100 0V26q-50 -22 -100 0t-100 0t-100 0t-100 0t-100 0t-100 0Z" />
            <path className="bank-wave" fill="none" stroke={'url(#' + id + ')'} strokeWidth="2" d="M0 24q50 -20 100 0t100 0t100 0t100 0t100 0t100 0" />
          </g>
        </svg>
        <line x1={x} x2="100%" y1="24" y2="24" stroke="var(--flow-start)" opacity=".55" />
      </g>
      <circle cx={x} cy="24" r="11" fill="var(--flow-start)" opacity=".16" />
      <circle cx={x} cy="24" r="5" fill="var(--flow-start)" />
    </svg>
  );
}
