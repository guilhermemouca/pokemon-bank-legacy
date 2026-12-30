import { Suspense, lazy, useState, type CSSProperties, type ReactNode } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { DialogTrigger } from '@react-spectrum/s2/Dialog';
import { Popover } from '@react-spectrum/s2/Popover';
import { Text } from '@react-spectrum/s2/Text';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../app/context';
import { parseHash, useMediaQuery, type RouteId } from '../app/routes';
import { guideOf, type Guide } from '../domain/assistant';
import { RouteTile } from './Tile';
import './assistant.css';

const AssistantTips = lazy(() => import('./AssistantTips'));

/** Retrato recortado do sprite: rosto (1×) nos botões, busto (2×) nos cartões. Sem conexão, a inicial ocupa o lugar. */
export function Portrait({ guide, size, zoom = 1 }: { guide: Guide; size: number; zoom?: 1 | 2 }) {
  const [failed, setFailed] = useState('');
  const [x, y] = guide.face;
  const half = size / zoom / 2;
  const place: CSSProperties = { width: 80 * zoom, height: 80 * zoom, left: (half - x) * zoom, top: zoom === 1 ? half - y : -3 * zoom };
  return <span className="guide-portrait" data-guide={guide.id} style={{ width: size, height: size }} aria-hidden="true">
    {failed === guide.art ? guide.name.replace('Professor ', '')[0]
      : <img src={guide.art} alt="" decoding="async" referrerPolicy="no-referrer" style={place} onError={() => setFailed(guide.art)} />}
  </span>;
}

/** Fala de um auxiliar dentro da página. */
export function GuideCard({ guide, title, children, actions, extra }: { guide: Guide; title?: string; children: ReactNode; actions?: ReactNode; /** Conteúdo na largura toda do cartão, abaixo da fala. */ extra?: ReactNode }) {
  const phone = useMediaQuery('(max-width: 599px)');
  return <section aria-label={`Recado de ${guide.name}`} className="guide-card page-card">
    <Portrait guide={guide} size={phone ? 64 : 96} zoom={2} />
    <div className="guide-speech">
      <span className="guide-name">{guide.name}</span>
      {title && <h2 className={style({ font: 'heading-sm', margin: 0 })}>{title}</h2>}
      <div className={style({ font: { default: 'body-sm', sm: 'body' } })}>{children}</div>
      {actions && <div className="guide-actions">{actions}</div>}
    </div>
    {extra && <div className="guide-extra">{extra}</div>}
  </section>;
}

/** Botão que abre as dicas da tela atual. No computador fica no cabeçalho do site; no celular, ao lado do título. */
export function AssistantButton({ route, labelled = false }: { route: RouteId; labelled?: boolean }) {
  const { prefs } = useApp();
  const [open, setOpen] = useState(false);
  if (prefs.assistant === false) return null;
  const guide = guideOf(route);
  return <DialogTrigger isOpen={open} onOpenChange={setOpen}>
    <ActionButton isQuiet={!labelled} styles={style({ marginEnd: { default: 0, isIcon: -8 } })({ isIcon: !labelled })} aria-label={`Dicas desta tela, com ${guide.name}`}>
      {labelled ? <Text><span className="guide-trigger"><Portrait guide={guide} size={24} />Dicas</span></Text> : <span className="guide-trigger"><Portrait guide={guide} size={36} /></span>}
    </ActionButton>
    <Popover placement="bottom end" size="M" aria-label={`Dicas de ${guide.name}`}>
      <Suspense fallback={<div className="guide-tips" />}><AssistantTips guide={guide} route={route} close={() => setOpen(false)} /></Suspense>
    </Popover>
  </DialogTrigger>;
}

/** Título da tela e, no celular, o acesso às dicas. */
export function PageTitle({ children, actions, tips = true }: { children: ReactNode; actions?: ReactNode; tips?: boolean }) {
  const narrow = useMediaQuery('(max-width: 767px)');
  return <div className="page-title">
    <RouteTile id={parseHash(window.location.hash).id} size={narrow ? 'M' : 'L'} />
    <h1 className={style({ font: 'heading-lg', margin: 0 })}>{children}</h1>
    {actions && <div className="page-title-actions">{actions}</div>}
    {tips && <MobileAssistant />}
  </div>;
}
export function MobileAssistant() {
  const narrow = useMediaQuery('(max-width: 767px)');
  return narrow ? <AssistantButton route={parseHash(window.location.hash).id} /> : null;
}
