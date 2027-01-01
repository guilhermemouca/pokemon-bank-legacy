import { EditionIcon, editionItem } from '../../ui/Edition';

import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { DialogContainer } from '@react-spectrum/s2/Dialog';
import { createPortal } from 'react-dom';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { Meter } from '@react-spectrum/s2/Meter';
import { Badge } from '@react-spectrum/s2/Badge';
import { Menu, MenuItem, MenuTrigger } from '@react-spectrum/s2/Menu';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import { useApp, type Prefs } from '../../app/context';
import { useMediaQuery } from '../../app/routes';
import { useProgressVersion } from '../../app/hooks';
import { BOX_COLUMNS, BOX_ROWS, REGIONS } from '../../catalog/boxspec';
import { boxProgress, primaryLocation, type Box, type BoxEntry, type BoxLayout, type Category } from '../../domain/boxes';
import { isObtainedState } from '../../data/origins-view';
import type { Sprites } from '../../data/catalog';
import { EntryCell } from './EntryCell';
import { useSwipe, useWakeLock } from './mobile';
import { ToastQueue } from '../../app/toasts';
import AlertTriangle from '@react-spectrum/s2/icons/AlertTriangle';
import { ProgressIcon } from './ProgressIcon';
import { useSelection } from './knowledge';
import { undoable } from './mobile';
import { boxKeys, rangeKeys, selectionOrder } from '../../domain/selection';
import { BOX_KEYS, nearestOccupied, nextMatchingBox, occupiedInDirection } from '../../domain/box-navigation';

const BoxMap = lazy(() => import('./BoxMap'));
const REGION_ITEMS = [...REGIONS.map((r) => ({ id: r.id as string, name: r.name })), { id: 'unknown', name: 'Unknown Origin' }];
const CATEGORY_ITEMS: { id: Category; name: string }[] = [
  { id: 'dex', name: 'Pokédex regional' }, { id: 'females', name: 'Diferenças de sexo' }, { id: 'collection', name: 'Coleções' },
  { id: 'alternates', name: 'Formas alternativas' }, { id: 'regional', name: 'Formas regionais' }, { id: 'unknown-origin', name: 'Unknown Origin' },
];

export interface BoxesViewProps {
  layout: BoxLayout;
  sprites: Sprites;
  spriteIds: ReadonlySet<number>;
  /** Entradas que NÃO devem ficar esmaecidas (filtros e destaque de faltantes só esmaecem; nunca movem posições). */
  highlight: (e: BoxEntry) => boolean;
  filtered: boolean;
  nextBoxLabel: string;
  mobileControls: HTMLElement | null;
  mobileActions: HTMLElement | null;
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  focusRequest: { key: string } | null;
  onFocusHandled: (request: { key: string }) => void;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(1000);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Altura útil da área rolável (pai do conteúdo), para ajustar o tamanho das células. */
function useParentHeight(ref: React.RefObject<HTMLElement | null>) {
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setH(Math.round(e.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return h;
}

const MIN_BOX_WIDTH = 440;
/** Altura fixa estimada (navegação, cabeçalho da caixa, legenda, espaçamentos) e de uma linha sem o sprite. */
const CHROME_HEIGHT = 190;
const ROW_EXTRA = 58;
const NAV = style({ display: 'flex', flexWrap: { default: 'nowrap', sm: 'wrap' }, gap: 8, alignItems: 'center' });
const NAV_STICKY = style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'base', paddingY: 4 });
const boxHeader = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4, paddingX: 8, paddingY: 4, borderRadius: 'default', borderWidth: 2, borderStyle: 'solid', backgroundColor: 'layer-2', borderColor: { default: 'transparent', isCurrent: 'accent-900' } });
const boxNumber = style({ font: 'detail-sm', backgroundColor: 'accent', color: 'white', borderRadius: 'full', minWidth: 20, height: 20, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 });
const LEGEND_ITEM = style({ display: 'inline-flex', alignItems: 'center', gap: 4, paddingX: 8, paddingY: 2, borderRadius: 'default', backgroundColor: 'layer-2' });
const RESERVED = style({ minHeight: 72, borderRadius: 'default', borderWidth: 1, borderStyle: 'dotted', borderColor: 'gray-300', boxSizing: 'border-box' });
const RESERVED_COMPACT = style({ minHeight: 72, borderRadius: 'default', borderWidth: 1, borderStyle: 'dotted', borderColor: 'gray-300', boxSizing: 'border-box' });

export function BoxesView({ layout, sprites, spriteIds, highlight, filtered, nextBoxLabel, mobileControls, mobileActions, selectedKey, onSelect, focusRequest, onFocusHandled }: BoxesViewProps) {
  const { prefs, setPref, store } = useApp();
  const sel = useSelection();
  const [map, setMap] = useState(false);
  const [tapMarks, setTapMarks] = useState(false);
  const [awake, setAwake] = useState(false);
  useWakeLock(awake);
  const narrow = useMediaQuery('(max-width: 599px)');
  const order = useMemo(() => selectionOrder(layout), [layout]);
  const version = useProgressVersion();
  const [wrap, width] = useWidth<HTMLDivElement>();
  const areaHeight = useParentHeight(wrap);
  const total = layout.boxes.length;
  const current = Math.min(Math.max(prefs.box, 0), total - 1);
  const fit = Math.max(1, Math.floor((width + 12) / (MIN_BOX_WIDTH + 12)));
  const auto = prefs.boxCount === 0;
  const wanted = Math.min(auto ? fit : prefs.boxCount, fit);
  const count = Math.min(wanted, total - current);
  const compact = (width - (wanted - 1) * 12) / wanted < 520;
  // Tamanho do sprite: cabe as 5 linhas da caixa na altura visível; nunca passa de 72 (nem abaixo de 32).
  const rawSprite = areaHeight > 0 ? Math.floor((areaHeight - CHROME_HEIGHT) / BOX_ROWS - ROW_EXTRA - (compact ? 12 : 0) + 6) : 72;
  const spriteSize = narrow ? 40 : ([72, 56, 48, 40, 32] as const).find((n) => n <= rawSprite && (!compact || n <= 48)) ?? 32;
  const [active, setActive] = useState<Record<number, number>>({});
  const [pendingFocus, setPendingFocus] = useState<{ box: number; slot: number | null } | null>(null);
  const gridsRef = useRef<HTMLDivElement>(null);

  const done = useCallback((key: string) => isObtainedState(store.stateOf(key)), [store]);
  const progress = useMemo(() => layout.boxes.map((b) => boxProgress(b, done)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, done, version]);

  const go = useCallback((i: number) => { setPref('box', Math.min(Math.max(i, 0), total - 1)); const area = wrap.current?.parentElement; if (area) area.scrollTop = 0; }, [setPref, total, wrap]);
  const first = (p: (b: Box) => boolean) => layout.boxes.find(p)?.index;
  const box = layout.boxes[current]!;
  const selectedBox = selectedKey ? primaryLocation(layout, selectedKey)?.boxIndex : undefined;
  // Ao navegar entre entradas pelo painel, mostra a caixa da entrada (só quando a seleção muda; não briga com a navegação manual).
  const view = useRef({ current, count: 1 });
  view.current = { current, count };
  useEffect(() => {
    if (selectedBox === undefined) return;
    const { current: c, count: n } = view.current;
    if (selectedBox < c || selectedBox >= c + n) go(selectedBox);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);
  const boxesWithMatches = useMemo(() => layout.boxes.map((b) => {
    if (filtered) return b.slots.some((entry) => entry && highlight(entry));
    const { done, total } = progress[b.index]!;
    return done < total;
  }), [layout, filtered, highlight, progress]);
  const nextMatch = nextMatchingBox(boxesWithMatches, current, count);

  const focusSlot = useCallback((boxIndex: number, slot: number | null) => {
    if (slot !== null) setActive((a) => ({ ...a, [boxIndex]: slot }));
    setPendingFocus({ box: boxIndex, slot });
  }, []);
  useLayoutEffect(() => {
    if (!pendingFocus) return;
    const { box: index, slot } = pendingFocus;
    const selector = slot === null ? '[role=grid]' : `[data-slot="${slot}"]`;
    const target = gridsRef.current?.querySelector<HTMLElement>(`[data-box="${index}"] ${selector}`);
    if (!target) return;
    const frame = requestAnimationFrame(() => { target.focus(); setPendingFocus(null); });
    return () => cancelAnimationFrame(frame);
  }, [pendingFocus, current, count]);

  // Pedido de foco vindo da pesquisa ou do painel de detalhes.
  useEffect(() => {
    if (!focusRequest) return;
    const loc = primaryLocation(layout, focusRequest.key);
    onFocusHandled(focusRequest);
    if (!loc) return;
    if (loc.boxIndex !== current) go(loc.boxIndex);
    focusSlot(loc.boxIndex, loc.slot);
  }, [focusRequest, layout, current, go, focusSlot, onFocusHandled]);

  const onKey = (b: Box) => (ev: KeyboardEvent<HTMLDivElement>) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-slot]');
    const slot = el ? Number(el.dataset.slot) : null;
    if (slot === null && ev.target !== ev.currentTarget) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') { ev.preventDefault(); ev.stopPropagation(); sel.replace(layout.boxes.slice(current, current + count).flatMap((x) => boxKeys(layout, x.index))); return; }
    if (ev.key === 'Escape' && sel.keys.size > 0) { ev.preventDefault(); ev.stopPropagation(); sel.clear(); return; }
    if (ev.key === 'PageDown' || ev.key === 'PageUp') {
      const destination = layout.boxes[b.index + (ev.key === 'PageDown' ? 1 : -1)];
      if (destination) { ev.preventDefault(); go(destination.index); focusSlot(destination.index, nearestOccupied(destination.slots, slot ?? 0)); }
      return;
    }
    const key = BOX_KEYS.find((k) => k === ev.key);
    if (!key || slot === null) return;
    ev.preventDefault();
    const next = occupiedInDirection(b.slots, slot, key, ev.ctrlKey || ev.metaKey);
    if (next === null || next === slot) return;
    focusSlot(b.index, next);
    const from = b.slots[slot], to = b.slots[next];
    if (ev.shiftKey && key.startsWith('Arrow') && from && to) sel.extend(from.key, to.key);
  };

  const goNext = () => {
          if (nextMatch === null) return;
          const next = layout.boxes[nextMatch]!;
          const slot = next.slots.findIndex((entry) => entry && (filtered ? highlight(entry) : !done(entry.key)));
          go(nextMatch);
          focusSlot(nextMatch, slot >= 0 ? slot : nearestOccupied(next.slots, 0));
        };

  const swipe = useSwipe((step) => go(current + step));
  // Aviso quando a caixa visível acaba de ser completada.
  const before = useRef<{ layout: BoxLayout; progress: typeof progress } | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = { layout, progress };
    if (!last || last.layout !== layout) return;
    const finished = layout.boxes.slice(current, current + count).find((b) => {
      const now = progress[b.index]!, was = last.progress[b.index]!;
      return now.total > 0 && now.done === now.total && was.done === was.total - 1;
    });
    if (!finished) return;
    const next = layout.boxes[finished.index + 1];
    ToastQueue.positive(`Caixa ${finished.name} completa!`, next ? { actionLabel: 'Próxima caixa', shouldCloseOnAction: true, onAction: () => go(next.index) } : undefined);
  }, [progress, layout, current, count, go]);

  const items = useMemo(() => layout.boxes.map((b, i) => ({ id: String(i), region: b.region, name: `${progress[i]!.total > 0 && progress[i]!.done === progress[i]!.total ? '✓ ' : ''}${b.name}${narrow ? ` · ${progress[i]!.done}/${progress[i]!.total}` : ` — ${progress[i]!.done} de ${progress[i]!.total}`}` })), [layout, progress, narrow]);
  const visibleBoxes = () => layout.boxes.slice(current, current + count);
  const missingEntries = () => visibleBoxes().flatMap((b) => b.slots.flatMap((e) => (e && !done(e.key) ? [e] : [])));
  const markBox = () => {
    const keys = [...new Set(missingEntries().map((e) => e.key))];
    if (!keys.length) { ToastQueue.info('Nada a marcar nesta caixa.'); return; }
    const failed = store.applyBulk({ kind: 'state', state: 'obtained' }, keys, `Caixa ${box.name}: obtidos (${keys.length})`);
    if (failed.length) ToastQueue.negative(`Não foi possível salvar ${failed.length} de ${keys.length}.`);
    else undoable(store, `${keys.length} marcados como obtidos em ${box.name}.`);
  };
  const copyMissing = () => {
    const lines = missingEntries().map((e) => `#${String(e.speciesId).padStart(4, '0')} ${e.label}`);
    if (!lines.length) { ToastQueue.info('Nada faltando nesta caixa.'); return; }
    navigator.clipboard.writeText([box.name, ...lines].join('\n')).then(() => ToastQueue.positive(`${lines.length} faltantes copiados.`), () => ToastQueue.info('Não foi possível copiar.'));
  };
  const selectionMenu = (
    <MenuTrigger>
      <ActionButton size={narrow ? 'M' : 'S'} styles={style({ flexShrink: 0 })}>Mais</ActionButton>
      <Menu aria-label="Mais ações das caixas" onAction={(id) => {
        if (id === 'next') goNext();
        else if (id === 'map') setMap(true);
        else if (id === 'tap') setTapMarks((v) => !v);
        else if (id === 'mark') markBox();
        else if (id === 'copy') copyMissing();
        else if (id === 'awake') setAwake((v) => !v);
        else if (id === 'box') sel.replace(layout.boxes.slice(current, current + count).flatMap((x) => boxKeys(layout, x.index)));
        else if (id === 'range') {
          const anchor = [...sel.keys].map((k) => order.indexOf(k)).filter((i) => i >= 0).sort((x, y) => x - y)[0];
          const lastKey = boxKeys(layout, current + count - 1).at(-1);
          if (anchor !== undefined && lastKey) sel.add(rangeKeys(order, order[anchor]!, lastKey));
        } else sel.clear();
      }}>
        {narrow ? <MenuItem id="map">Mapa das caixas</MenuItem> : null}
        {narrow ? <MenuItem id="next" isDisabled={nextMatch === null}>{nextBoxLabel}</MenuItem> : null}
        {narrow ? <MenuItem id="tap">{tapMarks ? 'Toque volta a abrir a ficha' : 'Toque para marcar'}</MenuItem> : null}
        {narrow ? <MenuItem id="mark">Marcar caixa como obtida</MenuItem> : null}
        {narrow ? <MenuItem id="copy">Copiar faltantes da caixa</MenuItem> : null}
        {narrow && 'wakeLock' in navigator ? <MenuItem id="awake">{awake ? 'Deixar a tela apagar' : 'Manter a tela ligada'}</MenuItem> : null}
        <MenuItem id="box">{count > 1 ? `Selecionar ${count} caixas` : 'Selecionar caixa'}</MenuItem>
        {sel.keys.size > 0 ? <MenuItem id="range">Selecionar intervalo até aqui</MenuItem> : null}
        {sel.keys.size > 0 ? <MenuItem id="clear">{`Limpar seleção (${sel.keys.size})`}</MenuItem> : null}
      </Menu>
    </MenuTrigger>
  );

  const navigation = (
      <div role="group" aria-label="Navegação entre caixas" className={width >= 700 ? NAV_STICKY + ' page-sticky' : NAV}>
        <div className={style({ display: 'flex', gap: 4, alignItems: 'center', minWidth: 0, maxWidth: 'full', flexGrow: { default: 1, sm: 0 } })}>
          <ActionButton size="S" aria-label="Caixa anterior" isDisabled={current <= 0} onPress={() => go(current - 1)}><ChevronLeft /></ActionButton>
          <Picker aria-label="Ir para a caixa" size="S" selectedKey={String(current)} onSelectionChange={(k) => go(Number(k))} items={items} styles={style({ width: { default: 'auto', sm: 190 }, flexGrow: { default: 1, sm: 0 }, minWidth: 0, flexShrink: 1 })}>
            {editionItem}
          </Picker>
          <ActionButton size="S" aria-label="Próxima caixa" isDisabled={current >= total - 1} onPress={() => go(current + 1)}><ChevronRight /></ActionButton>
        </div>
        {narrow && <ActionButton size="S" aria-label={nextBoxLabel} isDisabled={nextMatch === null} onPress={goNext} styles={style({ flexShrink: 0 })}>Faltante ›</ActionButton>}
        {!narrow && <ActionButton size="S" onPress={() => setMap(true)}>Mapa das caixas</ActionButton>}
        {!narrow && <ActionButton size="S" isDisabled={nextMatch === null} onPress={goNext}>{nextBoxLabel}</ActionButton>}
        {!narrow && <Picker aria-label="Região" size="S" selectedKey={box.region} onSelectionChange={(k) => go(first((b) => b.region === k && b.category === box.category) ?? first((b) => b.region === k) ?? current)} items={REGION_ITEMS} styles={style({ width: 140 })}>
          {r => editionItem({ ...r, region: r.id })}
        </Picker>}
        {!narrow && <Picker aria-label="Categoria" size="S" selectedKey={box.category} onSelectionChange={(k) => go(first((b) => b.category === k && b.region === box.region) ?? first((b) => b.category === k) ?? current)} items={CATEGORY_ITEMS} styles={style({ width: 156 })}>
          {(c) => <PickerItem id={c.id}>{c.name}</PickerItem>}
        </Picker>}
        {narrow ? mobileActions && createPortal(selectionMenu, mobileActions) : selectionMenu}
        {fit > 1 && (
          <SegmentedControl aria-label="Caixas visíveis ao mesmo tempo" selectedKey={String(prefs.boxCount)} onSelectionChange={(k) => setPref('boxCount', Number(k) as Prefs['boxCount'])}>
            <SegmentedControlItem id="0">Auto</SegmentedControlItem>
            {Array.from({ length: Math.min(fit, 6) }, (_, i) => <SegmentedControlItem key={i + 1} id={String(i + 1)}>{String(i + 1)}</SegmentedControlItem>)}
          </SegmentedControl>
        )}
      </div>
  );
  return (
    <div ref={wrap} className={style({ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 })}>
      {narrow ? mobileControls && createPortal(navigation, mobileControls) : navigation}
      {narrow && tapMarks && <div className="tap-banner" role="status"><span>Toque marca e desmarca</span><button type="button" onClick={() => setTapMarks(false)}>Sair</button></div>}

      <div ref={gridsRef} {...swipe} style={{ touchAction: 'pan-y' }} className={style({ display: 'flex', gap: 12, alignItems: 'start' })}>
        {layout.boxes.slice(current, current + count).map((b) => {
          const previous = active[b.index];
          const activeSlot = previous !== undefined && b.slots[previous] ? previous : nearestOccupied(b.slots, 0);
          return (
          <section key={b.id} aria-labelledby={`h-${b.index}`} data-box={b.index} data-tap={(narrow && tapMarks) || undefined} className={style({ flexBasis: 0, flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 })}>
            <div className={boxHeader({ isCurrent: selectedBox === b.index }) + ' box-plate'} data-full={(progress[b.index]!.total > 0 && progress[b.index]!.done === progress[b.index]!.total) || undefined}>
              <span className={boxNumber} aria-hidden="true">{b.index + 1}</span>
              <h2 id={`h-${b.index}`} className={style({ font: 'title-sm', margin: 0, flexGrow: 1, minWidth: 0, truncate: true })}><EditionIcon id={b.region} region />{b.name}</h2>
              {progress[b.index]!.total > 0 && progress[b.index]!.done === progress[b.index]!.total && <Badge variant="positive" fillStyle="subtle">Completa</Badge>}
              {narrow ? <button type="button" className="box-count" aria-pressed={prefs.filters.onlyMissing} aria-label={`${progress[b.index]!.done} de ${progress[b.index]!.total} obtidos. Destacar só os faltantes`} onClick={() => setPref('filters', { ...prefs.filters, onlyMissing: !prefs.filters.onlyMissing, state: null })}>{`${progress[b.index]!.total > 0 && progress[b.index]!.done === progress[b.index]!.total ? '✓ ' : ''}${progress[b.index]!.done}/${progress[b.index]!.total}`}<span aria-hidden="true" style={{ width: `${progress[b.index]!.done / Math.max(progress[b.index]!.total, 1) * 100}%` }} /></button> : <Meter size="S" label={`Caixa ${b.index + 1} de ${total}`} value={progress[b.index]!.done} minValue={0} maxValue={Math.max(progress[b.index]!.total, 1)} valueLabel={`${progress[b.index]!.done} de ${progress[b.index]!.total} (${Math.round(progress[b.index]!.done / Math.max(progress[b.index]!.total, 1) * 100)}%)`} styles={style({ width: 210, maxWidth: 'full' })} />}
            </div>
            <div
              role="grid"
              tabIndex={activeSlot === null ? 0 : undefined}
              aria-label={`${b.name}: ${BOX_COLUMNS} colunas por ${BOX_ROWS} linhas, ${progress[b.index]!.total} posições ocupadas`}
              onFocusCapture={(ev) => {
                const card = (ev.target as HTMLElement).closest<HTMLElement>('[data-slot]');
                if (!card) return;
                const slot = Number(card.dataset.slot);
                setActive((a) => a[b.index] === slot ? a : { ...a, [b.index]: slot });
              }}
              onKeyDown={onKey(b)}
              className={style({ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 4, padding: 8, borderRadius: 'lg', backgroundColor: 'layer-1', borderWidth: 1, borderStyle: 'solid', borderColor: 'gray-200' })}
            >
              {b.slots.map((e, slot) => {
                const rc = { row: Math.floor(slot / BOX_COLUMNS), col: slot % BOX_COLUMNS };
                return e ? (
                  <EntryCell key={slot} entry={e} slot={slot} sprites={sprites} spriteIds={spriteIds} selected={selectedKey === e.key} dim={!highlight(e)} compact={compact} spriteSize={spriteSize} active={activeSlot === slot} onSelect={onSelect} tapMarks={narrow && tapMarks} />
                ) : (
                  <div key={slot} role="gridcell" aria-label={`Posição reservada, linha ${rc.row + 1}, coluna ${rc.col + 1}, vazia`} data-slot-empty
                    className={compact ? RESERVED_COMPACT : RESERVED} />
                );
              })}
            </div>
          </section>
          );
        })}
      </div>
      <details className="box-legend" open={prefs.legend ?? !narrow} onToggle={(ev) => { if (ev.currentTarget.open !== (prefs.legend ?? !narrow)) setPref('legend', ev.currentTarget.open); }}>
        <summary>Legenda</summary><Legend family={!narrow} /></details>
      <DialogContainer onDismiss={() => setMap(false)}>
        {map && <Suspense fallback={null}><BoxMap boxes={layout.boxes} progress={progress} current={Array.from({ length: count }, (_, i) => current + i)} onGo={go} onClose={() => setMap(false)} /></Suspense>}
      </DialogContainer>
    </div>
  );
}

/** Cada item traz o mesmo desenho que aparece na célula. */
function Legend({ family }: { family: boolean }) {
  return <ul aria-label="Legenda" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, margin: 0, paddingX: 4, paddingY: 4, listStyleType: 'none', font: 'body-xs', color: 'neutral' })}>
    <li className={LEGEND_ITEM}><i className="legend-dot" aria-hidden="true" />Pendente</li>
    <li className={LEGEND_ITEM}><span aria-hidden="true"><ProgressIcon state="obtained" size={16} /></span>Obtido</li>
    <li className={LEGEND_ITEM}><span aria-hidden="true"><ProgressIcon state="registration_confirmed" size={16} /></span>No HOME: registro confirmado</li>
    <li className={LEGEND_ITEM}><span className="legend-icon" aria-hidden="true"><AlertTriangle /></span>Outra origem</li>
    <li className={LEGEND_ITEM}><i className="legend-dot" data-kind="reserved" aria-hidden="true" />Posição reservada</li>
    {family && <li className={LEGEND_ITEM}><b aria-hidden="true">×N</b>Capturas da família</li>}
  </ul>;
}
