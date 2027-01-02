import { useEffect, useRef, type ReactNode } from 'react';
import { ActionButton, Text } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import { ButtonGroup } from '@react-spectrum/s2/ButtonGroup';
import { IllustratedMessage, Heading, Content } from '@react-spectrum/s2/IllustratedMessage';
import { Meter } from '@react-spectrum/s2/Meter';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import Close from '@react-spectrum/s2/icons/Close';
import Lock from '@react-spectrum/s2/icons/Lock';
import SelectMulti from '@react-spectrum/s2/icons/SelectMulti';
import Target from '@react-spectrum/s2/icons/Target';
import Redo from '@react-spectrum/s2/icons/Redo';
import Undo from '@react-spectrum/s2/icons/Undo';
import NoSearchResults from '@react-spectrum/s2/illustrations/linear/NoSearchResults';
import { ToastQueue } from '../app/toasts';
import { parseHash, useMediaQuery } from '../app/routes';
import { num, percent } from '../domain/text';
import { MobileAssistant } from './Assistant';
import { RouteTile } from './Tile';
import './registry.css';

/** Linguagem comum das coleções (docs/DESIGN.md §7): mesmo cabeçalho, histórico, filtros, seleção e estado vazio em todos os módulos. */

export interface HistorySource {
  undo: () => string | null; redo: () => string | null;
  canUndo: boolean; canRedo: boolean;
  nextUndo?: string | undefined; nextRedo?: string | undefined;
}
interface HistoryStore { undo: () => string | null; redo: () => string | null; canUndo: () => boolean; canRedo: () => boolean; nextUndo: () => string | undefined; nextRedo: () => string | undefined }
export const historyOf = (s: HistoryStore): HistorySource => ({
  undo: () => s.undo(), redo: () => s.redo(), canUndo: s.canUndo(), canRedo: s.canRedo(), nextUndo: s.nextUndo(), nextRedo: s.nextRedo(),
});
let closeReplay: (() => void) | undefined;
/** Um aviso de histórico por vez: desfazer várias vezes seguidas não empilha avisos. */
export function replay(h: Pick<HistorySource, 'undo' | 'redo'>, dir: 'undo' | 'redo') {
  const label = h[dir]();
  closeReplay?.();
  closeReplay = ToastQueue.info(dir === 'undo' ? (label ? `Desfeito: ${label}` : 'Nada a desfazer.') : label ? `Refeito: ${label}` : 'Nada a refazer.');
}
export function HistoryControls({ history: h }: { history: HistorySource }) {
  return <div className="dex-history" role="group" aria-label="Histórico de edições">
    <ActionButton isQuiet aria-label={h.nextUndo ? `Desfazer: ${h.nextUndo}` : 'Desfazer'} isDisabled={!h.canUndo} onPress={() => replay(h, 'undo')}><Undo /></ActionButton>
    <ActionButton isQuiet aria-label={h.nextRedo ? `Refazer: ${h.nextRedo}` : 'Refazer'} isDisabled={!h.canRedo} onPress={() => replay(h, 'redo')}><Redo /></ActionButton>
  </div>;
}

interface HeaderProps {
  title: string; label: string; done: number; total: number; unit?: string;
  status?: ReactNode; history: HistorySource;
  /** Situação resumida no celular, onde os faltantes já vão junto do progresso; ex.: "12 de 938 movimentos". */
  brief?: ReactNode;
  /** Ações próprias do módulo, depois do histórico. */
  children?: ReactNode;
  /** Controles ao lado do progresso (barra do celular). */
  beside?: ReactNode;
  /** Falso quando o auxiliar já aparece na própria tela. */
  tips?: boolean;
}
/** Título e contagem, progresso com total e porcentagem, desfazer/refazer. */
export function CollectionHeader({ title, label, done, total, unit, status, brief, history, children, beside, tips = true }: HeaderProps) {
  const narrow = useMediaQuery('(max-width: 767px)');
  const line = narrow ? brief : status;
  // Aviso só quando a última marcação fecha a conta; abrir uma coleção já completa não avisa nada.
  const before = useRef({ done, total });
  useEffect(() => {
    const was = before.current;
    before.current = { done, total };
    if (total > 0 && was.total === total && was.done < total && done >= total) ToastQueue.positive(`${title} completa: ${num(total)} de ${num(total)}!`);
  }, [done, total, title]);
  return <div className="collection-header">
    <div className="collection-title">
      <RouteTile id={parseHash(window.location.hash).id} size={narrow ? 'M' : 'L'} />
      <h1 className={style({ font: 'heading-lg', margin: 0 })}>{title}</h1>
      {line && <span role="status" aria-live="polite" className={style({ font: 'body-sm', color: 'neutral-subdued' })}>{line}</span>}
    </div>
    <div className="collection-meter">
      <Meter size="S" label={narrow ? `${label.replace(/^\S+ no HOME$/, 'No HOME')} · faltam ${num(total - done)}` : label} value={done} minValue={0} maxValue={Math.max(total, 1)}
        valueLabel={`${num(done)}${narrow && total > 999 ? '/' : ' de '}${num(total)}${unit && !narrow ? ` ${unit}` : ''} · ${percent(done, total)}`} styles={style({ width: 'full', minWidth: 0, flexGrow: 1 })} />
      {beside}
    </div>
    <div className="collection-actions"><HistoryControls history={history} />{children}{tips && <MobileAssistant />}</div>
  </div>;
}

export function MissingToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const icons = useMediaQuery('(min-width: 768px)');
  return <ToggleButton isSelected={value} onChange={onChange}>{icons && <Target />}<Text>Só faltantes</Text></ToggleButton>;
}
/** Só o que depende do Pokémon Bank, que encerra em 2027. */
export function BankToggle({ value, onChange, place = 'bar' }: { value: boolean; onChange: (v: boolean) => void; /** No celular a barra não comporta mais um botão: ele vai para "Filtros". */ place?: 'bar' | 'filters' }) {
  const icons = useMediaQuery('(min-width: 768px)'), phone = useMediaQuery('(max-width: 599px)');
  if (phone !== (place === 'filters')) return null;
  return <ToggleButton isSelected={value} onChange={onChange}>{icons && <Lock />}<Text>Só Bank</Text></ToggleButton>;
}
export function SelectToggle({ value, count, onChange }: { value: boolean; count: number; onChange: (v: boolean) => void }) {
  const icons = useMediaQuery('(min-width: 768px)');
  return <ToggleButton isSelected={value} onChange={onChange}>{icons && <SelectMulti />}<Text>{count ? `Selecionar (${count})` : 'Selecionar'}</Text></ToggleButton>;
}

export interface FilterTag { label: string; clear: () => void }
/** No celular, onde o botão "Só Bank" não está à vista, o recorte ativo aparece como etiqueta. */
export function useBankTag(active: boolean, clear: () => void): FilterTag[] {
  const phone = useMediaQuery('(max-width: 599px)');
  return phone && active ? [{ label: 'Só Bank', clear }] : [];
}
export const filtersLabel = (n: number, base = 'Filtros') => (n ? `${base} (${n})` : base);
/** Filtros em uso, cada um removível, e uma única ação de limpeza. */
export function ActiveFilters({ tags, canClear, onClear }: { tags: readonly FilterTag[]; canClear: boolean; onClear: () => void }) {
  if (!canClear && !tags.length) return null;
  return <div role="group" aria-label="Filtros ativos" className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 })}>
    {tags.map((t) => <ActionButton key={t.label} size="S" aria-label={`Remover filtro: ${t.label}`} onPress={t.clear}><Close /><Text>{t.label}</Text></ActionButton>)}
    {canClear && <ActionButton size="S" isQuiet onPress={onClear}>Limpar busca e filtros</ActionButton>}
  </div>;
}

export function EmptyState({ title, children, onClear, action, art }: { /** Desenho no lugar da lupa. */ art?: ReactNode; title: string; children?: ReactNode; onClear?: (() => void) | undefined; action?: ReactNode }) {
  return <div role="status" className={style({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 24 })}>
    {art}
    <IllustratedMessage size="S">
      {!art && <NoSearchResults />}
      <Heading>{title}</Heading>
      {children && <Content>{children}</Content>}
      {(onClear || action) && <ButtonGroup align="center">
        {onClear && <Button variant="secondary" onPress={onClear}>Limpar busca e filtros</Button>}
        {action}
      </ButtonGroup>}
    </IllustratedMessage>
  </div>;
}
