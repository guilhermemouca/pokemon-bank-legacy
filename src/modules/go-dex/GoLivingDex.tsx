import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Meter } from '@react-spectrum/s2/Meter';
import { Switch } from '@react-spectrum/s2/Switch';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import Refresh from '@react-spectrum/s2/icons/Refresh';
import CheckmarkCircle from '@react-spectrum/s2/icons/CheckmarkCircle';
import { ToastQueue } from '../../app/toasts';
import { useBootstrap } from '../../app/useCatalog';
import { Loading } from '../../app/App';
import { Sprite } from '../origin-dex/Sprite';
import { SelectionContext, useSelection, type SelectionApi } from '../origin-dex/knowledge';
import { EMPTY_SELECTION, addKeys, applyPick, extendTo, rangeKeys, replaceKeys, toggleKey, type SelState } from '../../domain/selection';
import type { Sprites } from '../../data/catalog';
import {
  GO_BOX_SIZE, buildEntries, chunkBoxes, goProgress, nextSlot, planGoBulk, releaseOf, type GoBulkOp, type GoEntry, type ReleaseInfo, type SeenMap,
} from '../../domain/go-dex';
import { useGoData } from './useGoData';

const COLS = 6;
const ROWS = GO_BOX_SIZE / COLS;
const pad = (n: number) => String(n).padStart(3, '0');
const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const fmtDateTime = (d: Date | string | null) => (d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca');
const SRC: Record<string, string> = { raid: 'reide', egg: 'ovo', event: 'evento' };

const cell = style({
  position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
  paddingTop: 4, paddingX: 2, paddingBottom: 4, minWidth: 0, width: 'full', boxSizing: 'border-box',
  borderRadius: 'default', borderWidth: 2, borderStyle: 'solid',
  borderColor: { default: 'transparent', isMissing: 'gray-300', isHovered: 'gray-600', isSelected: 'accent-900', isMulti: 'informative-900', isEdited: 'orange-900' },
  backgroundColor: { default: 'transparent', isDone: 'positive-subtle', isSelected: 'accent-subtle', isMulti: 'informative-subtle', isUnavailable: 'gray-100' },
  opacity: { default: 1, isDim: 0.5 },
  cursor: 'pointer', font: 'ui-sm', color: 'neutral', textAlign: 'center',
  outlineStyle: { default: 'none', isFocusVisible: 'solid' }, outlineWidth: 2, outlineOffset: 2, outlineColor: 'focus-ring',
});
const nameCls = style({ font: 'ui-sm', maxWidth: 'full', truncate: true });
const statusCls = style({ font: 'detail-sm', color: { default: 'neutral-subdued', isDone: 'green-900' }, maxWidth: 'full', truncate: true });
const corner = style({ position: 'absolute', insetEnd: 2, top: 2 });
const boxHeader = style({ display: 'flex', alignItems: 'center', gap: 8, paddingX: 8, paddingY: 4, borderRadius: 'default', backgroundColor: 'gray-100' });
const boxNumber = style({ font: 'ui-sm', backgroundColor: 'accent', color: 'white', borderRadius: 'full', minWidth: 24, height: 24, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 });
const bulkRow = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingX: 8, paddingY: 4, borderRadius: 'default', backgroundColor: 'informative-subtle' });
const MUTED = style({ color: 'neutral-subdued' });

type View = 'all' | 'missing' | 'sent' | 'unreleased';
const VIEWS: { id: View; name: string }[] = [{ id: 'all', name: 'Todos' }, { id: 'missing', name: 'Faltam (lançados)' }, { id: 'sent', name: 'Já no HOME' }, { id: 'unreleased', name: 'Não lançados' }];
const isEditable = (t: EventTarget | null) => { const el = t as HTMLElement | null; if (el?.matches?.('input[type="checkbox"]')) return false; return !!el?.closest?.('input, textarea, select, [contenteditable="true"], [role="combobox"], [role="textbox"], [role="searchbox"], [role="listbox"], [role="dialog"]'); };

interface CellProps {
  entry: GoEntry; idx: number; info: ReleaseInfo; sent: boolean; live: boolean; seen: SeenMap[string] | undefined; selected: boolean; dim: boolean; active: boolean;
  sprites: Sprites; spriteIds: ReadonlySet<number>; onSelect: (key: string) => void; onToggleSent: (dex: number, on: boolean) => void;
}

/** Uma espécie numa célula; mesma mecânica da Origin Living Dex (clique abre, Ctrl/Shift seleciona, Espaço alterna a seleção, caixa de marcação = No HOME). */
const GoCell = memo(function GoCell({ entry, idx, info, sent, live, seen, selected, dim, active, sprites, spriteIds, onSelect, onToggleSent }: CellProps) {
  const sel = useSelection();
  const key = String(entry.dex);
  const multi = sel.keys.has(key);
  const unavailable = info.status === 'unreleased';
  const label = `${entry.name}, número ${entry.dex}. ${sent ? 'No HOME. ' : 'Falta. '}${unavailable ? 'Não lançado no GO. ' : info.status === 'likely' ? 'Provavelmente lançado. ' : ''}${info.overridden ? 'Lançamento corrigido por você. ' : ''}${seen ? `Visto por último em ${shortDate(seen.last)}.` : ''}`;
  const text = sent ? '✓ HOME' : unavailable ? 'não lançado' : live ? 'em jogo' : seen ? shortDate(seen.last) : info.status === 'likely' ? 'provável' : 'Falta';
  return (
    <div role="gridcell" aria-selected={selected || multi} onKeyDownCapture={(ev) => { if (ev.key === ' ' && sel.keys.size > 0 && !(ev.target as HTMLElement).closest('input')) { ev.preventDefault(); ev.stopPropagation(); sel.toggle(key); } }} title={`${info.reason}${seen ? ` · visto por último (${SRC[seen.src]}) em ${shortDate(seen.last)}` : ''}`} className={style({ position: 'relative', minWidth: 0 })}>
      <AriaButton
        data-go-card="" data-i={idx} aria-pressed={sel.quick ? multi : undefined} aria-label={label} excludeFromTabOrder={!active}
        onPress={(e) => { if (sel.quick && !e.shiftKey) sel.toggle(key); else if (e.ctrlKey || e.metaKey || e.shiftKey) sel.pick(key, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey }); else onSelect(key); }}
        className={(r) => cell({ isHovered: r.isHovered, isFocusVisible: r.isFocusVisible, isSelected: selected, isMulti: multi, isDone: sent, isMissing: !sent && !unavailable, isEdited: info.overridden, isUnavailable: unavailable, isDim: dim || unavailable })}
      >
        <span style={{ filter: unavailable ? 'grayscale(1)' : undefined, display: 'flex' }}>
          <Sprite sprites={sprites} ids={spriteIds} pokemonId={entry.dex} size={56} />
        </span>
        <span className={nameCls}>{entry.name}</span>
        <span className={MUTED + ' ' + style({ font: 'detail-sm' })}>#{pad(entry.dex)}</span>
        <span className={statusCls({ isDone: sent })} aria-hidden="true">{text}</span>
        {sel.quick && multi && <span aria-hidden="true" className={corner}><CheckmarkCircle /></span>}
      </AriaButton>
      {!sel.quick && (
        <div className={corner}>
          <Checkbox aria-label={`Marcar ${entry.name} como no HOME`} isSelected={sent} isDisabled={unavailable && !sent} onChange={(on) => onToggleSent(entry.dex, on)} excludeFromTabOrder={!active} size="S" />
        </div>
      )}
    </div>
  );
});

/** Living Dex dos Pokémon do GO enviados ao HOME: uma espécie por vaga (sem sexo/formas), caixas de 30, lançamentos vindos de APIs. */
export default function GoLivingDex() {
  const { data, error: dataError } = useBootstrap();
  const go = useGoData();
  const { state, cache } = go;
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('all');
  const [box, setBox] = useState(0);
  const [count, setCount] = useState<1 | 2 | 3>(2);
  const [active, setActive] = useState(0);
  const [quick, setQuick] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [selState, setSelState] = useState<SelState>(EMPTY_SELECTION);
  const gridsRef = useRef<HTMLDivElement>(null);

  const entries = useMemo(() => (data ? buildEntries(data.species, cache.species) : []), [data, cache.species]);
  const spriteIds = useMemo(() => new Set(data?.sprites.defaultFront ?? []), [data]);
  const sent = useMemo(() => new Set(state.sent), [state.sent]);
  const info = useMemo(() => new Map<number, ReleaseInfo>(entries.map((e) => [e.dex, releaseOf(e.dex, cache, state)])), [entries, cache, state]);
  const progress = useMemo(() => goProgress(entries, cache, state), [entries, cache, state]);
  const boxes = useMemo(() => chunkBoxes(entries), [entries]);
  const names = useMemo(() => new Map(entries.map((e) => [e.dex, e.name])), [entries]);
  const order = useMemo(() => entries.map((e) => String(e.dex)), [entries]);
  const activeSet = useMemo(() => new Set(cache.active), [cache.active]);

  const selApi = useMemo<SelectionApi>(() => ({
    quick, keys: selState.keys,
    // O item aberto por clique simples é o ponto de partida: Shift+clique faz intervalo a partir dele; Ctrl/Cmd+clique o inclui.
    pick: (k, m) => setSelState((s) => {
      const base = s.keys.size === 0 && selected && selected !== k ? (m.shift ? { keys: new Set<string>(), anchor: selected } : { keys: new Set([selected]), anchor: selected }) : s;
      return applyPick(base, order, k, m);
    }),
    toggle: (k) => setSelState((s) => toggleKey(s, k)),
    extend: (from, to) => setSelState((s) => extendTo(s, order, from, to)),
    replace: (ks) => setSelState(replaceKeys(ks)),
    add: (ks) => setSelState((s) => addKeys(s, ks)),
    clear: () => setSelState(EMPTY_SELECTION),
  }), [selState, order, quick, selected]);

  const total = boxes.length;
  const current = Math.min(box, Math.max(total - 1, 0));
  const visibleKeys = useCallback(() => boxes.slice(current, current + count).flat().map((e) => String(e.dex)), [boxes, current, count]);

  const runBulk = useCallback((label: string, op: GoBulkOp, dexes: readonly number[]) => {
    const r = planGoBulk(go.state, go.cache, op, dexes);
    go.act(label, r.state);
    ToastQueue.info(r.changed === 0 && r.skipped === 0 ? 'Nada a alterar.' : `${label}: ${r.changed} alterada(s)${r.skipped ? `, ${r.skipped} ignorada(s) por não estarem lançadas` : ''}. Ctrl/Cmd+Z desfaz.`);
  }, [go]);
  const onToggleSent = useCallback((dex: number, on: boolean) => {
    const r = planGoBulk(go.state, go.cache, { kind: 'sent', on }, [dex]);
    go.act(on ? 'Marcar no HOME' : 'Desmarcar do HOME', r.state);
  }, [go]);
  const bulkKeys = (): number[] => [...selState.keys].map(Number);

  const onShortcut = (ev: KeyboardEvent) => {
    if (isEditable(ev.target)) return;
    const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
    if (mod && k === 'z' && !ev.shiftKey) { ev.preventDefault(); const l = go.undo(); ToastQueue.info(l ? `Desfeito: ${l}` : 'Nada a desfazer.'); }
    else if ((mod && k === 'y') || (mod && ev.shiftKey && k === 'z')) { ev.preventDefault(); const l = go.redo(); ToastQueue.info(l ? `Refeito: ${l}` : 'Nada a refazer.'); }
    else if (mod && k === 'a') { ev.preventDefault(); setSelState(replaceKeys(visibleKeys())); }
    else if (ev.key === 'Escape') { if (selState.keys.size > 0) setSelState(EMPTY_SELECTION); else if (quick) setQuick(false); else if (selected) setSelected(null); }
  };
  const shortcutRef = useRef(onShortcut); shortcutRef.current = onShortcut;
  useEffect(() => {
    const h = (ev: KeyboardEvent) => shortcutRef.current(ev);
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, []);

  if (dataError) return <div role="alert" className={style({ padding: 16 })}>Não foi possível carregar o catálogo: {dataError}</div>;
  if (!data || !go.ready || total === 0) return <Loading />;

  const q = query.trim().toLowerCase();
  const matches = (e: GoEntry) => {
    if (q && !e.name.toLowerCase().includes(q) && String(e.dex) !== q.replace(/^#/, '').replace(/^0+/, '')) return false;
    const r = info.get(e.dex)!;
    if (view === 'missing') return r.status !== 'unreleased' && !sent.has(e.dex);
    if (view === 'sent') return sent.has(e.dex);
    if (view === 'unreleased') return r.status === 'unreleased';
    return true;
  };
  const filtering = q !== '' || view !== 'all';
  const shown = boxes.slice(current, current + count);

  const focusIdx = (i: number) => {
    setActive(i);
    requestAnimationFrame(() => gridsRef.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.focus());
  };
  const goBox = (i: number) => setBox(Math.min(Math.max(i, 0), total - 1));
  const onKey = (ev: ReactKeyboardEvent<HTMLElement>) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-go-card]');
    if (!el) return;
    const i = Number(el.dataset.i), last = entries.length - 1;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') { ev.preventDefault(); ev.stopPropagation(); setSelState(replaceKeys(visibleKeys())); return; }
    let to: number | null = null;
    if (ev.key === 'ArrowRight') to = i + 1;
    else if (ev.key === 'ArrowLeft') to = i - 1;
    else if (ev.key === 'ArrowDown') to = i + COLS;
    else if (ev.key === 'ArrowUp') to = i - COLS;
    else if (ev.key === 'Home') to = ev.ctrlKey ? Math.floor(i / GO_BOX_SIZE) * GO_BOX_SIZE : i - (i % COLS);
    else if (ev.key === 'End') to = Math.min(ev.ctrlKey ? Math.floor(i / GO_BOX_SIZE) * GO_BOX_SIZE + GO_BOX_SIZE - 1 : i - (i % COLS) + COLS - 1, last);
    else if (ev.key === 'PageDown') to = Math.min(i + GO_BOX_SIZE, last);
    else if (ev.key === 'PageUp') to = Math.max(i - GO_BOX_SIZE, 0);
    if (to === null || to < 0 || to > last || to === i) return;
    ev.preventDefault();
    const tb = Math.floor(to / GO_BOX_SIZE);
    if (tb < current || tb >= current + count) goBox(tb < current ? tb : tb - count + 1);
    if (ev.shiftKey && ev.key.startsWith('Arrow')) selApi.extend(String(entries[i]!.dex), String(entries[to]!.dex));
    focusIdx(to);
  };

  const selEntry = selected && !quick ? entries.find((e) => String(e.dex) === selected) ?? null : null;
  const upNext = selEntry ? cache.upcoming.find((u) => u.dex === selEntry.dex) : undefined;
  const nowList = cache.active.map((d) => names.get(d) ?? `#${d}`);
  const upcoming = cache.upcoming.slice(0, 40);
  const boxItems = boxes.map((b, i) => ({ id: String(i), name: `Caixa ${i + 1} — #${pad(b[0]!.dex)}–#${pad(b.at(-1)!.dex)}` }));
  const nSel = selState.keys.size;

  return (
    <SelectionContext.Provider value={selApi}>
      <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, minWidth: 0 })}>
        <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 })}>
          <h1 className={style({ font: 'heading', margin: 0, marginEnd: 8 })}>Pokémon GO Living Dex</h1>
          <Switch isSelected={quick} onChange={(v) => { setSelected(null); setQuick(v); }}>Seleção rápida</Switch>
          <Meter size="S" label="No HOME / lançados" value={progress.sent} minValue={0} maxValue={Math.max(progress.available, 1)} valueLabel={`${progress.sent} de ${progress.available} (${progress.total - progress.available} não lançados)`} styles={style({ width: 280, maxWidth: 'full' })} />
          <Button variant="secondary" size="S" isPending={go.busy} onPress={() => void go.refresh(true)}><Refresh /> Atualizar agora</Button>
        </div>
        <p className={style({ margin: 0, font: 'body-sm' }) + ' ' + MUTED}>
          Uma espécie por vaga (sem sexo nem formas), caixas de 30. Dados do Pokémon GO atualizam uma vez por dia, a partir das 10h01 (ao abrir esta página depois desse horário). Última: {fmtDateTime(cache.catalogAt)} · próxima: {fmtDateTime(nextSlot(new Date()))}.
        </p>

        {go.problems.length > 0 && (
          <InlineAlert variant="notice"><AlertHeading>Algumas fontes não responderam</AlertHeading><AlertContent><ul className={style({ margin: 0, paddingStart: 20 })}>{go.problems.map((p) => <li key={p}>{p}</li>)}</ul>Os últimos dados em cache continuam em uso; nova tentativa ao reabrir a página ou em «Atualizar agora».</AlertContent></InlineAlert>
        )}
        {cache.species.length === 0 && !go.busy && (
          <InlineAlert variant="notice"><AlertHeading>Sem dados do Pokémon GO</AlertHeading><AlertContent>Ainda não foi possível baixar o Game Master. Todas as espécies aparecem como não lançadas; use «Atualizar agora» com conexão ou corrija manualmente (selecione e use «Lançado»).</AlertContent></InlineAlert>
        )}
        {go.saveError && <div role="alert" className={style({ color: 'negative', font: 'body-sm' })}>Não foi possível salvar: {go.saveError}</div>}

        <div role="search" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' })}>
          <SearchField aria-label="Pesquisar por número ou nome" placeholder="Número ou nome" value={query} onChange={setQuery} styles={style({ width: 200, flexGrow: 1, maxWidth: 320 })} />
          <Picker aria-label="Mostrar" selectedKey={view} onSelectionChange={(k) => setView(k as View)} items={VIEWS} styles={style({ width: 190 })}>{(v) => <PickerItem id={v.id}>{v.name}</PickerItem>}</Picker>
          {filtering && <ActionButton isQuiet onPress={() => { setQuery(''); setView('all'); }}>Limpar filtros</ActionButton>}
        </div>

        <div role="group" aria-label="Navegação entre caixas" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' })}>
          <ActionButton aria-label="Caixa anterior" isDisabled={current <= 0} onPress={() => goBox(current - 1)}><ChevronLeft /></ActionButton>
          <Picker aria-label="Ir para a caixa" selectedKey={String(current)} onSelectionChange={(k) => goBox(Number(k))} items={boxItems} styles={style({ width: 240, maxWidth: 'full' })}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
          <ActionButton aria-label="Próxima caixa" isDisabled={current >= total - 1} onPress={() => goBox(current + 1)}><ChevronRight /></ActionButton>
          <ActionButton onPress={() => setSelState(replaceKeys(visibleKeys()))}>{shown.length > 1 ? `Selecionar ${shown.length} caixas` : 'Selecionar caixa'}</ActionButton>
          <ActionButton isDisabled={nSel === 0} onPress={() => {
            const anchor = [...selState.keys].map((k) => order.indexOf(k)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
            const lastKey = visibleKeys().at(-1);
            if (anchor !== undefined && lastKey) setSelState((s) => addKeys(s, rangeKeys(order, order[anchor]!, lastKey)));
          }}>Selecionar intervalo até aqui</ActionButton>
          <SegmentedControl aria-label="Caixas visíveis ao mesmo tempo" selectedKey={String(count)} onSelectionChange={(k) => setCount(Number(k) as 1 | 2 | 3)}>
            <SegmentedControlItem id="1">1</SegmentedControlItem><SegmentedControlItem id="2">2</SegmentedControlItem><SegmentedControlItem id="3">3</SegmentedControlItem>
          </SegmentedControl>
          <ActionButton isDisabled={!go.canUndo} onPress={() => { const l = go.undo(); if (l) ToastQueue.info(`Desfeito: ${l}`); }}>Desfazer</ActionButton>
          <ActionButton isDisabled={!go.canRedo} onPress={() => { const l = go.redo(); if (l) ToastQueue.info(`Refeito: ${l}`); }}>Refazer</ActionButton>
        </div>

        {filtering && <p className={style({ font: 'body-sm', margin: 0 }) + ' ' + MUTED}>Filtros apenas esmaecem as espécies; as posições nunca mudam.</p>}

        <section aria-label="Caixas" ref={gridsRef} data-go-entries=""
          onMouseDownCapture={(ev) => { if (ev.button === 0 && ev.shiftKey) ev.preventDefault(); }}
          style={{ display: 'grid', gap: 12, gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`, userSelect: 'none' }}>
          {shown.map((b, bi) => {
            const bIndex = current + bi;
            const done = b.filter((e) => sent.has(e.dex)).length;
            const avail = b.filter((e) => info.get(e.dex)!.status !== 'unreleased').length;
            return (
              <section key={bIndex} aria-labelledby={`go-h-${bIndex}`} className={style({ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 })}>
                <div className={boxHeader}>
                  <span className={boxNumber} aria-hidden="true">{bIndex + 1}</span>
                  <h2 id={`go-h-${bIndex}`} className={style({ font: 'heading-sm', margin: 0, flexGrow: 1, minWidth: 0, truncate: true })}>Caixa {bIndex + 1} · #{pad(b[0]!.dex)}–#{pad(b.at(-1)!.dex)}</h2>
                  <Meter size="S" label={`Caixa ${bIndex + 1} de ${total}`} value={done} minValue={0} maxValue={Math.max(avail, 1)} valueLabel={`${done} de ${avail}`} styles={style({ width: 140, maxWidth: 'full' })} />
                </div>
                <div role="grid" aria-label={`Caixa ${bIndex + 1}: ${COLS} colunas por ${ROWS} linhas, ${b.length} espécies`} onKeyDown={onKey}
                  className={style({ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 4, padding: 4, borderRadius: 'lg', backgroundColor: 'layer-1' })}>
                  {b.map((e, si) => {
                    const idx = bIndex * GO_BOX_SIZE + si;
                    const key = String(e.dex);
                    return <GoCell key={e.dex} entry={e} idx={idx} info={info.get(e.dex)!} sent={sent.has(e.dex)} live={activeSet.has(e.dex)} seen={state.seen[key]} selected={selected === key} dim={filtering && !matches(e)} active={active === idx}
                      sprites={data.sprites} spriteIds={spriteIds} onSelect={(k) => { setActive(idx); if (!quick) setSelected(k); }} onToggleSent={onToggleSent} />;
                  })}
                </div>
              </section>
            );
          })}
        </section>
        <ul aria-label="Legenda" className={style({ display: 'flex', flexWrap: 'wrap', gap: 16, margin: 0, padding: 0, listStyleType: 'none', font: 'detail-sm', color: 'neutral-subdued' })}>
          <li>Cinza: ainda não lançado no GO</li><li>✓ No HOME: já enviado</li><li>Contorno laranja: lançamento corrigido por você</li><li>Ctrl/Cmd+clique alterna · Shift+clique seleciona intervalo · Ctrl/Cmd+A seleciona as caixas visíveis · Ctrl/Cmd+Z desfaz</li>
        </ul>

        <Disclosure>
          <DisclosureTitle>Em jogo agora e em breve ({nowList.length} agora · {upcoming.length} em breve)</DisclosureTitle>
          <DisclosurePanel>
            <p className={style({ margin: 0, font: 'body-sm' })}><strong>Agora</strong> (reides, ovos e eventos em andamento na última atualização): {nowList.length ? nowList.join(', ') : 'sem dados'}.</p>
            <p className={style({ margin: 0, font: 'body-sm', marginTop: 8 })}><strong>Em breve</strong>:</p>
            <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
              {upcoming.length === 0 ? <li>sem eventos futuros listados</li> : upcoming.map((u) => <li key={u.dex}>{names.get(u.dex) ?? `#${u.dex}`} — {shortDate(u.date)} ({u.event})</li>)}
            </ul>
          </DisclosurePanel>
        </Disclosure>
        <Disclosure>
          <DisclosureTitle>Fontes e limitações</DisclosureTitle>
          <DisclosurePanel>
            <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
              <li>Espécies e ícones: pokemon-go-api (Game Master). Segunda fonte: pogoapi.net (pode estar defasada: «provável» = só uma fonte indica lançamento). Reides, ovos e eventos: ScrapedDuck (LeekDuck).</li>
              <li>Atualização diária a partir das 10h01 (horário local), feita quando você abre a página ou volta a ela depois desse horário; «Atualizar agora» força. Como há uma leitura por dia, uma aparição curta entre duas leituras pode não ser registrada.</li>
              <li>«Visto por último» só existe desde a primeira vez que este aplicativo observou o Pokémon; nenhuma fonte pública guarda o histórico. Fica salvo no seu progresso (entra nos backups).</li>
              <li>Lançado/não lançado é inferido; sua correção sempre prevalece. O cache das fontes fica só neste dispositivo.</li>
            </ul>
          </DisclosurePanel>
        </Disclosure>
        {(nSel > 0 || selEntry) && (
          <div className={style({ position: 'sticky', bottom: 0, zIndex: 2, display: 'flex', flexDirection: 'column', gap: 4, paddingY: 4, backgroundColor: 'base' })}>
        {nSel > 0 && (
          <div role="toolbar" aria-label="Edição em massa" className={bulkRow}>
            <strong role="status" aria-live="polite">{nSel} selecionado(s)</strong>
            <ActionButton size="S" onPress={() => runBulk('Marcar no HOME', { kind: 'sent', on: true }, bulkKeys())}>Marcar no HOME</ActionButton>
            <ActionButton size="S" onPress={() => runBulk('Desmarcar do HOME', { kind: 'sent', on: false }, bulkKeys())}>Desmarcar do HOME</ActionButton>
            <ActionButton size="S" onPress={() => runBulk('Definir como lançado', { kind: 'release', value: 'released' }, bulkKeys())}>Lançado</ActionButton>
            <ActionButton size="S" onPress={() => runBulk('Definir como não lançado', { kind: 'release', value: 'unreleased' }, bulkKeys())}>Não lançado</ActionButton>
            <ActionButton size="S" onPress={() => runBulk('Lançamento automático', { kind: 'release', value: null }, bulkKeys())}>Lançamento automático</ActionButton>
            <ActionButton size="S" onPress={() => setSelState(EMPTY_SELECTION)}>Limpar seleção</ActionButton>
          </div>
        )}
        {selEntry && (
          <section aria-label={`Detalhes de ${selEntry.name}`} className={bulkRow}>
            <strong>#{pad(selEntry.dex)} {selEntry.name}</strong>
            <span>{info.get(selEntry.dex)!.reason}.</span>
            {state.seen[String(selEntry.dex)] && <span>Visto por último ({SRC[state.seen[String(selEntry.dex)]!.src]}) em {shortDate(state.seen[String(selEntry.dex)]!.last)}.</span>}
            {upNext && <span>Em breve: {upNext.event} ({shortDate(upNext.date)}).</span>}
            <ActionButton size="S" onPress={() => runBulk(sent.has(selEntry.dex) ? 'Desmarcar do HOME' : 'Marcar no HOME', { kind: 'sent', on: !sent.has(selEntry.dex) }, [selEntry.dex])}>{sent.has(selEntry.dex) ? 'Desmarcar do HOME' : 'Marcar no HOME'}</ActionButton>
            <ActionButton size="S" onPress={() => runBulk('Definir como lançado', { kind: 'release', value: 'released' }, [selEntry.dex])}>Lançado</ActionButton>
            <ActionButton size="S" onPress={() => runBulk('Definir como não lançado', { kind: 'release', value: 'unreleased' }, [selEntry.dex])}>Não lançado</ActionButton>
            <ActionButton size="S" isDisabled={!info.get(selEntry.dex)!.overridden} onPress={() => runBulk('Lançamento automático', { kind: 'release', value: null }, [selEntry.dex])}>Automático</ActionButton>
          </section>
        )}

          </div>
        )}
      </div>
    </SelectionContext.Provider>
  );
}
