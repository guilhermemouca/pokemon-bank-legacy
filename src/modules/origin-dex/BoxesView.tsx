import { ProgressIcon } from './ProgressIcon';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { Meter } from '@react-spectrum/s2/Meter';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import { useApp, type Prefs } from '../../app/context';
import { useProgressVersion } from '../../app/hooks';
import { BOX_COLUMNS, BOX_ROWS, REGIONS } from '../../catalog/boxspec';
import { boxProgress, primaryLocation, type Box, type BoxEntry, type BoxLayout, type Category } from '../../domain/boxes';
import { isObtainedState } from '../../data/origins-view';
import type { Sprites } from '../../data/catalog';
import { EntryCell } from './EntryCell';
import { useSelection } from './knowledge';
import { boxKeys, rangeKeys, selectionOrder } from '../../domain/selection';
import { BOX_KEYS, nearestOccupied, nextMatchingBox, occupiedInDirection } from '../../domain/box-navigation';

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

const MIN_BOX_WIDTH = 440;
const NAV = style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' });
const NAV_STICKY = style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end', position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'base', paddingY: 4 });
const boxHeader = style({ display: 'flex', alignItems: 'center', gap: 8, paddingX: 8, paddingY: 4, borderRadius: 'default', backgroundColor: 'gray-100' });
const boxNumber = style({ font: 'ui-sm', backgroundColor: 'accent', color: 'white', borderRadius: 'full', minWidth: 24, height: 24, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 });
const RESERVED = style({ minHeight: 96, borderRadius: 'default', borderWidth: 1, borderStyle: 'dotted', borderColor: 'gray-300', boxSizing: 'border-box' });
const RESERVED_COMPACT = style({ minHeight: 72, borderRadius: 'default', borderWidth: 1, borderStyle: 'dotted', borderColor: 'gray-300', boxSizing: 'border-box' });

export function BoxesView({ layout, sprites, spriteIds, highlight, filtered, nextBoxLabel, selectedKey, onSelect, focusRequest, onFocusHandled }: BoxesViewProps) {
  const { prefs, setPref, store } = useApp();
  const sel = useSelection();
  const order = useMemo(() => selectionOrder(layout), [layout]);
  const version = useProgressVersion();
  const [wrap, width] = useWidth<HTMLDivElement>();
  const total = layout.boxes.length;
  const current = Math.min(Math.max(prefs.box, 0), total - 1);
  const fit = Math.max(1, Math.floor((width + 12) / (MIN_BOX_WIDTH + 12)));
  const auto = prefs.boxCount === 0;
  const wanted = Math.min(auto ? fit : prefs.boxCount, fit);
  const count = Math.min(wanted, total - current);
  const compact = (width - (wanted - 1) * 12) / wanted < 520;
  const [active, setActive] = useState<Record<number, number>>({});
  const [pendingFocus, setPendingFocus] = useState<{ box: number; slot: number | null } | null>(null);
  const gridsRef = useRef<HTMLDivElement>(null);

  const done = useCallback((key: string) => isObtainedState(store.stateOf(key)), [store]);
  const progress = useMemo(() => layout.boxes.map((b) => boxProgress(b, done)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, done, version]);

  const go = useCallback((i: number) => setPref('box', Math.min(Math.max(i, 0), total - 1)), [setPref, total]);
  const first = (p: (b: Box) => boolean) => layout.boxes.find(p)?.index;
  const box = layout.boxes[current]!;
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

  const items = useMemo(() => layout.boxes.map((b, i) => ({ id: String(i), name: `${b.name} — ${progress[i]!.done} de ${progress[i]!.total}` })), [layout, progress]);

  return (
    <div ref={wrap} className={style({ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 })}>
      <div role="group" aria-label="Navegação entre caixas" className={width >= 700 ? NAV_STICKY : NAV}>
        <div className={style({ display: 'flex', gap: 4, alignItems: 'end', minWidth: 0, maxWidth: 'full' })}>
          <ActionButton aria-label="Caixa anterior" isDisabled={current <= 0} onPress={() => go(current - 1)}><ChevronLeft /></ActionButton>
          <Picker aria-label="Ir para a caixa" selectedKey={String(current)} onSelectionChange={(k) => go(Number(k))} items={items} styles={style({ width: 200, minWidth: 0, flexShrink: 1 })}>
            {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
          </Picker>
          <ActionButton aria-label="Próxima caixa" isDisabled={current >= total - 1} onPress={() => go(current + 1)}><ChevronRight /></ActionButton>
        </div>
        <ActionButton size="S" isDisabled={nextMatch === null} onPress={() => {
          if (nextMatch === null) return;
          const next = layout.boxes[nextMatch]!;
          const slot = next.slots.findIndex((entry) => entry && (filtered ? highlight(entry) : !done(entry.key)));
          go(nextMatch);
          focusSlot(nextMatch, slot >= 0 ? slot : nearestOccupied(next.slots, 0));
        }}>{nextBoxLabel}</ActionButton>
        <Picker aria-label="Região" selectedKey={box.region} onSelectionChange={(k) => go(first((b) => b.region === k && b.category === box.category) ?? first((b) => b.region === k) ?? current)} items={REGION_ITEMS} styles={style({ width: 140 })}>
          {(r) => <PickerItem id={r.id}>{r.name}</PickerItem>}
        </Picker>
        <Picker aria-label="Categoria" selectedKey={box.category} onSelectionChange={(k) => go(first((b) => b.category === k && b.region === box.region) ?? first((b) => b.category === k) ?? current)} items={CATEGORY_ITEMS} styles={style({ width: 190 })}>
          {(c) => <PickerItem id={c.id}>{c.name}</PickerItem>}
        </Picker>
        <ActionButton onPress={() => sel.replace(layout.boxes.slice(current, current + count).flatMap((x) => boxKeys(layout, x.index)))}>{count > 1 ? `Selecionar ${count} caixas` : 'Selecionar caixa'}</ActionButton>
        <ActionButton isDisabled={sel.keys.size === 0} onPress={() => {
          const anchor = [...sel.keys].map((k) => order.indexOf(k)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
          const lastKey = boxKeys(layout, current + count - 1).at(-1);
          if (anchor !== undefined && lastKey) sel.add(rangeKeys(order, order[anchor]!, lastKey));
        }}>Selecionar intervalo até aqui</ActionButton>
        {fit > 1 && (
          <SegmentedControl aria-label="Caixas visíveis ao mesmo tempo" selectedKey={String(prefs.boxCount)} onSelectionChange={(k) => setPref('boxCount', Number(k) as Prefs['boxCount'])}>
            <SegmentedControlItem id="0">Auto</SegmentedControlItem>
            {Array.from({ length: Math.min(fit, 6) }, (_, i) => <SegmentedControlItem key={i + 1} id={String(i + 1)}>{String(i + 1)}</SegmentedControlItem>)}
          </SegmentedControl>
        )}
      </div>

      <div ref={gridsRef} className={style({ display: 'flex', gap: 12, alignItems: 'start' })}>
        {layout.boxes.slice(current, current + count).map((b) => {
          const previous = active[b.index];
          const activeSlot = previous !== undefined && b.slots[previous] ? previous : nearestOccupied(b.slots, 0);
          return (
          <section key={b.id} aria-labelledby={`h-${b.index}`} data-box={b.index} className={style({ flexBasis: 0, flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 })}>
            <div className={boxHeader}>
              <span className={boxNumber} aria-hidden="true">{b.index + 1}</span>
              <h2 id={`h-${b.index}`} className={style({ font: 'heading-sm', margin: 0, flexGrow: 1, minWidth: 0, truncate: true })}>{b.name}</h2>
              <Meter size="S" label={`Caixa ${b.index + 1} de ${total}`} value={progress[b.index]!.done} minValue={0} maxValue={Math.max(progress[b.index]!.total, 1)} valueLabel={`${progress[b.index]!.done} de ${progress[b.index]!.total}`} styles={style({ width: 160, maxWidth: 'full' })} />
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
              className={style({ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 4, padding: 4, borderRadius: 'lg', backgroundColor: 'layer-1' })}
            >
              {b.slots.map((e, slot) => {
                const rc = { row: Math.floor(slot / BOX_COLUMNS), col: slot % BOX_COLUMNS };
                return e ? (
                  <EntryCell key={slot} entry={e} slot={slot} sprites={sprites} spriteIds={spriteIds} selected={selectedKey === e.key} dim={!highlight(e)} compact={compact} active={activeSlot === slot} onSelect={onSelect} />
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
      <ul aria-label="Legenda" className={style({ display: 'flex', flexWrap: 'wrap', gap: 16, margin: 0, padding: 0, listStyleType: 'none', font: 'detail-sm', color: 'neutral-subdued' })}>
        <li>Sprite claro: faltante</li>
        <li><ProgressIcon state="obtained" /> Obtido</li>
        <li><ProgressIcon state="registration_confirmed" /> No HOME</li>
        <li>⚠ Origem difere: obtida ≠ desejada</li>
        <li>Pontilhado vazio: posição reservada</li>
        <li>Caixas são um plano seu; não leem o HOME.</li>
      </ul>
    </div>
  );
}
