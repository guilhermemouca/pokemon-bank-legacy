import { useContext, useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import { ButtonGroup } from '@react-spectrum/s2/ButtonGroup';
import { Content, Dialog, DialogContainer, Heading } from '@react-spectrum/s2/Dialog';
import { Text } from '@react-spectrum/s2/Text';
import ChevronDown from '@react-spectrum/s2/icons/ChevronDown';
import ChevronUp from '@react-spectrum/s2/icons/ChevronUp';
import Apps from '@react-spectrum/s2/icons/Apps';
import Filter from '@react-spectrum/s2/icons/Filter';
import InfoCircle from '@react-spectrum/s2/icons/InfoCircle';
import ListMultiSelect from '@react-spectrum/s2/icons/ListMultiSelect';
import Settings from '@react-spectrum/s2/icons/Settings';
import Shapes from '@react-spectrum/s2/icons/Shapes';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { MobileToolbar } from '../app/context';
import { useMediaQuery } from '../app/routes';
import './toolbox.css';

/** Um símbolo por ferramenta, o mesmo em todas as coleções. */
const TOOL_ICON: Record<string, typeof Filter> = { filters: Filter, games: Apps, types: Shapes, categories: Shapes, bulk: ListMultiSelect, coverage: InfoCircle, config: Settings };

export interface Tool { id: string; label: string; content: (close: () => void) => ReactNode }

/**
 * Ferramentas de uma coleção. No computador: uma única linha, e a ferramenta aberta aparece logo abaixo (uma por vez).
 * No celular: a busca fica no topo e o resto desce para a barra inferior, ao alcance do polegar; cada ferramenta abre em uma janela.
 */
export function Toolbox({ label, search, toggles, tools, result }: { label: string; search: ReactNode; toggles: ReactNode; tools: readonly Tool[]; /** Texto do botão que fecha a janela no celular, ex.: "Ver 12 resultados". */ result: string }) {
  const phone = useMediaQuery('(max-width: 599px)');
  const bar = useContext(MobileToolbar);
  const [open, setOpen] = useState<string | null>(null);
  const id = useId();
  const close = () => setOpen(null);
  const current = tools.find((t) => t.id === open);

  if (!phone) {
    return <div className="toolbox">
      <div role="search" aria-label={label} className="toolbox-row">
        {search}{toggles}
        {tools.map((t) => { const Icon = TOOL_ICON[t.id]; return <ActionButton key={t.id} aria-expanded={t.id === open} aria-controls={t.id === open ? id : undefined} onPress={() => setOpen(t.id === open ? null : t.id)}>
          {Icon && <Icon />}<Text>{t.label}</Text>{t.id === open ? <ChevronUp /> : <ChevronDown />}
        </ActionButton>; })}
      </div>
      {current && <section id={id} aria-label={current.label} className="toolbox-panel page-card">{current.content(close)}</section>}
    </div>;
  }
  const [first, ...rest] = tools;
  const shown = open === 'more' ? rest : current ? [current] : [];
  return <div className="toolbox">
    <div role="search" aria-label={label} className="toolbox-row">{search}</div>
    {bar && createPortal(
      <div role="group" aria-label="Controles da coleção" className={'toolbox-bar ' + style({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 4, paddingY: 4 })}>
        {toggles}
        {first && <ActionButton aria-haspopup="dialog" onPress={() => setOpen(first.id)}>{first.label}</ActionButton>}
        {rest.length > 0 && <ActionButton aria-haspopup="dialog" onPress={() => setOpen(rest.length > 1 ? 'more' : rest[0]!.id)}>{rest.length > 1 ? 'Mais' : rest[0]!.label}</ActionButton>}
      </div>, bar)}
    <DialogContainer onDismiss={close}>
      {shown.length > 0 && <Dialog size="L">
        <Heading>{open === 'more' ? 'Mais ferramentas' : shown[0]!.label}</Heading>
        <Content>
          <div className="toolbox-dialog">
            {shown.map((t) => <section key={t.id} aria-label={t.label}>
              {open === 'more' && <h3>{t.label}</h3>}
              {t.content(close)}
            </section>)}
          </div>
        </Content>
        <ButtonGroup><Button variant="accent" onPress={close}>{result}</Button></ButtonGroup>
      </Dialog>}
    </DialogContainer>
  </div>;
}

/** Índice das seções de uma página longa, ao lado do texto. Só existe onde há largura sobrando. */
export function SectionIndex({ items, onSelect }: { items: readonly { id: string; label: string }[]; onSelect: (id: string) => void }) {
  return <nav aria-label="Seções desta página" className="section-index">
    <ul>{items.map((i) => <li key={i.id}><button type="button" onClick={() => onSelect(i.id)}>{i.label}</button></li>)}</ul>
  </nav>;
}
