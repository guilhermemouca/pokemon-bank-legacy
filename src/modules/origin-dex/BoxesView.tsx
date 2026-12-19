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
import { boxProgress, locationText, primaryLocation, type Box, type BoxEntry, type BoxLayout, type Category } from '../../domain/boxes';
import { isObtainedState } from '../../data/origins-view';
import type { Sprites } from '../../data/catalog';
import { EntryCell } from './EntryCell';
import { useSelection } from './knowledge';
import { boxKeys, rangeKeys, selectionOrder } from '../../domain/selection';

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
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  results: BoxEntry[];
  query: string;
  focusRequest: { key: string; n: number } | null;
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
const BOX_CAP = style({ maxWidth: 760 });
const NAV = style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' });
const NAV_STICKY = style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end', position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'base', paddingY: 4 });
const boxHeader = style({ display: 'flex', alignItems: 'center', gap: 8, paddingX: 8, paddingY: 4, borderRadius: 'default', backgroundColor: 'gray-100' });
const boxNumber = style({ font: 'ui-sm', backgroundColor: 'accent', color: 'white', borderRadius: 'full', minWidth: 24, height: 24, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 });
const RESERVED = style({ minHeight: 96, borderRadius: 'default', borderWidth: 1, borderStyle: 'dotted', borderColor: 'gray-300', boxSizing: 'border-box' });
const RESERVED_COMPACT = style({ minHeight: 72, borderRadius: 'default', borderWidth: 1, borderStyle: 'dotted', borderColor: 'gray-300', boxSizing: 'border-box' });

export function BoxesView({ layout, sprites, spriteIds, highlight, selectedKey, onSelect, results, query, focusRequest }: BoxesViewProps) {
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
  const gridsRef = useRef<HTMLDivElement>(null);

  const done = useCallback((key: string) => isObtainedState(store.stateOf(key)), [store]);
  const progress = useMemo(() => layout.boxes.map((b) => boxProgress(b, done)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, done, version]);

  const go = useCallback((i: number) => setPref('box', Math.min(Math.max(i, 0), total - 1)), [setPref, total]);
  const first = (p: (b: Box) => boolean) => layout.boxes.find(p)?.index;
  const box = layout.boxes[current]!;

  const focusSlot = useCallback((boxIndex: number, slot: number) => {
    setActive((a) => ({ ...a, [boxIndex]: slot }));
    requestAnimationFrame(() => gridsRef.current?.querySelector<HTMLElement>(`[data-box="${boxIndex}"] [data-slot="${slot}"]`)?.focus());
  }, []);

  // pedido de foco vindo de pesquisa/painel: abre a caixa da entrada, seleciona e foca a posição
  const lastReq = useRef(0);
  useEffect(() => {
    if (!focusRequest || focusRequest.n === lastReq.current) return;
    lastReq.current = focusRequest.n;
    const loc = primaryLocation(layout, focusRequest.key);
    if (!loc) return;
    if (loc.boxIndex < current || loc.boxIndex >= current + count) go(loc.boxIndex);
    onSelect(focusRequest.key);
    requestAnimationFrame(() => requestAnimationFrame(() => focusSlot(loc.boxIndex, loc.slot)));
  }, [focusRequest, layout, current, count, go, onSelect, focusSlot]);

  const onKey = (b: Box) => (ev: KeyboardEvent<HTMLDivElement>) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-slot]');
    if (!el) return;
    const slot = Number(el.dataset.slot);
    const col = slot % BOX_COLUMNS;
    const keyAt = (n: number) => b.slots[n]?.key ?? null;
    const move = (n: number | null) => {
      if (n === null) return;
      ev.preventDefault(); focusSlot(b.index, n);
      if (ev.shiftKey && ev.key.startsWith('Arrow')) { const f = keyAt(slot), t = keyAt(n); if (f && t) sel.extend(f, t); }
    };
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') { ev.preventDefault(); sel.replace(layout.boxes.slice(current, current + count).flatMap((x) => boxKeys(layout, x.index))); return; }
    if (ev.key === 'Escape' && sel.keys.size > 0) { ev.preventDefault(); ev.stopPropagation(); sel.clear(); return; }
    if (ev.key === 'ArrowRight') move(col < BOX_COLUMNS - 1 ? slot + 1 : null);
    else if (ev.key === 'ArrowLeft') move(col > 0 ? slot - 1 : null);
    else if (ev.key === 'ArrowDown') move(slot + BOX_COLUMNS < BOX_COLUMNS * BOX_ROWS ? slot + BOX_COLUMNS : null);
    else if (ev.key === 'ArrowUp') move(slot - BOX_COLUMNS >= 0 ? slot - BOX_COLUMNS : null);
    else if (ev.key === 'Home') move(ev.ctrlKey ? 0 : slot - col);
    else if (ev.key === 'End') move(ev.ctrlKey ? BOX_COLUMNS * BOX_ROWS - 1 : slot - col + BOX_COLUMNS - 1);
    else if (ev.key === 'PageDown' && b.index < total - 1) { ev.preventDefault(); go(b.index + 1); focusSlot(b.index + 1, slot); }
    else if (ev.key === 'PageUp' && b.index > 0) { ev.preventDefault(); go(b.index - 1); focusSlot(b.index - 1, slot); }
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

      {query.trim() && (
        <div role="region" aria-label="Resultados da pesquisa" className={style({ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center', font: 'body-sm' })}>
          <span role="status" aria-live="polite">{results.length === 0 ? 'Nenhuma entrada encontrada.' : `${results.length} entrada(s). Abra a caixa:`}</span>
          {results.slice(0, 12).map((e) => {
            const l = primaryLocation(layout, e.key);
            return l ? <ActionButton key={e.key} size="S" onPress={() => { go(l.boxIndex); onSelect(e.key); focusSlot(l.boxIndex, l.slot); }}>{`${e.label} — ${locationText(l)}`}</ActionButton> : null;
          })}
          {results.length > 12 && <span>e mais {results.length - 12}; refine a pesquisa.</span>}
        </div>
      )}

      <div ref={gridsRef} className={style({ display: 'flex', gap: 12, alignItems: 'start' })}>
        {layout.boxes.slice(current, current + count).map((b) => (
          <section key={b.id} aria-labelledby={`h-${b.index}`} data-box={b.index} className={style({ flexBasis: 0, flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }) + (auto ? '' : ' ' + BOX_CAP)}>
            <div className={boxHeader}>
              <span className={boxNumber} aria-hidden="true">{b.index + 1}</span>
              <h2 id={`h-${b.index}`} className={style({ font: 'heading-sm', margin: 0, flexGrow: 1, minWidth: 0, truncate: true })}>{b.name}</h2>
              <Meter size="S" label={`Caixa ${b.index + 1} de ${total}`} value={progress[b.index]!.done} minValue={0} maxValue={Math.max(progress[b.index]!.total, 1)} valueLabel={`${progress[b.index]!.done} de ${progress[b.index]!.total}`} styles={style({ width: 160, maxWidth: 'full' })} />
            </div>
            <div
              role="grid"
              aria-label={`${b.name}: ${BOX_COLUMNS} colunas por ${BOX_ROWS} linhas, ${progress[b.index]!.total} posições ocupadas`}
              onKeyDown={onKey(b)}
              className={style({ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 4, padding: 4, borderRadius: 'lg', backgroundColor: 'layer-1' })}
            >
              {b.slots.map((e, slot) => {
                const rc = { row: Math.floor(slot / BOX_COLUMNS), col: slot % BOX_COLUMNS };
                const act = active[b.index] ?? 0;
                return e ? (
                  <EntryCell key={slot} entry={e} slot={slot} sprites={sprites} spriteIds={spriteIds} selected={selectedKey === e.key} dim={!highlight(e)} compact={compact} active={act === slot} onSelect={onSelect} />
                ) : (
                  <div key={slot} role="gridcell" aria-label={`Posição reservada, linha ${rc.row + 1}, coluna ${rc.col + 1}, vazia`} data-slot-empty
                    className={compact ? RESERVED_COMPACT : RESERVED} />
                );
              })}
            </div>
          </section>
        ))}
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
