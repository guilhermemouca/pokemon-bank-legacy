import type { ReactNode } from 'react';

export type Tone = 'red' | 'blue' | 'green' | 'yellow' | 'violet' | 'teal';
const ICONS = {
  ball: <><circle cx="12" cy="12" r="9" /><path d="M3 12h6m6 0h6" /><circle cx="12" cy="12" r="3" /></>,
  ribbon: <><circle cx="12" cy="9" r="6" /><path d="m8.5 14-2 7 5.5-3 5.5 3-2-7" /></>,
  cloud: <path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.6A3.7 3.7 0 0 1 17 18Z" />,
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  trophy: <><path d="M8 4h8v6a4 4 0 0 1-8 0Z" /><path d="M8 6H4.500a3.500 3.500 0 0 0 3.700 4M16 6h3.500a3.500 3.500 0 0 1-3.700 4M12 14v4M8 20h8" /></>,
} as const;
export type IconName = keyof typeof ICONS;
export const Icon = ({ name }: { name: IconName }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{ICONS[name]}</svg>;

/** Moldura comum dos widgets: fundo tingido, ícone, título, um resumo curto e os atalhos. */
export function Card({ id, title, tone, icon = 'ball', aside, foot, children }: { id: string; title: string; tone: Tone; icon?: IconName; aside?: ReactNode; /** Atalhos, no pé do cartão. */ foot?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="ov-card" data-tone={tone}>
      <header>
        <span className="ov-icon"><Icon name={icon} /></span>
        <h2 id={id}>{title}</h2>
        {aside !== undefined && <span className="ov-aside">{aside}</span>}
      </header>
      {children}
      {foot && <div className="ov-foot">{foot}</div>}
    </section>
  );
}
