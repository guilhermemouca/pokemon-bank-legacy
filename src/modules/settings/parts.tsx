import { useId, type ReactNode } from 'react';
import { Switch } from '@react-spectrum/s2/Switch';
import type Icon from '@react-spectrum/s2/icons/Settings';

export type SettingIcon = typeof Icon;

/** Um assunto por cartão. O título pode faltar quando o da seção já basta. */
export function SettingCard({ title, text, children }: { title?: string; text?: ReactNode; children: ReactNode }) {
  const id = useId();
  return <section className="page-card set-card" aria-labelledby={title ? id : undefined}>
    {title && <header><h3 id={id}>{title}</h3>{text && <p>{text}</p>}</header>}
    {children}
  </section>;
}

/** Linha de ajuste: ícone, nome, explicação curta e o controle no fim (abaixo do texto quando não cabe). */
export function SettingRow({ icon: RowIcon, title, text, children, below, inline = false }: { icon: SettingIcon; title: ReactNode; text?: ReactNode; children?: ReactNode; /** Conteúdo na largura toda, abaixo da linha. */ below?: ReactNode; /** Controle curto: fica ao lado do texto também no celular. */ inline?: boolean }) {
  return <div className="set-row" data-inline={inline || undefined}>
    <span className="set-row-icon" aria-hidden="true"><RowIcon /></span>
    <div className="set-row-text"><strong>{title}</strong>{text && <p>{text}</p>}</div>
    {children && <div className="set-row-control">{children}</div>}
    {below && <div className="set-row-below">{below}</div>}
  </div>;
}

/** Ligar e desligar. Tocar no texto também vale; para teclado e leitor de tela o controle é o Switch. */
export function SwitchRow({ icon, title, text, isSelected, onChange }: { icon: SettingIcon; title: string; text?: string; isSelected: boolean; onChange: (on: boolean) => void }) {
  return <div className="set-switch" onClick={(e) => { if (!(e.target as Element).closest('label')) onChange(!isSelected); }}>
    <SettingRow icon={icon} title={title} text={text} inline><Switch aria-label={title} isSelected={isSelected} onChange={onChange} /></SettingRow>
  </div>;
}
