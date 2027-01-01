import AlertTriangle from '@react-spectrum/s2/icons/AlertTriangle';
import { num, plural } from '../../domain/text';
import { useMediaQuery } from '../../app/routes';
import { SourceGlyph } from '../../ui/SourceGlyph';
import { memo, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Meter } from '@react-spectrum/s2/Meter';
import { Switch } from '@react-spectrum/s2/Switch';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { ToggleButtonGroup } from '@react-spectrum/s2/ToggleButtonGroup';
import { SegmentedControl, SegmentedControlItem, Text } from '@react-spectrum/s2/SegmentedControl';
import Archive from '@react-spectrum/s2/icons/Archive';
import ViewGrid from '@react-spectrum/s2/icons/ViewGrid';
import ViewList from '@react-spectrum/s2/icons/ViewList';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import Refresh from '@react-spectrum/s2/icons/Refresh';
import CheckmarkCircle from '@react-spectrum/s2/icons/CheckmarkCircle';
import { GUIDES, goMessage } from '../../domain/assistant';
import { GuideCard } from '../../ui/Assistant';
import { CollectionHeader, EmptyState, SelectToggle, replay } from '../../ui/Collection';
import { searchHint, useCollectionShortcuts } from '../../ui/shortcuts';
import { ToastQueue, undoToast } from '../../app/toasts';
import { contextActions } from '../../ui/context-menu';
import { MobileToolbar, useApp } from '../../app/context';
import { createPortal } from 'react-dom';
import { DialogContainer, DialogTrigger, Heading } from '@react-spectrum/s2/Dialog';
import { Popover } from '@react-spectrum/s2/Popover';
import { FullscreenDialog, Content } from '@react-spectrum/s2/FullscreenDialog';
import { ButtonGroup } from '@react-spectrum/s2/ButtonGroup';
import Search from '@react-spectrum/s2/icons/Search';
import Copy from '@react-spectrum/s2/icons/Copy';
import type { TextFieldRef } from '@react-spectrum/s2/TextField';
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
  GO_BOX_SIZE, GO_HOME_BLOCKED, GO_HOME_NOTES, buildEntries, chunkBoxes, goMissingSearch, goProgress, hasReleaseData, hitIndex, isAvailable, opportunities, planGoBulk, planNotifications, releaseOf, situationOf, whenText, type Way, type GoBulkOp, type GoEntry, type GoOverride, type GoSituation, type ReleaseInfo, type SeenMap,
} from '../../domain/go-dex';
import { useGoData } from './useGoData';
import { ObtainPanel } from './ObtainPanel';
import './go.css';
import { notifyEnabled, notifySupported, readNotifyMemory, setNotifyEnabled, showNotice, writeNotifyMemory } from './notify';

const COLS = 6;
const ROWS = GO_BOX_SIZE / COLS;
const pad = (n: number) => String(n).padStart(3, '0');
const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const fmtDateTime = (d: Date | string | null) => (d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca');
const SRC: Record<string, string> = { raid: 'reide', egg: 'ovo', event: 'evento', research: 'pesquisa' };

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
  { id: 'missing', name: 'Faltam' }, { id: 'live', name: 'Agora' }, { id: 'sent', name: 'No HOME' }, { id: 'all', name: 'Todos' },
  { id: 'unreleased', name: 'Não lançados' }, { id: 'blocked', name: 'Bloqueados' },
];

interface CellProps {
  entry: GoEntry; idx: number; info: ReleaseInfo; sent: boolean; way: { short: string; long: string; src: string } | undefined; seen: SeenMap[string] | undefined; selected: boolean; dim: boolean; active: boolean;
  sprites: Sprites; spriteIds: ReadonlySet<number>; onSelect: (key: string, idx: number) => void; onToggleSent: (dex: number, on: boolean) => void;
}

/** Texto da célula para uma oportunidade: curto na tela, completo para leitor de tela. */
const cellWay = (w: Way, at: Date, debut: boolean) => {
  const future = !!w.start && Date.parse(w.start) > at.getTime();
  if (future) { const when = whenText(w.start!, at); return { src: w.src, short: `${debut ? 'estreia ' : ''}${when}`, long: `${debut ? 'Estreia no GO' : 'Chega'}: ${when}, ${w.label}` }; }
  return { src: w.src, short: w.src === 'raid' ? w.label.toLowerCase() : SRC[w.src]!, long: `Disponível agora: ${w.label}` };
};

/** Uma espécie numa célula; mesma mecânica da Origin Living Dex (clique abre, Ctrl/Shift seleciona, Espaço alterna a seleção, caixa de marcação = No HOME). */
const GoCell = memo(function GoCell({ entry, idx, info, sent, way, seen, selected, dim, active, sprites, spriteIds, onSelect, onToggleSent }: CellProps) {
  const sel = useSelection();
  const key = String(entry.dex);
  const multi = sel.keys.has(key);
  const situation = situationOf(info, sent);
  const unavailable = situation === 'unreleased' || situation === 'blocked';
  const label = `${entry.name}, número ${entry.dex}. ${SITUATION[situation]}. ${situation !== 'missing' ? '' : info.viaEvolution ? 'Não lançado no GO, mas pode vir de uma pré-evolução evoluída fora do GO. ' : info.status === 'likely' ? 'Lançamento a confirmar. ' : ''}${info.overridden ? 'Lançamento corrigido por você. ' : ''}${seen ? `Visto por último em ${shortDate(seen.last)}.` : ''}${way ? ` ${way.long}.` : ''}`;
  const text = sent ? '✓ HOME' : situation === 'blocked' ? 'bloqueado' : way ? way.short : unavailable ? 'não lançado' : info.viaEvolution ? 'evolui fora' : info.status === 'likely' ? 'a confirmar' : '\u00a0';
  const menu = contextActions(entry.name, () => [
    { id: 'open', label: 'Como obter', run: () => onSelect(key, idx) },
    ...(sent || !unavailable ? [{ id: 'sent', label: sent ? 'Desmarcar do HOME' : 'Marcar no HOME', run: () => onToggleSent(entry.dex, !sent) }] : []),
    { id: 'select', label: multi ? 'Tirar da seleção' : 'Selecionar', run: () => sel.toggle(key) },
    { id: 'copy', label: 'Copiar nome e número', run: () => void navigator.clipboard.writeText(`#${pad(entry.dex)} ${entry.name}`).then(() => ToastQueue.info('Copiado.'), () => ToastQueue.info('Não foi possível copiar.')) },
  ]);
  return (
    <div {...menu} role="gridcell" aria-selected={selected || multi} onKeyDownCapture={(ev) => { if (ev.key === ' ' && sel.keys.size > 0 && !(ev.target as HTMLElement).closest('input')) { ev.preventDefault(); ev.stopPropagation(); sel.toggle(key); } }} title={seen ? `Visto por último (${SRC[seen.src]}) em ${shortDate(seen.last)}` : undefined} className={style({ position: 'relative', minWidth: 0 })}>
      <AriaButton
        data-go-card="" data-plain={(!sent && !unavailable && !selected && !multi) || undefined} data-i={idx} aria-pressed={sel.quick ? multi : undefined} aria-label={label} excludeFromTabOrder={!active}
        onPress={(e) => { if (sel.quick && !e.shiftKey) sel.toggle(key); else if (e.ctrlKey || e.metaKey || e.shiftKey) sel.pick(key, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey }); else onSelect(key, idx); }}
        className={(r) => cell({ isHovered: r.isHovered, isFocusVisible: r.isFocusVisible, isSelected: selected, isMulti: multi, isDone: sent, isMissing: !sent && !unavailable, isEdited: info.overridden, isUnavailable: unavailable, isDim: dim || unavailable })}
      >
        <span style={{ filter: unavailable ? 'grayscale(1)' : undefined, display: 'flex' }}>
          <Sprite sprites={sprites} ids={spriteIds} pokemonId={entry.dex} size={56} />
        </span>
        <span className={nameCls}>{entry.name}</span>
        <span className="go-num">#{pad(entry.dex)}</span>
        <span className={statusCls({ isDone: sent })} aria-hidden="true">{!sent && situation !== 'blocked' && way && <SourceGlyph src={way.src} size={12} />} {text}</span>
        {sel.quick && multi && <span aria-hidden="true" className={corner}><CheckmarkCircle /></span>}
      </AriaButton>
      {!sel.quick && (
        <div className={corner}>
          <Checkbox aria-label={`Marcar ${entry.name} como no HOME`} isSelected={sent} isDisabled={unavailable} onChange={(on) => onToggleSent(entry.dex, on)} excludeFromTabOrder={!active} size="S" />
        </div>
      )}
    </div>
  );
});

type Layout = 'boxes' | 'grid' | 'list';
const STEP = 120;
/** Itens do carrossel; o restante fica no filtro «Agora». */
const STRIP = 30;
const SITUATION: Record<GoSituation, string> = { sent: 'No HOME', missing: 'Falta', unreleased: 'Não lançado no GO', blocked: 'Bloqueado: o GO não transfere esta espécie ao HOME' };
const RELEASE_TEXT = (r: ReleaseInfo) => r.blocked ? 'Bloqueado no GO→HOME' : r.viaEvolution ? 'Não lançado (evolui fora do GO)' : `${r.status === 'unreleased' ? 'Não lançado' : r.status === 'likely' ? 'Provável' : 'Lançado'}${r.overridden ? ' (corrigido)' : ''}`;

/** Grade contínua com renderização progressiva (como a GridView da Origin Living Dex): não monta centenas de células de uma vez. */
function GoGrid({ items, resetKey, children, empty }: { items: readonly GoEntry[]; resetKey: string; children: (e: GoEntry, i: number) => ReactNode; empty: ReactNode }) {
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
  if (items.length === 0) return empty;
  return (
    <div role="grid" data-go-grid="" aria-label={`Grade de espécies (${items.length})`} className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))', gap: 4, paddingY: 4 })}>
      {items.slice(0, shown).map((e, i) => children(e, i))}
      {shown < items.length && <div ref={sentinel} aria-hidden="true" className={style({ gridColumn: '1 / -1', height: 8 })} />}
    </div>
  );
}

/** Lista (TableView do Spectrum 2, virtualizada); a seleção alimenta a mesma edição em massa. */
function GoList({ rows, info, sent, seen, live, pos, sprites, spriteIds, empty, onOpen }: {
  rows: readonly GoEntry[]; info: ReadonlyMap<number, ReleaseInfo>; sent: ReadonlySet<number>; seen: SeenMap; live: ReadonlyMap<number, unknown>; pos: ReadonlyMap<number, number>;
  sprites: Sprites; spriteIds: ReadonlySet<number>; empty: ReactNode; onOpen: (dex: number) => void;
}) {
  const sel = useSelection();
  const items = useMemo(() => rows.map((e) => {
    const s = seen[String(e.dex)];
    const i = pos.get(e.dex) ?? 0;
    return {
      id: String(e.dex), e, release: RELEASE_TEXT(info.get(e.dex)!), home: { sent: 'No HOME', missing: 'Falta', unreleased: '—', blocked: 'Não transfere' }[situationOf(info.get(e.dex)!, sent.has(e.dex))],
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
        <TableBody items={items} dependencies={[items]} renderEmptyState={() => empty}>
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
  const { state, data: cache, at } = go;
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const [view, setView] = useState<View>('missing');
  const [layout, setLayout] = useState<Layout>('grid');
  const [box, setBox] = useState(0);
  const narrow = useMediaQuery('(max-width: 767px)');
  const dock = useMediaQuery('(min-width: 1100px)');
  const mobileToolbar = useContext(MobileToolbar);
  const { prefs } = useApp();
  const [chanceTab, setChanceTab] = useState<'now' | 'soon'>('now');
  const phone = useMediaQuery('(max-width: 599px)');
  const [selected, setSelected] = useState<string | null>(null);
  const [wideCount, setCount] = useState<1 | 2 | 3>(2);
  const count = narrow || (dock && selected !== null) ? 1 : wideCount; // uma caixa no celular ou com o painel lateral aberto
  const [active, setActive] = useState(0);
  const [quick, setQuick] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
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
  const known = hasReleaseData(cache);
  const progress = useMemo(() => goProgress(entries, cache, state, evo), [entries, cache, state, evo]);
  const boxes = useMemo(() => chunkBoxes(entries), [entries]);
  const names = useMemo(() => new Map(entries.map((e) => [e.dex, e.name])), [entries]);
  const searchIndex = useMemo(() => indexDexSearch(entries, (entry) => ({ number: entry.dex, names: [entry.name] })), [entries]);
  const search = useMemo(() => searchDex(searchIndex, deferred), [searchIndex, deferred]);
  // Considera a linha evolutiva: uma aparição de uma pré-evolução compatível vale para a evoluída (ver expandHits).
  const hits = useMemo(() => hitIndex(cache, info, evo), [cache, info, evo]);
  const chancesOf = useMemo(() => opportunities(hits, info, sent), [hits, info, sent]);
  const ways = useMemo(() => new Map([...chancesOf.now, ...chancesOf.soon].map((x) => [x.dex, cellWay(x.way, at, 'debut' in x && x.debut === true)])), [chancesOf, at]);
  const liveSet = useMemo(() => new Set(chancesOf.now.map((x) => x.dex)), [chancesOf]);
  const matches = useCallback((e: GoEntry) => view === 'all' || (view === 'live' ? liveSet.has(e.dex) : situationOf(info.get(e.dex)!, sent.has(e.dex)) === view), [view, info, sent, liveSet]);
  const matching = useMemo(() => (search.active ? search.hits : entries).filter(matches), [search, entries, matches]);
  const matchingDex = useMemo(() => new Set(matching.map((entry) => entry.dex)), [matching]);
  /** Grade e lista removem o que não passa no filtro (as caixas só esmaecem, para manter as posições). */
  const flat = layout === 'boxes' ? entries : matching;
  const order = useMemo(() => flat.map((e) => String(e.dex)), [flat]);
  const pos = useMemo(() => new Map(entries.map((e, i) => [e.dex, i])), [entries]);
  const changeLayout = (l: Layout) => { setLayout(l); setActive(l === 'boxes' ? box * GO_BOX_SIZE : 0); };
  const missing = useMemo(() => new Set(entries.filter((e) => situationOf(info.get(e.dex)!, sent.has(e.dex)) === 'missing').map((e) => e.dex)), [entries, info, sent]);
  // Fora das caixas, o que o filtro esconde sai da seleção: a edição em massa nunca atinge o que não está na tela. A busca não conta, para dar para somar seleções.
  useEffect(() => {
    if (layout === 'boxes') return;
    const visible = new Set(entries.filter(matches).map((e) => String(e.dex)));
    setSelState((s) => { const keep = [...s.keys].filter((k) => visible.has(k)); return keep.length === s.keys.size ? s : replaceKeys(keep); });
  }, [layout, entries, matches]);
  const [notifyOn, setNotifyOn] = useState(notifyEnabled);
  const cacheAt = useRef(at); cacheAt.current = at;
  // Avisos: avaliados quando os dados mudam (abrir a página, atualização diária, início de um evento), não a cada marcação; sem polling nem segundo plano.
  const forNotice = useRef({ hits, info, sent, names }); forNotice.current = { hits, info, sent, names };
  useEffect(() => {
    if (!notifyOn || !go.ready || entries.length === 0 || cache.species.length === 0 || go.busy) return;
    const n = forNotice.current;
    const plan = planNotifications(n.hits, n.info, n.sent, readNotifyMemory(), n.names, cacheAt.current);
    writeNotifyMemory(plan.memory);
    void showNotice(plan.lines);
  }, [notifyOn, go.ready, go.busy, entries.length, cache]);
  const openObtain = useCallback((d: number) => {
    panelTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelected(String(d));
    setPanelRequest((n) => n + 1);
  }, []);
  const onSelect = useCallback((key: string, idx: number) => { setActive(idx); if (!quick) openObtain(Number(key)); }, [quick, openObtain]);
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
    ToastQueue.positive('Notificações ativadas. Os avisos saem com esta tela aberta: ao entrar, na atualização diária e quando um evento começa.');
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
    const r = planGoBulk(go.state, go.data, op, dexes, evo);
    go.act(label, r.state);
    if (r.changed === 0 && r.skipped === 0) { ToastQueue.info('Nada a alterar.'); return; }
    const text = `${label}: ${plural(r.changed, 'espécie alterada', 'espécies alteradas')}${r.skipped ? `, ${plural(r.skipped, 'ignorada', 'ignoradas')} por indisponibilidade` : ''}.`;
    if (r.changed) undoToast(text, () => { go.undo(); }); else ToastQueue.info(text);
  }, [go, evo]);
  /** Posição da célula em foco ao marcar. Se ela sai do filtro, o foco passa para a que ocupou o lugar, em vez de voltar ao início da página. */
  const focusFrom = useRef<string | null>(null);
  useEffect(() => {
    const from = focusFrom.current;
    focusFrom.current = null;
    if (from === null || document.activeElement !== document.body) return;
    const cells = gridsRef.current?.querySelectorAll<HTMLElement>('[data-go-card]');
    const next = cells?.[Math.min(Number(from), cells.length - 1)];
    if (next) { setActive(Number(next.dataset.i)); next.focus({ preventScroll: true }); }
  }, [flat]);
  // Referência estável: marcar uma espécie não pode redesenhar todas as células.
  const goRef = useRef(go); goRef.current = go;
  const onToggleSent = useCallback((dex: number, on: boolean) => {
    const go = goRef.current;
    const r = planGoBulk(go.state, go.data, { kind: 'sent', on }, [dex], evo);
    go.act(on ? 'Marcar no HOME' : 'Desmarcar do HOME', r.state);
    if (r.changed) undoToast(`${names.get(dex) ?? '#' + dex} ${on ? 'no HOME' : 'desmarcado'}.`, () => { goRef.current.undo(); });
    focusFrom.current = document.activeElement?.closest('[role="gridcell"]')?.querySelector<HTMLElement>('[data-go-card]')?.dataset.i ?? null;
  }, [evo, names]);
  const onRelease = useCallback((dex: number, value: GoOverride | null) => {
    const r = planGoBulk(go.state, go.data, { kind: 'release', value }, [dex], evo);
    go.act('Corrigir lançamento', r.state);
    if (r.changed) undoToast(`${names.get(dex) ?? '#' + dex}: ${value === 'released' ? 'marcado como lançado' : value === 'unreleased' ? 'marcado como não lançado' : 'lançamento automático'}.`, () => { go.undo(); });
  }, [go, evo, names]);
  /** Próxima espécie que falta depois da atual, dentro da busca e do filtro em uso; se ali não sobrar nenhuma, em toda a coleção. */
  const nextMissingAfter = (dex: number) => {
    const after = (list: readonly GoEntry[]) => { const left = list.filter((e) => e.dex !== dex && missing.has(e.dex)); return (left.find((e) => e.dex > dex) ?? left[0])?.dex; };
    return after(matching) ?? after(entries);
  };
  /** Busca de números dos faltantes para colar na caixa de busca do GO; sem permissão de área de transferência, mostra o texto para copiar. */
  const copyMissing = async () => {
    const text = goMissingSearch(entries, go.data, go.state, evo);
    if (!text) { ToastQueue.info('Nenhuma espécie faltando.'); return; }
    try { await navigator.clipboard.writeText(text); ToastQueue.positive(`Busca copiada: ${plural(progress.missing, 'espécie faltante', 'espécies faltantes')}. Cole na busca do Pokémon GO.`); }
    catch { window.prompt('Copie a busca do Pokémon GO (Ctrl+C):', text); }
  };
  const bulkKeys = (): number[] => [...selState.keys].map(Number);

  const searchRef = useRef<TextFieldRef>(null);
  useCollectionShortcuts({
    search: () => (phone ? setSearchOpen(true) : searchRef.current?.focus()),
    undo: () => replay(go, 'undo'), redo: () => replay(go, 'redo'),
    selectAll: () => setSelState(replaceKeys(visibleKeys())),
    escape: () => {
      if (selState.keys.size > 0) setSelState(EMPTY_SELECTION); else if (quick) setQuick(false); else if (selected) closeObtain(); else return false;
      return true;
    },
  });
  useEffect(() => { if (layout === 'grid' && active >= flat.length && active !== 0) setActive(0); }, [active, flat.length, layout]);

  if (dataError) return <div role="alert" className={style({ padding: 16 })}>Não foi possível carregar o catálogo: {dataError}</div>;
  if (go.loadError) return <div role="alert" className={style({ padding: 16 })}><InlineAlert variant="negative"><AlertHeading>Não foi possível ler o seu progresso</AlertHeading><AlertContent>Nada foi alterado. {go.loadError} <Button variant="secondary" size="S" onPress={go.retryLoad}>Tentar novamente</Button></AlertContent></InlineAlert></div>;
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
    return <GoCell key={e.dex} entry={e} idx={idx} info={info.get(e.dex)!} sent={sent.has(e.dex)} way={ways.get(e.dex)} seen={state.seen[key]} selected={selected === key} dim={layout === 'boxes' && filtering && !matchingDex.has(e.dex)} active={active === idx}
      sprites={data.sprites} spriteIds={spriteIds} onSelect={onSelect} onToggleSent={onToggleSent} />;
  };
  const { now: nowList, soon: soonList } = chancesOf;
  const selDex = selected !== null && info.has(Number(selected)) ? Number(selected) : null;
  const boxResults = layout === 'boxes' && search.active ? matching.slice(0, 8).map((entry) => {
    const position = pos.get(entry.dex)!;
    return { id: String(entry.dex), name: `${entry.name} #${pad(entry.dex)}`, location: `Caixa ${Math.floor(position / GO_BOX_SIZE) + 1} · vaga ${position % GO_BOX_SIZE + 1}` };
  }) : [];
  const boxItems = boxes.map((b, i) => ({ id: String(i), name: `Caixa ${i + 1} — #${pad(b[0]!.dex)}–#${pad(b.at(-1)!.dex)}` }));
  const nSel = selState.keys.size;
  const searchField = <SearchField ref={searchRef} aria-label="Pesquisar por número ou nome" placeholder={searchHint('Nome, nº ou intervalo')} autoFocus={phone} value={query} onChange={(text) => { setQuery(text); if (layout === 'grid') setActive(0); }} onSubmit={submitSearch} styles={style({ width: { default: 'full', sm: 280 }, maxWidth: 'full' })} />;
  const selectToggle = <SelectToggle value={quick} count={nSel} onChange={(v) => { setSelected(null); setQuick(v); }} />;
  const copyButton = <Button variant="secondary" size="S" isDisabled={progress.missing === 0} onPress={() => void copyMissing()} aria-label={`Copiar a busca dos ${progress.missing} faltantes para colar no GO`}>Copiar busca para o GO</Button>;
  const goNext = (mark: boolean) => {
    if (selDex === null) return;
    const next = nextMissingAfter(selDex);
    if (mark && !sent.has(selDex)) onToggleSent(selDex, true);
    if (next !== undefined) setSelected(String(next)); else closeObtain();
  };
  const canSend = selDex !== null && (sent.has(selDex) || isAvailable(info.get(selDex)!));
  const obtain = (bare: boolean) => selDex !== null && <ObtainPanel panelRef={panelRef} dex={selDex} name={names.get(selDex) ?? `#${selDex}`} info={info.get(selDex)!} data={cache} at={at} hits={hits} evo={evo} names={names}
    sent={sent.has(selDex)} lastSeen={state.seen[String(selDex)]} sprites={data.sprites} spriteIds={spriteIds} onClose={closeObtain} onOpen={(d) => setSelected(String(d))} onToggleSent={onToggleSent} onRelease={onRelease} onNext={goNext} bare={bare} />;
  const counts: Record<View, number | undefined> = { missing: progress.missing, live: cache.sightingsAt ? nowList.length : undefined, sent: progress.sent, all: entries.length, unreleased: progress.unreleased, blocked: progress.blocked };
  /** Espécies que a busca acha fora do filtro atual (ex.: já enviadas quando o filtro é «Faltam»). */
  const elsewhere = search.active && view !== 'all' ? search.hits.length - matching.length : 0;
  const empty = (
    <EmptyState title={search.active ? (elsewhere ? `Nada em “${VIEWS.find((v) => v.id === view)!.name}”` : 'Nenhum resultado') : 'Nada neste filtro'}
      onClear={query && !elsewhere ? () => { setQuery(''); setView('all'); setActive(0); } : undefined}
      action={(elsewhere > 0 || (!search.active && view !== 'all')) && <Button variant="secondary" onPress={() => { setView('all'); setActive(0); }}>{elsewhere ? `Ver os ${elsewhere} em Todos` : 'Ver todos'}</Button>}>
      {search.active ? (elsewhere ? undefined : 'Nenhuma espécie com essa busca.') : view === 'live' ? (cache.sightingsAt ? 'Nenhum faltante em reides, ovos, pesquisas ou eventos agora.' : 'Reides, ovos, pesquisas e eventos ainda não foram lidos.') : undefined}
    </EmptyState>
  );
  const filters = (
    <div className="go-filters">
      <ToggleButtonGroup aria-label="Mostrar" selectionMode="single" disallowEmptySelection selectedKeys={new Set([view])} size="S"
        onSelectionChange={(k) => { setView([...k][0] as View); if (layout === 'grid') setActive(0); }}>
        {VIEWS.map((v) => <ToggleButton key={v.id} id={v.id}>{counts[v.id] === undefined ? v.name : `${v.name} ${num(counts[v.id]!)}`}</ToggleButton>)}
      </ToggleButtonGroup>
    </div>
  );
  const chance = (d: number, w: Way, debut = false) => { const when = w.start && Date.parse(w.start) > at.getTime() ? whenText(w.start, at) : ''; return (
    <AriaButton key={d} className="go-chance" onPress={() => openObtain(d)} aria-label={`${names.get(d) ?? '#' + d}: ${debut ? 'estreia no GO, ' : ''}${w.label}${w.direct ? '' : `, evoluindo ${w.via.map((v) => names.get(v.dex) ?? '#' + v.dex).join(' ou ')}`}${when ? `, ${when}` : w.end ? `, até ${whenText(w.end, at)}` : ''}. Ver como obter`}>
      <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={d} size={40} />
      <span><b>{names.get(d) ?? `#${d}`}</b><small><SourceGlyph src={w.src} size={12} /> {[when, debut ? 'Estreia' : '', w.label, w.direct ? '' : `evolua ${names.get(w.via[0]!.dex) ?? '#' + w.via[0]!.dex}`, !when && w.end ? `até ${whenText(w.end, at)}` : ''].filter(Boolean).join(' · ')}</small></span>
    </AriaButton>
  ); };
  /** Um carrossel só: o que dá para pegar agora ou o que chega em breve. */
  const chances = chanceTab === 'soon' && soonList.length || !nowList.length ? 'soon' : 'now';
  const strip = nowList.length + soonList.length > 0 && <section aria-label="Oportunidades do que falta" className="go-chances">
    <SegmentedControl aria-label="Quando" selectedKey={chances} onSelectionChange={(k) => setChanceTab(k as 'now' | 'soon')}>
      <SegmentedControlItem id="now" isDisabled={!nowList.length}>{`Agora (${nowList.length})`}</SegmentedControlItem>
      <SegmentedControlItem id="soon" isDisabled={!soonList.length}>{`Em breve (${soonList.length})`}</SegmentedControlItem>
    </SegmentedControl>
    <div className="go-scroll" key={chances}>{chances === 'now'
      ? <>{nowList.slice(0, STRIP).map((x) => chance(x.dex, x.way))}{nowList.length > STRIP && <Button variant="secondary" size="S" onPress={() => { setView('live'); setActive(0); }}>{`Ver os ${nowList.length}`}</Button>}</>
      : soonList.map((x) => chance(x.dex, x.way, x.debut))}</div>
  </section>;
  const showStrip = !search.active && view === 'missing' && nSel === 0 && !quick;
  const advice = prefs.assistant === false || !known || !cache.sightingsAt ? null : goMessage({ available: progress.available, missing: progress.missing, now: nowList.length, soon: soonList.length });

  return (
    <SelectionContext.Provider value={selApi}>
      <div data-collection-layout="" className={style({ display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 12, minWidth: 0 })}>
        <CollectionHeader title="Pokémon GO Living Dex" label="No HOME" done={progress.sent} total={progress.available} history={go}
          status={!phone && `${layout === 'boxes' ? `${total} caixas · ${num(entries.length)} espécies` : `${num(flat.length)} de ${num(entries.length)} espécies`} · ${num(progress.missing)} faltantes`}
          beside={phone && query && <ActionButton size="S" aria-label={'Limpar busca: ' + query} onPress={() => setQuery('')}>{`${query} ×`}</ActionButton>}>
          {!phone && copyButton}
        </CollectionHeader>
        {!phone && <>
          <div role="search" aria-label="Buscar na Pokémon GO Living Dex" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' })}>
            {searchField}
            <SegmentedControl aria-label="Modo de visualização" selectedKey={layout} onSelectionChange={(k) => changeLayout(k as Layout)}>
              <SegmentedControlItem id="boxes"><Archive /><Text>Caixas</Text></SegmentedControlItem>
              <SegmentedControlItem id="grid"><ViewGrid /><Text>Grade</Text></SegmentedControlItem>
              <SegmentedControlItem id="list"><ViewList /><Text>Lista</Text></SegmentedControlItem>
            </SegmentedControl>
            {selectToggle}
          </div>
        </>}
        <div className="go-split" data-docked={dock && selDex !== null ? '' : undefined}>
        <div className="go-main">
        {filters}

        {!known && !go.busy && (
          <InlineAlert variant="notice"><AlertHeading>Sem dados do Pokémon GO</AlertHeading><AlertContent>Ainda não dá para saber o que já foi lançado. O que você marcou continua salvo. <Button variant="secondary" size="S" onPress={() => void go.refresh(true)}>Atualizar dados</Button></AlertContent></InlineAlert>
        )}
        {go.saveError && <div role="alert" className={style({ color: 'negative', font: 'body-sm' })}>Não foi possível salvar: {go.saveError}</div>}
        {go.problems.length > 0 && known && (
          <div role="status" className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, font: 'body-sm', padding: 8, borderRadius: 'default', backgroundColor: 'notice-subtle' })}>
            <AlertTriangle aria-hidden="true" />
            <span className={style({ flexGrow: 1, flexBasis: 160, minWidth: 0 })}><strong>Não atualizou:</strong> {go.problems.join(', ')}. Os dados já lidos continuam aqui.</span>
            <ActionButton size="S" isPending={go.busy} onPress={() => void go.refresh(true)}>Tentar novamente</ActionButton>
          </div>
        )}
        {go.busy && !cache.sightingsAt && <div role="status" className={style({ font: 'body-sm', color: 'neutral-subdued' })}>Lendo reides, ovos, pesquisas e eventos…</div>}
        {showStrip && (advice ? <GuideCard guide={GUIDES.willow} extra={strip}>{advice}</GuideCard> : strip)}

        {(layout === 'boxes' || quick || nSel > 0) && <div role="group" aria-label={layout === 'boxes' ? 'Navegação entre caixas' : 'Ações da lista'} className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' })}>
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
        </div>}

        {layout === 'boxes' && filtering && <BoxSearchResults results={boxResults} count={matching.length} onLocate={locate} />}

        {narrow || !dock ? <DialogContainer onDismiss={closeObtain}>
          {selDex !== null && <FullscreenDialog variant="fullscreenTakeover">
            <Heading slot="title">{names.get(selDex) ?? `#${selDex}`}</Heading>
            <Content>{obtain(true)}</Content>
            <ButtonGroup>
              <Button variant="secondary" onPress={closeObtain}>Voltar</Button>
              <Button variant="secondary" onPress={() => goNext(false)}>{sent.has(selDex) ? 'Próximo faltante' : 'Pular'}</Button>
              {sent.has(selDex)
                ? <Button variant="secondary" onPress={() => onToggleSent(selDex, false)}>Desmarcar</Button>
                : <Button variant="accent" isDisabled={!canSend} onPress={() => goNext(true)}>Enviei! Próximo</Button>}
            </ButtonGroup>
          </FullscreenDialog>}
        </DialogContainer> : null}
        {layout === 'list' && <GoList rows={flat} info={info} sent={sent} seen={state.seen} live={hits.now} pos={pos} sprites={data.sprites} spriteIds={spriteIds} empty={empty} onOpen={openObtain} />}
        {layout === 'grid' && (
          <div ref={gridsRef} onKeyDown={onKey} onMouseDownCapture={(ev) => { if (ev.button === 0 && ev.shiftKey) ev.preventDefault(); }} style={{ userSelect: 'none' }}>
            <GoGrid items={flat} resetKey={`${layout}|${deferred}|${view}`} empty={empty}>{(e, i) => renderCell(e, i)}</GoGrid>
          </div>
        )}
        {layout === 'boxes' && <section aria-label="Caixas" ref={gridsRef} data-go-entries=""
          onMouseDownCapture={(ev) => { if (ev.button === 0 && ev.shiftKey) ev.preventDefault(); }}
          style={{ display: 'grid', gap: 12, gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`, userSelect: 'none' }}>
          {shown.map((b, bi) => {
            const bIndex = current + bi;
            const done = b.filter((e) => sent.has(e.dex)).length;
            const avail = b.filter((e) => sent.has(e.dex) || missing.has(e.dex)).length;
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
        <Disclosure>
          <DisclosureTitle>Ajuda, avisos e dados</DisclosureTitle>
          <DisclosurePanel>
            <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 })}>
              <Switch isSelected={notifyOn} onChange={() => void toggleNotify()}>Avisar quando um faltante aparecer (com esta tela aberta)</Switch>
              <Button variant="secondary" size="S" isPending={go.busy} onPress={() => void go.refresh(true)}><Refresh /> Atualizar dados</Button>
              <span className={MUTED}>{cache.sightingsAt ? `Atualizado em ${fmtDateTime(cache.sightingsAt)}` : 'Sem atualização'}</span>
            </div>
            <ul className={style({ paddingStart: 20, font: 'body-sm' })}>
              <li>Cinza: ainda não lançado ou não vai do GO para o HOME. Contorno laranja: lançamento corrigido por você.</li>
              <li>«evolui fora»: não lançado, mas a pré-evolução pode ser enviada e evoluída em outro jogo.</li>
              <li>«Agora» e «Em breve» mostram só o que falta para você, no horário do seu aparelho. Pokémon com fantasia não contam; Shadow conta, mas precisa ser purificado.</li>
              <li>Pesquisa de campo dá só uma das recompensas possíveis da tarefa. A fonte publica as tarefas em inglês e não informa até quando valem.</li>
              <li>Lançamento errado? Abra a espécie e use «Já saiu no GO», ou selecione várias e corrija em massa.</li>
              <li>{narrow ? 'Toque longo abre as ações.' : 'Botão direito abre as ações · Ctrl/Cmd+clique alterna · Shift+clique seleciona intervalo · Ctrl/Cmd+A seleciona o visível · Ctrl/Cmd+Z desfaz.'}</li>
            </ul>
            <p className={style({ font: 'body-sm' })}><strong>Não vão para o HOME:</strong> {Object.keys(GO_HOME_BLOCKED).map((d) => names.get(Number(d)) ?? '#' + d).join(', ')}.</p>
            <ul className={style({ paddingStart: 20, font: 'body-sm' })}>{GO_HOME_NOTES.map((n) => <li key={n}>{n}</li>)}</ul>
            <p className={style({ margin: 0, font: 'detail-sm', color: 'neutral-subdued' })}>Dados: pokemon-go-api, pvpoke (MIT), pogoapi.net, ScrapedDuck (LeekDuck), ajuda oficial do Pokémon GO e Serebii (transferências, 30/12/2026). Lançamento e aparições podem estar incompletos.</p>
          </DisclosurePanel>
        </Disclosure>
        </div>
        {dock && selDex !== null && <aside className="go-side">{obtain(false)}</aside>}
        </div>
        {nSel > 0 && (
          <div className={style({ position: 'sticky', bottom: 0, zIndex: 2, display: 'flex', flexDirection: 'column', gap: 4, paddingY: 4, backgroundColor: 'base' }) + ' page-sticky'}>
        {nSel > 0 && (
          <div role="toolbar" aria-label="Edição em massa" className={bulkRow}>
            <strong role="status" aria-live="polite">{plural(nSel, 'selecionado', 'selecionados')}</strong>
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
        <div role="group" aria-label="Controles da coleção" className={style({ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 4, paddingY: 4 })}>
          <Picker aria-label="Modo de visualização" selectedKey={layout} onSelectionChange={(k) => changeLayout(String(k) as Layout)} styles={style({ width: 96 })}>
            <PickerItem id="boxes">Caixas</PickerItem><PickerItem id="grid">Grade</PickerItem><PickerItem id="list">Lista</PickerItem>
          </Picker>
          <DialogTrigger isOpen={searchOpen} onOpenChange={setSearchOpen}>
            <ActionButton aria-label={query ? 'Buscar Pokémon. Busca atual: ' + query : 'Buscar Pokémon'}><Search /></ActionButton>
            <Popover placement="top" size="S"><div className={style({ padding: 12 })}>{searchField}</div></Popover>
          </DialogTrigger>
          <ActionButton isDisabled={progress.missing === 0} onPress={() => void copyMissing()} aria-label={`Copiar busca dos faltantes (${progress.missing})`}><Copy /></ActionButton>
          {selectToggle}
        </div>, mobileToolbar)}
    </SelectionContext.Provider>
  );
}
