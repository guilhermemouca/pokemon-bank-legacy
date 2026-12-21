import { useMediaQuery } from '../../app/routes';
import { cloneElement, memo, useCallback, useContext, type ReactElement, useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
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
import { ToastQueue, undoToast } from '../../app/toasts';
import { contextActions } from '../../ui/context-menu';
import { MobileToolbar } from '../../app/context';
import { createPortal } from 'react-dom';
import { DialogContainer, DialogTrigger, Heading } from '@react-spectrum/s2/Dialog';
import { Popover } from '@react-spectrum/s2/Popover';
import { FullscreenDialog, Content } from '@react-spectrum/s2/FullscreenDialog';
import { ButtonGroup } from '@react-spectrum/s2/ButtonGroup';
import Search from '@react-spectrum/s2/icons/Search';
import Copy from '@react-spectrum/s2/icons/Copy';
import Undo from '@react-spectrum/s2/icons/Undo';
import Redo from '@react-spectrum/s2/icons/Redo';
import { useBootstrap } from '../../app/useCatalog';
import { Loading } from '../../app/App';
import { TableView, TableHeader, Column, TableBody, Row, Cell } from '@react-spectrum/s2/TableView';
import { Sprite } from '../origin-dex/Sprite';
import { SelectionContext, useSelection, type SelectionApi } from '../origin-dex/knowledge';
import { EMPTY_SELECTION, addKeys, applyPick, extendTo, rangeKeys, replaceKeys, toggleKey, type SelState } from '../../domain/selection';
import type { Sprites } from '../../data/catalog';
import { indexDexSearch, searchDex } from '../../domain/dex-search';
import { BoxSearchResults } from '../../ui/BoxSearchResults';
import {
  GO_BOX_SIZE, GO_HOME_BLOCKED, GO_HOME_NOTES, buildEntries, chunkBoxes, goMissingSearch, goProgress, isAvailable, expandHits, missingDexes, nextSlot, planGoBulk, planNotifications, releaseOf, type GoBulkOp, type GoEntry, type ReleaseInfo, type SeenMap,
} from '../../domain/go-dex';
import { useGoData } from './useGoData';
import { ObtainPanel } from './ObtainPanel';
import { notifyEnabled, notifySupported, readNotifyMemory, setNotifyEnabled, showNotice, writeNotifyMemory } from './notify';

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

type View = 'all' | 'missing' | 'sent' | 'unreleased' | 'live' | 'blocked';
const VIEWS: { id: View; name: string }[] = [
  { id: 'all', name: 'Todos' }, { id: 'missing', name: 'Faltam (disponíveis)' }, { id: 'sent', name: 'Já no HOME' },
  { id: 'unreleased', name: 'Não lançados' }, { id: 'live', name: 'Em jogo agora' }, { id: 'blocked', name: 'Bloqueados no GO → HOME' },
];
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
  const blocked = !!info.blocked;
  const unavailable = !isAvailable(info);
  const label = `${entry.name}, número ${entry.dex}. ${sent ? 'No HOME. ' : 'Falta. '}${blocked ? 'Bloqueado: o GO não transfere esta espécie ao HOME. ' : info.viaEvolution ? 'Não lançado no GO, mas pode vir de uma pré-evolução evoluída fora do GO. ' : unavailable ? 'Não lançado no GO. ' : info.status === 'likely' ? 'Provavelmente lançado. ' : ''}${info.overridden ? 'Lançamento corrigido por você. ' : ''}${seen ? `Visto por último em ${shortDate(seen.last)}.` : ''}`;
  const text = sent ? '✓ HOME' : blocked ? 'bloqueado' : info.viaEvolution ? 'evolui fora do GO' : unavailable ? 'não lançado' : live ? 'em jogo' : seen ? shortDate(seen.last) : info.status === 'likely' ? 'provável' : 'Falta';
  const menu = contextActions(entry.name, () => [
    { id: 'open', label: 'Como obter', run: () => onSelect(key) },
    ...(sent || !unavailable ? [{ id: 'sent', label: sent ? 'Desmarcar do HOME' : 'Marcar no HOME', run: () => onToggleSent(entry.dex, !sent) }] : []),
    { id: 'select', label: multi ? 'Tirar da seleção' : 'Selecionar', run: () => sel.toggle(key) },
    { id: 'copy', label: 'Copiar nome e número', run: () => void navigator.clipboard.writeText(`#${pad(entry.dex)} ${entry.name}`).then(() => ToastQueue.info('Copiado.'), () => ToastQueue.info('Não foi possível copiar.')) },
  ]);
  return (
    <div {...menu} role="gridcell" aria-selected={selected || multi} onKeyDownCapture={(ev) => { if (ev.key === ' ' && sel.keys.size > 0 && !(ev.target as HTMLElement).closest('input')) { ev.preventDefault(); ev.stopPropagation(); sel.toggle(key); } }} title={seen ? `Visto por último (${SRC[seen.src]}) em ${shortDate(seen.last)}` : undefined} className={style({ position: 'relative', minWidth: 0 })}>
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

type Layout = 'boxes' | 'grid' | 'list';
const STEP = 120;
const RELEASE_TEXT = (r: ReleaseInfo) => r.blocked ? 'Bloqueado no GO→HOME' : r.viaEvolution ? 'Não lançado (evolui fora do GO)' : `${r.status === 'unreleased' ? 'Não lançado' : r.status === 'likely' ? 'Provável' : 'Lançado'}${r.overridden ? ' (corrigido)' : ''}`;

/** Grade contínua com renderização progressiva (como a GridView da Origin Living Dex): não monta centenas de células de uma vez. */
function GoGrid({ items, resetKey, children, empty }: { items: readonly GoEntry[]; resetKey: string; children: (e: GoEntry, i: number) => ReactNode; empty: string }) {
  const [shown, setShown] = useState(STEP);
  const sentinel = useRef<HTMLDivElement>(null);
  // Só volta ao início ao mudar busca/filtro/layout; marcar ou desmarcar uma espécie (novo array) não pode encolher a lista nem subir o scroll.
  useEffect(() => setShown(STEP), [resetKey]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || shown >= items.length) return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) setShown((n) => n + STEP); }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [shown, items.length]);
  if (items.length === 0) return <p className={style({ padding: 24, textAlign: 'center', margin: 0 })}>{empty}</p>;
  return (
    <div role="grid" data-go-grid="" aria-label={`Grade de espécies (${items.length})`} className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))', gap: 4, paddingY: 4 })}>
      {items.slice(0, shown).map((e, i) => children(e, i))}
      {shown < items.length && <div ref={sentinel} aria-hidden="true" className={style({ gridColumn: '1 / -1', height: 8 })} />}
    </div>
  );
}

/** Lista (TableView do Spectrum 2, virtualizada); a seleção alimenta a mesma edição em massa. */
function GoList({ rows, info, sent, seen, live, pos, sprites, spriteIds, empty, onOpen }: {
  rows: readonly GoEntry[]; info: ReadonlyMap<number, ReleaseInfo>; sent: ReadonlySet<number>; seen: SeenMap; live: ReadonlySet<number>; pos: ReadonlyMap<number, number>;
  sprites: Sprites; spriteIds: ReadonlySet<number>; empty: string; onOpen: (dex: number) => void;
}) {
  const sel = useSelection();
  const items = useMemo(() => rows.map((e) => {
    const s = seen[String(e.dex)];
    const i = pos.get(e.dex) ?? 0;
    return {
      id: String(e.dex), e, release: RELEASE_TEXT(info.get(e.dex)!), home: sent.has(e.dex) ? 'No HOME' : 'Falta',
      seen: live.has(e.dex) ? 'Em jogo agora' : s ? `${shortDate(s.last)} (${SRC[s.src]})` : '—',
      where: `Caixa ${Math.floor(i / GO_BOX_SIZE) + 1} · vaga ${(i % GO_BOX_SIZE) + 1}`,
    };
  }), [rows, info, sent, seen, live, pos]);
  return (
    <div className={style({ height: 560, maxHeight: 'screen', minWidth: 0 })}>
      <TableView
        aria-label="Lista de espécies do Pokémon GO" density="compact" overflowMode="truncate" selectionMode="multiple" selectionStyle={sel.quick ? 'checkbox' : 'highlight'}
        selectedKeys={new Set(sel.keys)}
        onSelectionChange={(k) => { const keys = k === 'all' ? items.map((i) => i.id) : ([...k] as string[]); if (keys.length) sel.replace(keys); else sel.clear(); }}
        onAction={sel.quick ? undefined : (k) => onOpen(Number(k))}
        styles={style({ width: 'full', height: 'full' })}
      >
        <TableHeader>
          <Column id="name" isRowHeader width={170} minWidth={120}>Pokémon</Column>
          <Column id="no" width={88} minWidth={80}>Nº</Column>
          <Column id="home" width={120} minWidth={96}>No HOME</Column>
          <Column id="release" width={150} minWidth={110}>Lançamento no GO</Column>
          <Column id="sprite" width={76} minWidth={76}>Sprite</Column>
          <Column id="seen" width={170} minWidth={120}>Visto por último</Column>
          <Column id="where" width={170} minWidth={120}>Posição</Column>
        </TableHeader>
        <TableBody items={items} dependencies={[items]} renderEmptyState={() => <div className={style({ padding: 24, textAlign: 'center' })}>{empty}</div>}>
          {(r) => (
            <Row id={r.id} textValue={r.e.name}>
              <Cell>{r.e.name}</Cell>
              <Cell>{`#${pad(r.e.dex)}`}</Cell>
              <Cell>{r.home}</Cell>
              <Cell>{r.release}</Cell>
              <Cell><Sprite sprites={sprites} ids={spriteIds} pokemonId={r.e.dex} size={40} /></Cell>
              <Cell>{r.seen}</Cell>
              <Cell>{r.where}</Cell>
            </Row>
          )}
        </TableBody>
      </TableView>
    </div>
  );
}

/** Living Dex dos Pokémon do GO enviados ao HOME: uma espécie por vaga (sem sexo/formas), caixas de 30, lançamentos vindos de APIs. */
export default function GoLivingDex() {
  const { data, error: dataError } = useBootstrap();
  const go = useGoData();
  const { state, cache } = go;
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const [view, setView] = useState<View>('missing');
  const [layout, setLayout] = useState<Layout>('grid');
  const [box, setBox] = useState(0);
  const narrow = useMediaQuery('(max-width: 767px)');
  const mobileToolbar = useContext(MobileToolbar);
  const phone = useMediaQuery('(max-width: 599px)');
  const [wideCount, setCount] = useState<1 | 2 | 3>(2);
  const count = narrow ? 1 : wideCount; // celular: uma caixa por vez (a grade de 6 colunas não cabe em duas)
  const [active, setActive] = useState(0);
  const [quick, setQuick] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [selState, setSelState] = useState<SelState>(EMPTY_SELECTION);
  const gridsRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const panelTrigger = useRef<HTMLElement | null>(null);
  const [panelRequest, setPanelRequest] = useState(0);

  const entries = useMemo(() => (data ? buildEntries(data.species, cache.species) : []), [data, cache.species]);
  const spriteIds = useMemo(() => new Set(data?.sprites.defaultFront ?? []), [data]);
  const sent = useMemo(() => new Set(state.sent), [state.sent]);
  const evo = useMemo(() => new Map<number, number>((data?.species ?? []).filter((s) => s.evolvesFromId > 0).map((s) => [s.id, s.evolvesFromId])), [data]);
  const info = useMemo(() => new Map<number, ReleaseInfo>(entries.map((e) => [e.dex, releaseOf(e.dex, cache, state, evo)])), [entries, cache, state, evo]);
  const progress = useMemo(() => goProgress(entries, cache, state, evo), [entries, cache, state, evo]);
  const boxes = useMemo(() => chunkBoxes(entries), [entries]);
  const names = useMemo(() => new Map(entries.map((e) => [e.dex, e.name])), [entries]);
  const searchIndex = useMemo(() => indexDexSearch(entries, (entry) => ({ number: entry.dex, names: [entry.name] })), [entries]);
  const search = useMemo(() => searchDex(searchIndex, deferred), [searchIndex, deferred]);
  const activeSet = useMemo(() => new Set(cache.active), [cache.active]);
  const matches = useCallback((e: GoEntry) => {
    const r = info.get(e.dex)!;
    if (view === 'missing') return isAvailable(r) && !sent.has(e.dex);
    if (view === 'sent') return sent.has(e.dex);
    if (view === 'unreleased') return r.status === 'unreleased';
    if (view === 'live') return activeSet.has(e.dex);
    if (view === 'blocked') return !!r.blocked;
    return true;
  }, [view, info, sent, activeSet]);
  const matching = useMemo(() => (search.active ? search.hits : entries).filter(matches), [search, entries, matches]);
  const matchingDex = useMemo(() => new Set(matching.map((entry) => entry.dex)), [matching]);
  /** Grade e lista removem o que não passa no filtro (as caixas só esmaecem, para manter as posições). */
  const flat = layout === 'boxes' ? entries : matching;
  const order = useMemo(() => flat.map((e) => String(e.dex)), [flat]);
  const pos = useMemo(() => new Map(entries.map((e, i) => [e.dex, i])), [entries]);
  const changeLayout = (l: Layout) => { setLayout(l); setActive(l === 'boxes' ? box * GO_BOX_SIZE : 0); };
  const missing = useMemo(() => missingDexes(entries, cache, state, evo), [entries, cache, state, evo]);
  const [notifyOn, setNotifyOn] = useState(notifyEnabled);
  // Avisos: avaliados quando os dados mudam (abrir a página / atualização diária); sem polling nem execução em segundo plano.
  useEffect(() => {
    if (!notifyOn || !go.ready || entries.length === 0 || cache.species.length === 0) return;
    const available = new Set(entries.filter((e) => isAvailable(info.get(e.dex)!)).map((e) => e.dex));
    const plan = planNotifications(missing, available, cache, readNotifyMemory(), new Map(entries.map((e) => [e.dex, e.name])));
    writeNotifyMemory(plan.memory);
    void showNotice(plan.lines);
  }, [notifyOn, go.ready, entries, cache, info, missing]);
  const openObtain = (d: number) => {
    panelTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelected(String(d));
    setPanelRequest((n) => n + 1);
  };
  const closeObtain = () => {
    setSelected(null);
    if (panelTrigger.current?.isConnected) panelTrigger.current.focus();
    panelTrigger.current = null;
  };
  useEffect(() => { if (panelRequest) panelRef.current?.focus(); }, [panelRequest]);
  const toggleNotify = async () => {
    if (notifyOn) { setNotifyEnabled(false); setNotifyOn(false); ToastQueue.info('Notificações desativadas.'); return; }
    if (!notifySupported()) { ToastQueue.negative('Este navegador não oferece notificações.'); return; }
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm !== 'granted') { ToastQueue.negative('Permissão de notificação negada no navegador.'); return; }
    setNotifyEnabled(true); setNotifyOn(true);
    ToastQueue.positive('Notificações ativadas: avisam ao abrir o app ou na atualização diária (não há servidor para avisar com o app fechado).');
  };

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
  const visibleKeys = useCallback(() => (layout === 'boxes' ? boxes.slice(current, current + count).flat() : flat).map((e) => String(e.dex)), [layout, boxes, current, count, flat]);

  const runBulk = useCallback((label: string, op: GoBulkOp, dexes: readonly number[]) => {
    const r = planGoBulk(go.state, go.cache, op, dexes, evo);
    go.act(label, r.state);
    ToastQueue.info(r.changed === 0 && r.skipped === 0 ? 'Nada a alterar.' : `${label}: ${r.changed} alterada(s)${r.skipped ? `, ${r.skipped} ignorada(s) por não estarem disponíveis` : ''}. Ctrl/Cmd+Z desfaz.`);
  }, [go, evo]);
  const onToggleSent = useCallback((dex: number, on: boolean) => {
    const r = planGoBulk(go.state, go.cache, { kind: 'sent', on }, [dex], evo);
    go.act(on ? 'Marcar no HOME' : 'Desmarcar do HOME', r.state);
    if (r.changed) undoToast(`${names.get(dex) ?? '#' + dex} ${on ? 'no HOME' : 'desmarcado'}.`, () => { go.undo(); });
  }, [go, evo, names]);
  /** Próxima espécie que falta e já pode ser enviada, a partir da atual. */
  const nextMissingAfter = (dex: number) => {
    const i = pos.get(dex) ?? 0;
    return [...entries.slice(i + 1), ...entries.slice(0, i)].find((e) => missing.has(e.dex))?.dex;
  };
  /** Busca de números dos faltantes para colar na caixa de busca do GO; sem permissão de área de transferência, mostra o texto para copiar. */
  const copyMissing = async () => {
    const text = goMissingSearch(entries, go.cache, go.state, evo);
    if (!text) { ToastQueue.info('Nenhuma espécie faltando.'); return; }
    try { await navigator.clipboard.writeText(text); ToastQueue.positive(`Busca copiada: ${progress.missing} espécies faltantes. Cole na busca do Pokémon GO.`); }
    catch { window.prompt('Copie a busca do Pokémon GO (Ctrl+C):', text); }
  };
  const bulkKeys = (): number[] => [...selState.keys].map(Number);

  const onShortcut = (ev: KeyboardEvent) => {
    if (isEditable(ev.target)) return;
    const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
    if (mod && k === 'z' && !ev.shiftKey) { ev.preventDefault(); const l = go.undo(); ToastQueue.info(l ? `Desfeito: ${l}` : 'Nada a desfazer.'); }
    else if ((mod && k === 'y') || (mod && ev.shiftKey && k === 'z')) { ev.preventDefault(); const l = go.redo(); ToastQueue.info(l ? `Refeito: ${l}` : 'Nada a refazer.'); }
    else if (mod && k === 'a') { ev.preventDefault(); setSelState(replaceKeys(visibleKeys())); }
    else if (ev.key === 'Escape') { if (selState.keys.size > 0) setSelState(EMPTY_SELECTION); else if (quick) setQuick(false); else if (selected) closeObtain(); }
  };
  const shortcutRef = useRef(onShortcut); shortcutRef.current = onShortcut;
  useEffect(() => {
    const h = (ev: KeyboardEvent) => shortcutRef.current(ev);
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, []);
  useEffect(() => { if (layout === 'grid' && active >= flat.length && active !== 0) setActive(0); }, [active, flat.length, layout]);

  if (dataError) return <div role="alert" className={style({ padding: 16 })}>Não foi possível carregar o catálogo: {dataError}</div>;
  if (!data || !go.ready || total === 0) return <Loading />;

  const filtering = search.active || view !== 'all';
  const shown = boxes.slice(current, current + count);

  const focusIdx = (i: number) => {
    setActive(i);
    requestAnimationFrame(() => gridsRef.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.focus());
  };
  const goBox = (i: number) => {
    const next = Math.min(Math.max(i, 0), total - 1);
    setBox(next);
    if (active < next * GO_BOX_SIZE || active >= (next + count) * GO_BOX_SIZE) setActive(next * GO_BOX_SIZE);
  };
  const locate = (dex: string) => {
    const i = pos.get(Number(dex));
    if (i === undefined) return;
    const boxIndex = Math.floor(i / GO_BOX_SIZE);
    if (boxIndex < current || boxIndex >= current + count) goBox(boxIndex);
    focusIdx(i);
  };
  const submitSearch = (text: string) => {
    const hits = searchDex(searchIndex, text).hits.filter(matches);
    if (hits.length !== 1) return;
    if (layout === 'boxes') locate(String(hits[0]!.dex));
    else { setQuick(false); openObtain(hits[0]!.dex); }
  };
  const onKey = (ev: ReactKeyboardEvent<HTMLElement>) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-go-card]');
    if (!el) return;
    const nav = layout === 'boxes' ? entries : flat;
    const i = Number(el.dataset.i), last = nav.length - 1;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') { ev.preventDefault(); ev.stopPropagation(); setSelState(replaceKeys(visibleKeys())); return; }
    // Na grade contínua o número de colunas depende da largura: lido do próprio CSS.
    const cols = layout === 'boxes' ? COLS : Math.max(1, getComputedStyle(el.closest('[data-go-grid]') ?? document.body).gridTemplateColumns.split(' ').length);
    const page = layout === 'boxes' ? GO_BOX_SIZE : cols * 4;
    let to: number | null = null;
    if (ev.key === 'ArrowRight') to = i + 1;
    else if (ev.key === 'ArrowLeft') to = i - 1;
    else if (ev.key === 'ArrowDown') to = i + cols;
    else if (ev.key === 'ArrowUp') to = i - cols;
    else if (ev.key === 'Home') to = ev.ctrlKey ? (layout === 'boxes' ? Math.floor(i / GO_BOX_SIZE) * GO_BOX_SIZE : 0) : i - (i % cols);
    else if (ev.key === 'End') to = Math.min(ev.ctrlKey ? (layout === 'boxes' ? Math.floor(i / GO_BOX_SIZE) * GO_BOX_SIZE + GO_BOX_SIZE - 1 : last) : i - (i % cols) + cols - 1, last);
    else if (ev.key === 'PageDown') to = Math.min(i + page, last);
    else if (ev.key === 'PageUp') to = Math.max(i - page, 0);
    if (to === null || to < 0 || to > last || to === i) return;
    ev.preventDefault();
    if (layout === 'boxes') {
      const tb = Math.floor(to / GO_BOX_SIZE);
      if (tb < current || tb >= current + count) goBox(tb < current ? tb : tb - count + 1);
    }
    if (ev.shiftKey && ev.key.startsWith('Arrow')) selApi.extend(String(nav[i]!.dex), String(nav[to]!.dex));
    focusIdx(to);
  };

  const renderCell = (e: GoEntry, idx: number) => {
    const key = String(e.dex);
    return <GoCell key={e.dex} entry={e} idx={idx} info={info.get(e.dex)!} sent={sent.has(e.dex)} live={activeSet.has(e.dex)} seen={state.seen[key]} selected={selected === key} dim={layout === 'boxes' && filtering && !matchingDex.has(e.dex)} active={active === idx}
      sprites={data.sprites} spriteIds={spriteIds} onSelect={(k) => { setActive(idx); if (!quick) openObtain(Number(k)); }} onToggleSent={onToggleSent} />;
  };
  // Considera a linha evolutiva: uma aparição de uma pré-evolução compatível vale para o faltante (ver expandHits).
  const nowList = [...new Set(expandHits(cache.sources, cache.edges).map((s) => s.dex))].filter((d) => missing.has(d)).sort((a, b) => a - b);
  const upcoming = expandHits(cache.upcoming, cache.edges).filter((u) => missing.has(u.dex)).sort((a, b) => a.date.localeCompare(b.date) || a.dex - b.dex).slice(0, 40);
  const selDex = selected !== null && info.has(Number(selected)) ? Number(selected) : null;
  const boxResults = layout === 'boxes' && search.active ? matching.slice(0, 8).map((entry) => {
    const position = pos.get(entry.dex)!;
    return { id: String(entry.dex), name: `${entry.name} #${pad(entry.dex)}`, location: `Caixa ${Math.floor(position / GO_BOX_SIZE) + 1} · vaga ${position % GO_BOX_SIZE + 1}` };
  }) : [];
  const boxItems = boxes.map((b, i) => ({ id: String(i), name: `Caixa ${i + 1} — #${pad(b[0]!.dex)}–#${pad(b.at(-1)!.dex)}` }));
  const nSel = selState.keys.size;
  const searchField = <SearchField aria-label="Pesquisar por número ou nome" placeholder="Nome, nº ou intervalo" autoFocus={phone} value={query} onChange={(text) => { setQuery(text); if (layout === 'grid') setActive(0); }} onSubmit={submitSearch} styles={style({ width: { default: 'full', sm: 280 }, maxWidth: 'full' })} />;
  const viewFilter = <Picker aria-label="Mostrar" selectedKey={view} onSelectionChange={(k) => { setView(k as View); if (layout === 'grid') setActive(0); }} items={VIEWS} styles={style({ width: { default: 'full', sm: 172 } })}>{(v) => <PickerItem id={v.id}>{v.name}</PickerItem>}</Picker>;
  const selectSwitch = <Switch isSelected={quick} onChange={(v) => { setSelected(null); setQuick(v); }} aria-label="Selecionar em modo rápido">Selecionar</Switch>;
  const copyButton = <Button variant="secondary" size="S" isDisabled={progress.missing === 0} onPress={() => void copyMissing()} aria-label={`Copiar busca dos faltantes (${progress.missing})`}>{`Copiar busca (${progress.missing})`}</Button>;
  const meter = <Meter size="S" label="No HOME" value={progress.sent} minValue={0} maxValue={Math.max(progress.available, 1)} valueLabel={`${progress.sent} de ${progress.available}`} styles={style({ flexGrow: 1, minWidth: 144, maxWidth: 360 })} />;
  const obtain = selDex !== null && <ObtainPanel panelRef={panelRef} dex={selDex} name={names.get(selDex) ?? `#${selDex}`} info={info.get(selDex)!} cache={cache} evo={evo} names={names} onClose={closeObtain} />;
  const canSend = selDex !== null && (sent.has(selDex) || isAvailable(info.get(selDex)!));
  const sendAndNext = () => {
    if (selDex === null) return;
    const next = nextMissingAfter(selDex);
    if (!sent.has(selDex)) onToggleSent(selDex, true);
    if (next !== undefined) setSelected(String(next)); else closeObtain();
  };

  return (
    <SelectionContext.Provider value={selApi}>
      <div data-collection-layout="" className={style({ display: 'flex', flexDirection: 'column', gap: 8, paddingY: { default: 8, md: 12 }, minWidth: 0 })}>
        {phone ? <>
          <div className="dex-title"><h1>Pokémon GO Living Dex</h1>
            <div className="dex-history" role="group" aria-label="Histórico de edições">
              <ActionButton isQuiet aria-label="Desfazer" isDisabled={!go.canUndo} onPress={() => { go.undo(); }}><Undo /></ActionButton>
              <ActionButton isQuiet aria-label="Refazer" isDisabled={!go.canRedo} onPress={() => { go.redo(); }}><Redo /></ActionButton>
            </div>
          </div>
          <div className={style({ display: 'flex', alignItems: 'center', gap: 8 })}>
            {query && <ActionButton size="S" aria-label={'Limpar busca: ' + query} onPress={() => setQuery('')}>{`${query} ×`}</ActionButton>}
            {meter}
          </div>
          <span role="status" className={style({ font: 'detail-sm', color: 'neutral-subdued' })}>{VIEWS.find((v) => v.id === view)!.name} · {matching.length} de {entries.length}</span>
        </> : <>
          <h1 className={style({ font: 'heading', margin: 0 })}>Pokémon GO Living Dex</h1>
          <div role="search" aria-label="Buscar na Pokémon GO Living Dex" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' })}>
            {searchField}
            {viewFilter}
            {(query || view !== 'all') && <ActionButton isQuiet onPress={() => { setQuery(''); setView('all'); if (layout === 'grid') setActive(0); }} aria-label="Limpar busca e filtros" size="S">Limpar</ActionButton>}
            {layout !== 'boxes' && <span role="status" className={style({ font: 'detail-sm', color: 'neutral-subdued' })}>{flat.length}/{entries.length}</span>}
          </div>
          <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 })}>
            <SegmentedControl aria-label="Modo de visualização" selectedKey={layout} onSelectionChange={(k) => changeLayout(k as Layout)}>
              <SegmentedControlItem id="boxes">Caixas</SegmentedControlItem>
              <SegmentedControlItem id="grid">Grade</SegmentedControlItem>
              <SegmentedControlItem id="list">Lista</SegmentedControlItem>
            </SegmentedControl>
            {selectSwitch}
            {meter}
            {copyButton}
          </div>
        </>}

        {cache.species.length === 0 && !go.busy && (
          <InlineAlert variant="notice"><AlertHeading>Sem dados do Pokémon GO</AlertHeading><AlertContent>Sem dados, as espécies aparecem como não lançadas. <Button variant="secondary" size="S" onPress={() => void go.refresh(true)}>Atualizar dados</Button></AlertContent></InlineAlert>
        )}
        {go.saveError && <div role="alert" className={style({ color: 'negative', font: 'body-sm' })}>Não foi possível salvar: {go.saveError}</div>}

        {(layout === 'boxes' || quick || nSel > 0 || (!phone && (go.canUndo || go.canRedo))) && <div role="group" aria-label={layout === 'boxes' ? 'Navegação entre caixas' : 'Ações da lista'} className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' })}>
          {layout === 'boxes' ? (<>
          <ActionButton aria-label="Caixa anterior" isDisabled={current <= 0} onPress={() => goBox(current - 1)}><ChevronLeft /></ActionButton>
          <Picker aria-label="Ir para a caixa" selectedKey={String(current)} onSelectionChange={(k) => goBox(Number(k))} items={boxItems} styles={style({ width: { default: 168, md: 240 }, maxWidth: 'full' })}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
          <ActionButton aria-label="Próxima caixa" isDisabled={current >= total - 1} onPress={() => goBox(current + 1)}><ChevronRight /></ActionButton>
          {(quick || nSel > 0) && <ActionButton onPress={() => setSelState(replaceKeys(visibleKeys()))}>{shown.length > 1 ? `Selecionar ${shown.length} caixas` : 'Selecionar caixa'}</ActionButton>}
          </>) : (
          (quick || nSel > 0) && <ActionButton isDisabled={flat.length === 0} onPress={() => setSelState(replaceKeys(visibleKeys()))}>{`Selecionar todos (${flat.length})`}</ActionButton>
          )}
          {nSel > 0 && <ActionButton onPress={() => {
            const anchor = [...selState.keys].map((k) => order.indexOf(k)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
            const lastKey = visibleKeys().at(-1);
            if (anchor !== undefined && lastKey) setSelState((s) => addKeys(s, rangeKeys(order, order[anchor]!, lastKey)));
          }}>Selecionar até aqui</ActionButton>}
          {layout === 'boxes' && !narrow && (
          <SegmentedControl aria-label="Caixas visíveis ao mesmo tempo" selectedKey={String(wideCount)} onSelectionChange={(k) => setCount(Number(k) as 1 | 2 | 3)}>
            <SegmentedControlItem id="1">1</SegmentedControlItem><SegmentedControlItem id="2">2</SegmentedControlItem><SegmentedControlItem id="3">3</SegmentedControlItem>
          </SegmentedControl>)}
          {!phone && go.canUndo && <ActionButton onPress={() => { const l = go.undo(); if (l) ToastQueue.info(`Desfeito: ${l}`); }}>Desfazer</ActionButton>}
          {!phone && go.canRedo && <ActionButton onPress={() => { const l = go.redo(); if (l) ToastQueue.info(`Refeito: ${l}`); }}>Refazer</ActionButton>}
        </div>}

        {layout === 'boxes' && filtering && <BoxSearchResults results={boxResults} count={matching.length} onLocate={locate} />}

        <Disclosure>
          <DisclosureTitle>{go.problems.length ? 'Dados do GO · Falha ao atualizar' : nowList.length || upcoming.length ? `Dados · ${nowList.length} agora · ${upcoming.length} em breve` : 'Eventos e dados do GO'}</DisclosureTitle>
          <DisclosurePanel>
            <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 })}>
              {go.problems.length > 0 && <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>{go.problems.map(p => <li key={p}>{p}</li>)}</ul>}
              <Button variant="secondary" size="S" isPending={go.busy} onPress={() => void go.refresh(true)}><Refresh /> Atualizar dados</Button>
              <span className={MUTED}>{cache.catalogAt ? fmtDateTime(cache.catalogAt) : 'Sem atualização'} · {progress.total - progress.available} não lançados</span>
              <Switch isSelected={notifyOn} onChange={() => void toggleNotify()}>Notificar sobre faltantes em jogo</Switch>
            </div>
            <p className={style({ margin: 0, font: 'detail-sm' }) + ' ' + MUTED}>Os avisos exigem o app aberto. Selecione um Pokémon para ver como obtê-lo.</p>
            <p className={style({ margin: 0, font: 'body-sm' })}><strong>Agora</strong> (reides, ovos e eventos na última atualização):</p>
            <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 4 })}>
              {nowList.length === 0 ? <span className={style({ font: 'body-sm' })}>nenhum faltante em jogo</span> : nowList.map((d) => <ActionButton key={d} size="S" onPress={() => openObtain(d)}>{`${names.get(d) ?? '#' + d} #${pad(d)}`}</ActionButton>)}
            </div>
            <p className={style({ margin: 0, font: 'body-sm', marginTop: 8 })}><strong>Em breve</strong>:</p>
            {upcoming.length === 0 ? <p className={style({ margin: 0, font: 'body-sm' })}>nenhum faltante em eventos futuros listados</p> : (
              <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm', listStyleType: 'none' })}>
                {upcoming.map((u) => <li key={`${u.dex}-${u.via ?? ''}-${u.event}`}><ActionButton isQuiet size="S" onPress={() => openObtain(u.dex)}>{`${names.get(u.dex) ?? '#' + u.dex} — ${shortDate(u.date)} (${u.event}${u.via ? `; via ${names.get(u.via) ?? '#' + u.via}` : ''})`}</ActionButton></li>)}
              </ul>
            )}
          </DisclosurePanel>
        </Disclosure>
        {!narrow && obtain}
        {narrow && <DialogContainer onDismiss={closeObtain}>
          {selDex !== null && <FullscreenDialog variant="fullscreenTakeover">
            <Heading slot="title">{names.get(selDex) ?? `#${selDex}`}</Heading>
            <Content>{cloneElement(obtain as ReactElement<{ bare?: boolean }>, { bare: true })}</Content>
            <ButtonGroup>
              <Button variant="secondary" onPress={closeObtain}>Voltar</Button>
              <Button variant="accent" isDisabled={!canSend} onPress={sendAndNext}>{sent.has(selDex) ? 'Próximo faltante' : 'Enviei! Próximo'}</Button>
            </ButtonGroup>
          </FullscreenDialog>}
        </DialogContainer>}
        {layout === 'list' && <GoList rows={flat} info={info} sent={sent} seen={state.seen} live={activeSet} pos={pos} sprites={data.sprites} spriteIds={spriteIds} empty="Nenhuma espécie corresponde à busca e ao filtro." onOpen={openObtain} />}
        {layout === 'grid' && (
          <div ref={gridsRef} onKeyDown={onKey} onMouseDownCapture={(ev) => { if (ev.button === 0 && ev.shiftKey) ev.preventDefault(); }} style={{ userSelect: 'none' }}>
            <GoGrid items={flat} resetKey={`${layout}|${deferred}|${view}`} empty="Nenhuma espécie corresponde à busca e ao filtro.">{(e, i) => renderCell(e, i)}</GoGrid>
          </div>
        )}
        {layout === 'boxes' && <section aria-label="Caixas" ref={gridsRef} data-go-entries=""
          onMouseDownCapture={(ev) => { if (ev.button === 0 && ev.shiftKey) ev.preventDefault(); }}
          style={{ display: 'grid', gap: 12, gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`, userSelect: 'none' }}>
          {shown.map((b, bi) => {
            const bIndex = current + bi;
            const done = b.filter((e) => sent.has(e.dex)).length;
            const avail = b.filter((e) => isAvailable(info.get(e.dex)!)).length;
            return (
              <section key={bIndex} aria-labelledby={`go-h-${bIndex}`} className={style({ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 })}>
                <div className={boxHeader}>
                  <span className={boxNumber} aria-hidden="true">{bIndex + 1}</span>
                  <h2 id={`go-h-${bIndex}`} className={style({ font: 'heading-sm', margin: 0, flexGrow: 1, minWidth: 0, truncate: true })}>Caixa {bIndex + 1} · #{pad(b[0]!.dex)}–#{pad(b.at(-1)!.dex)}</h2>
                  <Meter size="S" label={`Caixa ${bIndex + 1} de ${total}`} value={done} minValue={0} maxValue={Math.max(avail, 1)} valueLabel={`${done} de ${avail}`} styles={style({ width: 140, maxWidth: 'full' })} />
                </div>
                <div role="grid" aria-label={`Caixa ${bIndex + 1}: ${COLS} colunas por ${ROWS} linhas, ${b.length} espécies`} onKeyDown={onKey}
                  className={style({ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 4, padding: 4, borderRadius: 'lg', backgroundColor: 'layer-1' })}>
                  {b.map((e, si) => renderCell(e, bIndex * GO_BOX_SIZE + si))}
                </div>
              </section>
            );
          })}
        </section>}
        <ul aria-label="Legenda" className={style({ display: 'flex', flexWrap: 'wrap', gap: 16, margin: 0, padding: 0, listStyleType: 'none', font: 'detail-sm', color: 'neutral-subdued' })}>
          <li>Cinza: ainda não lançado no GO ou bloqueado na transferência para o HOME</li><li>«evolui fora do GO»: não lançado, mas a pré-evolução pode ser enviada e evoluída em outro jogo (conta como disponível)</li><li>✓ No HOME: já enviado</li><li>Contorno laranja: lançamento corrigido por você</li><li>{narrow ? 'Toque longo abre as ações' : 'Botão direito abre as ações · Ctrl/Cmd+clique alterna · Shift+clique seleciona intervalo · Ctrl/Cmd+A seleciona tudo o que está visível · Ctrl/Cmd+Z desfaz'}</li>
        </ul>

        <Disclosure>
          <DisclosureTitle>{`Transferências bloqueadas (${Object.keys(GO_HOME_BLOCKED).length})`}</DisclosureTitle>
          <DisclosurePanel>
            <p className={style({ margin: 0, font: 'body-sm' })}><strong>Espécie inteira bloqueada</strong> (não pode ser marcada como enviada nem entra na contagem de disponíveis): {Object.keys(GO_HOME_BLOCKED).map((d) => `${names.get(Number(d)) ?? '#' + d} (#${pad(Number(d))})`).join(', ')}.</p>
            <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>{GO_HOME_NOTES.map((n) => <li key={n}>{n}</li>)}</ul>
            <p className={style({ margin: 0, font: 'detail-sm', color: 'neutral-subdued' })}>Fonte: Serebii (consultada em 19/12/2026); a transferência é só de ida. Espécies novas do GO podem não estar cobertas.</p>
          </DisclosurePanel>
        </Disclosure>
        <Disclosure>
          <DisclosureTitle>Fontes e limitações</DisclosureTitle>
          <DisclosurePanel>
            <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
              <li>Espécies e ícones: pokemon-go-api (Game Master). Lançamento: pvpoke (gamemaster, MIT) e pogoapi.net (defasada); «provável» = só uma fonte indica lançamento. Reides, ovos e eventos: ScrapedDuck (LeekDuck).</li>
              <li>Uma espécie por vaga, sem distinção de sexo ou forma, em caixas de 30.</li>
              <li>Os dados são atualizados ao abrir ou voltar a esta página após as 10h01 (horário local). Próxima leitura diária: {fmtDateTime(nextSlot(new Date()))}. Aparições entre duas leituras podem passar sem registro.</li>
              <li>«Visto por último» só existe desde a primeira vez que este aplicativo observou o Pokémon; nenhuma fonte pública guarda o histórico. Fica salvo no seu progresso (entra nos backups).</li>
              <li>Lançado/não lançado é inferido; sua correção sempre prevalece. O cache das fontes fica só neste dispositivo.</li>
            </ul>
          </DisclosurePanel>
        </Disclosure>
        {nSel > 0 && (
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
          </div>
        )}
      </div>
      {phone && mobileToolbar && createPortal(
        <div role="group" aria-label="Controles da coleção" className={style({ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 4, paddingY: 4, backgroundColor: 'layer-1' })}>
          <Picker aria-label="Modo de visualização" selectedKey={layout} onSelectionChange={(k) => changeLayout(String(k) as Layout)} styles={style({ width: 112 })}>
            <PickerItem id="boxes">Caixas</PickerItem><PickerItem id="grid">Grade</PickerItem><PickerItem id="list">Lista</PickerItem>
          </Picker>
          <DialogTrigger>
            <ActionButton aria-label={query ? 'Buscar Pokémon. Busca atual: ' + query : 'Buscar Pokémon'}><Search /></ActionButton>
            <Popover placement="top" size="S"><div className={style({ padding: 12 })}>{searchField}</div></Popover>
          </DialogTrigger>
          <ActionButton isDisabled={progress.missing === 0} onPress={() => void copyMissing()} aria-label={`Copiar busca dos faltantes (${progress.missing})`}><Copy /></ActionButton>
          <DialogTrigger>
            <ActionButton>Filtros</ActionButton>
            <Popover placement="top end" size="S"><div className={style({ display: 'flex', flexDirection: 'column', alignItems: 'start', gap: 12, padding: 12, width: 240 })}>
              {viewFilter}
              {selectSwitch}
            </div></Popover>
          </DialogTrigger>
        </div>, mobileToolbar)}
    </SelectionContext.Provider>
  );
}
