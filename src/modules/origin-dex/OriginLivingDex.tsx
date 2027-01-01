import { num, plural } from '../../domain/text';
import { useDetailLayout } from '../../app/useDetailLayout';
import { editionItem } from '../../ui/Edition';
import { buildFamilies, familyGeneration } from '../../domain/families';
import { FamilyContext } from './family-context';
import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import type { TextFieldRef } from '@react-spectrum/s2/TextField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SegmentedControl, SegmentedControlItem, Text } from '@react-spectrum/s2/SegmentedControl';
import Archive from '@react-spectrum/s2/icons/Archive';
import UserGroup from '@react-spectrum/s2/icons/UserGroup';
import Filter from '@react-spectrum/s2/icons/Filter';
import ViewGrid from '@react-spectrum/s2/icons/ViewGrid';
import ViewList from '@react-spectrum/s2/icons/ViewList';
import Location from '@react-spectrum/s2/icons/Location';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Switch } from '@react-spectrum/s2/Switch';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { Popover } from '@react-spectrum/s2/Popover';
import { DialogContainer, DialogTrigger, Dialog, Heading, Footer, Content as DialogContent } from '@react-spectrum/s2/Dialog';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { Button } from '@react-spectrum/s2/Button';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { FullscreenDialog, Content } from '@react-spectrum/s2/FullscreenDialog';
import { ButtonGroup } from '@react-spectrum/s2/ButtonGroup';
import Close from '@react-spectrum/s2/icons/Close';
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import Search from '@react-spectrum/s2/icons/Search';
import { createPortal } from 'react-dom';
import { useContext } from 'react';
import { MobileToolbar, useApp, type DexFilters } from '../../app/context';
import { useMediaQuery } from '../../app/routes';
import { useBootstrap, useLayout } from '../../app/useCatalog';
import { useBoxLayout } from '../../app/useBoxLayout';
import { PRESET_LABEL, fromLayout, presetData, type PresetId } from '../../domain/box-layouts';
import { useProgressVersion } from '../../app/hooks';
import { Loading } from '../../app/App';
import { REGIONS } from '../../catalog/boxspec';
import { dexTarget } from '../../domain/dex-target';
import { entryOrigin } from '../../domain/entry-origin';
import { MARKS } from '../../domain/origin-marks';
import { ORIGIN_GROUPS } from '../../domain/origin-equivalence';
import { applicableProfiles } from '../../progress/trainer-profiles';
import { Link } from '@react-spectrum/s2/Link';
import { DEFAULT_FILTERS } from '../../app/context';
import { AfterMarkContext, PreferredContext, SelectionContext, type SelectionApi } from './knowledge';
import { EMPTY_SELECTION, boxKeys, addKeys, applyPick, extendTo, replaceKeys, selectionOrder, toggleKey, type SelState } from '../../domain/selection';
import './entry-selection.css';
import { ToastQueue } from '../../app/toasts';
import { ActiveFilters, CollectionHeader, EmptyState, MissingToggle, SelectToggle, filtersLabel, historyOf, replay, type FilterTag } from '../../ui/Collection';
import { isEditable, searchHint } from '../../ui/shortcuts';
import { indexBoxEntries, locationText, primaryLocation, type BoxEntry } from '../../domain/boxes';
import { dexShortcuts, indexDexSearch, searchDex } from '../../domain/dex-search';
import { detailNeighbors } from '../../domain/detail-navigation';
import { FOCUS, inFocus, isFocus, pairedKeys, type FocusId } from '../../domain/dex-focus';
import { groupEntries, sortEntries, type DexSort, type GridGroup, type OrderContext } from '../../domain/dex-order';
import { obtainedToday } from '../../app/today-count';
import { rememberEntry } from '../../app/recent-entries';
import { loadOrigins, loadSpeciesDetail } from '../../data/catalog';
import { areaId, areaMemory } from './area-memory';
import FocusBar from './FocusBar';
import { BoxSearchResults } from '../../ui/BoxSearchResults';
import { GOAL_STATE_ORDER, STATE_LABEL, isObtainedState, originVersionIdentifier } from '../../data/origins-view';
import type { GoalState } from '../../progress/schema';
import { BoxesView } from './BoxesView';
import { SHORT } from './EntryCell';
import { Sprite } from './Sprite';
import { undoable, useBackToClose, useSwipe } from './mobile';
import './hunt.css';
import { GridView } from './GridView';
import { ListTable } from './ListTable';

// O evento nativo selectstart também cobre a seleção por arraste no navegador.
function guardSelection(section: HTMLElement | null) {
  if (!section) return;
  const guard = (e: Event) => {
    if (e.target instanceof Element && e.target.closest('[role="gridcell"], [data-dex-card]') &&
        !e.target.closest('input, textarea, [contenteditable="true"]')) e.preventDefault();
  };
  section.addEventListener('selectstart', guard);
  return () => section.removeEventListener('selectstart', guard);
}

const SECTION_FIXED = style({ flexGrow: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' });
const SECTION_SCROLL = style({ flexGrow: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflowX: 'hidden', overflowY: 'auto' });
const BoxEditor = lazy(() => import('./BoxEditor'));
const DetailPanel = lazy(() => import('./DetailPanel'));
const FamiliesView = lazy(()=>import('./FamiliesView'));
const AreaPanel = lazy(() => import('./AreaPanel'));
const MissingList = lazy(() => import('./MissingList'));
const ReviewPanel = lazy(() => import('./ReviewDialog'));
const BulkBar = lazy(() => import('./BulkBar'));
const markNames = Object.values(MARKS).map((m) => ({ id: m.id as string, name: m.id === 'none' ? m.name : `${m.short} · ${m.name}` }));
const DESIRED_MARK_ITEMS = [{ id: 'all', name: 'Marca desejada: todas' }, ...markNames];
const OBTAINED_MARK_ITEMS = [{ id: 'all', name: 'Marca obtida: todas' }, ...markNames];
/** As palavras dos botões de etapa da ficha. */
const STAGE: Partial<Record<GoalState, string>> = { pending: 'falta', planned: 'caçando', obtained: 'obtido', registration_confirmed: 'no HOME' };
const OPEN_KEY = 'pbl-dex-open';
/** A ficha aberta só volta quando a página foi recarregada; entrar na Dex por um link começa sem ficha. */
let reopen = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';
const withMissing = (name: string, n: number | undefined) => (n === undefined ? name : n > 0 ? `${name} · ${n === 1 ? 'falta' : 'faltam'} ${n}` : `${name} · ✓`);
const REGION_ITEMS = [{ id: 'all', name: 'Região: todas' }, ...REGIONS.map((r) => ({ id: r.id as string, name: r.name })), { id: 'unknown', name: 'Unknown Origin' }];

const sheetBar = style({ backgroundColor: 'layer-2' });

export default function OriginLivingDex() {
  const { store, prefs, setPref, methodPrefs, profiles } = useApp();
  const [areaResults, setAreaResults] = useState<BoxEntry[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [missingList, setMissingList] = useState<BoxEntry[] | null>(null);
  const [sort, setSort] = useState<DexSort | null>(null);
  const [trail, setTrail] = useState<string[]>([]);
  const [areaVisit, setAreaVisit] = useState(0);
  const { data, error, retry } = useBootstrap();
  const { layout: baseLayout, error: layoutError } = useLayout(data);
  const bl = useBoxLayout(baseLayout);
  const layout = bl.layout;
  const [editing, setEditing] = useState(false);
  const wide = useDetailLayout(400);
  const narrow = useMediaQuery('(max-width: 599px)');
  const version = useProgressVersion();
  const [query, setQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const mobileToolbar = useContext(MobileToolbar);
  const [mobileControls, setMobileControls] = useState<HTMLDivElement | null>(null);
  const [mobileBoxActions, setMobileBoxActions] = useState<HTMLDivElement | null>(null);
  const [quick, setQuick] = useState(false);
  const [focusMode, setFocusModeState] = useState(() => { try { return localStorage.getItem('pbl-dex-focus') === '1'; } catch { return false; } });
  const setFocusMode = useCallback((next: boolean | ((v: boolean) => boolean)) => setFocusModeState((v) => {
    const value = typeof next === 'function' ? next(v) : next;
    try { localStorage.setItem('pbl-dex-focus', value ? '1' : '0'); } catch { /* armazenamento indisponível */ }
    return value;
  }), []);
  const asideRef = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const previousDetailOrder = useRef<readonly string[]>([]);
  const [focusRequest, setFocusRequest] = useState<{ key: string } | null>(null);
  const searchField = useRef<TextFieldRef>(null);
  const entriesSection = useRef<HTMLElement>(null);
  const detailsTrigger = useRef<HTMLElement | null>(null);
  const focusGrid = useRef(false);
  const deferred = useDeferredValue(query);
  const f = { ...DEFAULT_FILTERS, ...prefs.filters };
  const setFilter = (patch: Partial<DexFilters>) => setPref('filters', { ...f, ...patch });
  const view = prefs.view;
  const attachEntries = useCallback((section: HTMLElement | null) => {
    entriesSection.current = section;
    const cleanup = guardSelection(section);
    return () => { cleanup?.(); entriesSection.current = null; };
  }, []);
  useLayoutEffect(() => {
    if (view === 'grid' && focusGrid.current) {
      focusGrid.current = false;
      entriesSection.current?.focus();
    }
  }, [view]);
  const updateQuery = (text: string) => {
    setQuery(text);
    if (entriesSection.current) entriesSection.current.scrollTop = 0;
  };

  const spriteIds = useMemo(() => new Set(data?.sprites.defaultFront ?? []), [data]);
  const speciesById = useMemo(() => new Map((data?.species ?? []).map((s) => [s.id, s])), [data]);
  const regionOfKey = useMemo(() => {
    const m = new Map<string, string>();
    if (layout) for (const [k, locs] of layout.locations) m.set(k, layout.boxes[(locs.find((l) => !l.alias) ?? locs[0]!).boxIndex]!.region);
    return m;
  }, [layout]);
  /** Entradas únicas (sem aliases) na ordem das caixas. */
  const preferred = useMemo(() => layout ? Object.fromEntries([...layout.entries.values()].map(e => [e.key, dexTarget(e)])) : null, [layout]);
  const ordered = useMemo(() => (layout ? [...layout.entries.values()].sort((a, b) => layout.locations.get(a.key)![0]!.boxIndex - layout.locations.get(b.key)![0]!.boxIndex || layout.locations.get(a.key)![0]!.slot - layout.locations.get(b.key)![0]!.slot) : []), [layout]);

  const familyIndex=useMemo(()=>buildFamilies(data?.species ?? [],ordered,
    k=>isObtainedState(store.stateOf(k)), k=>store.get(k)?.desiredOriginId),[data,ordered,store,version]);
  const focus: FocusId | null = isFocus(f.focus) ? f.focus : null;
  const paired = useMemo(() => pairedKeys(ordered), [ordered]);
  const focusContext = useMemo(() => ({ state: store.stateOf, families: familyIndex, paired,
    origin: (key: string) => { const g = store.get(key); return (g && isObtainedState(g.state) && g.obtainedOriginId) || g?.desiredOriginId || (preferred?.[key] ?? null); },
  }), [store, familyIndex, paired, preferred]);
  /** Sem recorte ligado, uma marcação não refaz a lista inteira. */
  const activeFocus = focus ? focusContext : null;
  const stateKey = f.state || f.onlyMissing || f.desiredMark || f.obtainedMark || f.desiredGroup ? version : 0;
  /** Recorte da coleção (o que conta no progresso): sem “somente faltantes” e sem etapa, que escondem os obtidos. */
  /** Filtros de geração/região/estado/faltantes. Em Boxes só esmaecem; em Grade/Lista removem. Nunca alteram posições. */
  const originOf = useCallback((key: string) => entryOrigin(store.get(key), preferred?.[key] ?? null, methodPrefs.equivalences), [store, preferred, methodPrefs.equivalences]);
  const inScope = useCallback((e: BoxEntry) => {
    const sp = speciesById.get(e.speciesId);
    if (f.speciesOnly && e.kind !== 'species') return false;
    if (f.generation !== null && (view==='families' && sp ? familyGeneration(e,sp.generationId) : sp?.generationId) !== f.generation) return false;
    if (f.region !== null && regionOfKey.get(e.key) !== f.region) return false;
    if (f.desiredGroup && entryOrigin(store.get(e.key), preferred?.[e.key] ?? null, methodPrefs.equivalences).desiredGroup !== f.desiredGroup) return false;
    if (f.desiredMark || f.obtainedMark) {
      const o = entryOrigin(store.get(e.key), preferred?.[e.key] ?? null, methodPrefs.equivalences);
      if (f.desiredMark && o.desiredMark !== f.desiredMark) return false;
      if (f.obtainedMark && o.obtainedMark !== f.obtainedMark) return false;
    }
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, f.speciesOnly, f.generation, f.region, f.desiredMark, f.obtainedMark, f.desiredGroup, speciesById, regionOfKey, store, stateKey, preferred, methodPrefs.equivalences]);
  const matches = useCallback((e: BoxEntry) => {
    if (!inScope(e)) return false;
    const st = store.stateOf(e.key);
    if (focus && activeFocus && !inFocus(focus, e, activeFocus)) return false;
    return (f.state === null || st === f.state) && !(f.onlyMissing && focus !== 'home' && focus !== 'bank' && isObtainedState(st));
  }, [inScope, store, f.state, f.onlyMissing, focus, activeFocus]);
  const focusCounts = useMemo(() => Object.fromEntries(FOCUS.map((x) => [x.id, ordered.reduce((n, e) => n + (inScope(e) && inFocus(x.id, e, focusContext) ? 1 : 0), 0)])) as Record<FocusId, number>, [ordered, inScope, focusContext]);
  /** Quanto falta por geração e por região, para os próprios filtros dizerem onde ir. */
  const missingBy = useMemo(() => {
    const generation = new Map<number, number>(), region = new Map<string, number>();
    for (const e of ordered) {
      if (f.speciesOnly && e.kind !== 'species') continue;
      const n = isObtainedState(store.stateOf(e.key)) ? 0 : 1, g = speciesById.get(e.speciesId)?.generationId, r = regionOfKey.get(e.key);
      if (g) generation.set(g, (generation.get(g) ?? 0) + n);
      if (r) region.set(r, (region.get(r) ?? 0) + n);
    }
    return { generation, region };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ordered, store, version, speciesById, regionOfKey, f.speciesOnly]);

  /** Faltantes por origem desejada: responde “qual jogo abrir agora?”. */
  const originItems = useMemo(() => {
    const missing = new Map<string, number>();
    for (const e of ordered) {
      if (f.speciesOnly && e.kind !== 'species') continue;
      const group = entryOrigin(store.get(e.key), preferred?.[e.key] ?? null, methodPrefs.equivalences).desiredGroup;
      if (group) missing.set(group, (missing.get(group) ?? 0) + (isObtainedState(store.stateOf(e.key)) ? 0 : 1));
    }
    return [{ id: 'all', name: 'Origem: todas' }, ...ORIGIN_GROUPS.filter((g) => missing.has(g.id) || g.id === f.desiredGroup)
      .map((g) => ({ id: g.id, name: `${g.label} · ${missing.get(g.id) ?? 0} ${missing.get(g.id) === 1 ? 'falta' : 'faltam'}` }))];
  }, [ordered, store, version, preferred, methodPrefs.equivalences, f.speciesOnly, f.desiredGroup]);

  const searchIndex = useMemo(() => indexBoxEntries(ordered), [ordered]);
  const search = useMemo(() => searchDex(searchIndex, deferred), [searchIndex, deferred]);
  const eligible = useMemo(() => ordered.filter(matches), [ordered, matches]);
  const visible = useMemo(() => new Set(eligible.map((e) => e.key)), [eligible]);
  const matching = useMemo(() => search.active ? search.hits.filter((e) => visible.has(e.key)) : eligible, [search, visible, eligible]);
  const matchingKeys = useMemo(() => new Set(matching.map((e) => e.key)), [matching]);
  const highlight = useCallback((entry: BoxEntry) => matchingKeys.has(entry.key), [matchingKeys]);
  const orderContext = useMemo<OrderContext | null>(() => layout && ({ layout, state: store.stateOf, desired: (k) => originOf(k).desired, obtained: (k) => originOf(k).obtained }), [layout, store, originOf]);
  const familyView=useMemo(()=>{
    if(view!=='families') return {families:[],visible:new Set<string>(),flat:matching};
    const titleHits = new Set(search.active ? searchDex(indexDexSearch(familyIndex.families, (fam) => ({ number: -1, names: [fam.title] })), deferred).hits : []);
    const memberRanks = new Map(search.hits.map((entry, i) => [entry.key, i]));
    const families = familyIndex.families.filter((fam) => (!search.active || titleHits.has(fam) || fam.members.some((m) => memberRanks.has(m.entry.key))) && fam.members.some((m) => visible.has(m.entry.key)));
    if (search.active) {
      const otherRank = search.hits.length;
      const ranks = new Map(families.map((fam) => [fam, fam.members.reduce((rank, m) => Math.min(rank, memberRanks.get(m.entry.key) ?? otherRank), otherRank)]));
      families.sort((a, b) => ranks.get(a)! - ranks.get(b)!);
    }
    const flat=families.flatMap(fam=>fam.plans.flatMap(p=>p.members.map(m=>m.entry).filter(e=>visible.has(e.key))));
    return {families,flat,visible};
  },[view,matching,familyIndex,search,deferred,visible]);
  const scope = useMemo(() => (view !== 'boxes' && search.active ? search.hits : ordered).filter(inScope), [view, search, ordered, inScope]);
  const gridGroup: GridGroup = prefs.gridGroup ?? 'none';
  const sections = useMemo(() => view === 'grid' && orderContext ? groupEntries(matching, scope, gridGroup, orderContext, (k) => isObtainedState(store.stateOf(k))) : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, matching, scope, gridGroup, orderContext, store, version]);
  const listed = useMemo(() => view === 'list' && orderContext ? sortEntries(matching, sort, orderContext) : matching, [view, matching, sort, orderContext]);
  const flat = useMemo(() => view === 'areas' ? areaResults : view === 'families' ? familyView.flat : view === 'grid' ? sections.flatMap((s) => s.entries) : listed, [view, areaResults, familyView, sections, listed]);
  const detailOrder = useMemo(() => [...new Set(flat.map((entry) => entry.key))], [flat]);
  const neighbors = detailNeighbors(detailOrder, selected, previousDetailOrder.current, (key) => !isObtainedState(store.stateOf(key)));
  useLayoutEffect(() => {
    if (selected === null || neighbors.index >= 0) previousDetailOrder.current = detailOrder;
  }, [detailOrder, neighbors.index, selected]);
  const doneInView = useMemo(() => scope.reduce((n, e) => n + (isObtainedState(store.stateOf(e.key)) ? 1 : 0), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scope, store, version]);

  const [selState, setSelState] = useState<SelState>(EMPTY_SELECTION);
  const order = useMemo(() => view==='families' || view === 'areas' ? flat.map(e=>e.key) : (layout ? selectionOrder(layout) : []), [layout,view,flat]);
  const selApi = useMemo<SelectionApi>(() => ({
    quick, keys: selState.keys,
    pick: (k, m) => setSelState((s) => applyPick(s, order, k, m)),
    toggle: (k) => setSelState((s) => toggleKey(s, k)),
    extend: (from, to) => setSelState((s) => extendTo(s, order, from, to)),
    replace: (ks) => setSelState(replaceKeys(ks)),
    add: (ks) => setSelState((s) => addKeys(s, ks)),
    clear: () => setSelState(EMPTY_SELECTION),
  }), [selState, order, quick]);
  const onShortcut = (ev: KeyboardEvent) => {
    if (isEditable(ev.target)) return; // nunca em campos editáveis, comboboxes ou diálogos
    const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
    if ((ev.key === '[' || ev.key === ']') && !mod && !ev.altKey && selected) {
      const next = ev.key === ']' ? neighbors.next : neighbors.prev;
      if (next) { ev.preventDefault(); select(next); }
      return;
    }
    // Na lista, as letras pertencem à busca por digitação da própria tabela.
    if (prefs.letterKeys !== false && !mod && !ev.altKey && !ev.shiftKey && !quick && !(ev.target instanceof Element && ev.target.closest('[role="grid"] [role="row"]') && view === 'list')) {
      const focused = ev.target instanceof Element ? ev.target.closest<HTMLElement>('[data-key]')?.dataset.key : undefined;
      const target = selected ?? focused;
      const stage = ({ 1: 'pending', 2: 'planned', 3: 'obtained', 4: 'registration_confirmed' } as Record<string, GoalState>)[ev.key];
      if (target && layout?.entries.has(target) && (k === 'm' || stage)) { ev.preventDefault(); setStage(target, stage ?? (isObtainedState(store.stateOf(target)) ? 'pending' : 'obtained')); return; }
      if (k === 'n' && (neighbors.nextMissing || flat.length)) {
        const next = neighbors.nextMissing ?? flat.find((e) => !isObtainedState(store.stateOf(e.key)))?.key;
        if (next) { ev.preventDefault(); select(next); }
        return;
      }
    }
    if (ev.key === '/' && !mod && !ev.altKey) {
      ev.preventDefault();
      setFocusMode(false);
      if (narrow) setMobileSearchOpen(true);
      else requestAnimationFrame(() => searchField.current?.focus());
      return;
    }
    if (mod && k === 'z' && !ev.shiftKey) { ev.preventDefault(); replay(store, 'undo'); }
    else if ((mod && k === 'y') || (mod && ev.shiftKey && k === 'z')) { ev.preventDefault(); replay(store, 'redo'); }
    else if (mod && k === 'a' && layout) {
      ev.preventDefault();
      const boxes = view === 'boxes' ? layout.boxes.slice(prefs.box, prefs.box + (document.querySelectorAll('[data-box]').length || prefs.boxCount || 1)).flatMap((b) => boxKeys(layout, b.index)) : flat.map((e) => e.key);
      setSelState(replaceKeys(boxes));
    }
    else if (ev.key === 'Escape') { if (selState.keys.size > 0) setSelState(EMPTY_SELECTION); else if (quick) setQuick(false); else if (selected) closeDetails(); }
  };
  // Atalhos globais só enquanto o módulo está montado (listener removido no desmonte); ignorados em campos editáveis.
  const shortcutRef = useRef(onShortcut);
  shortcutRef.current = onShortcut;
  useEffect(() => {
    const h = (ev: KeyboardEvent) => shortcutRef.current(ev);
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, []);
  const select = useCallback((k: string | null) => {
    if (quick) return;
    const target = document.activeElement;
    if (k && target instanceof HTMLElement && entriesSection.current?.contains(target)) detailsTrigger.current = target;
    setTrail([]);
    setSelected(k);
  }, [quick]);
  /** Aberto de dentro de outra ficha: guarda o caminho de volta. */
  const follow = (k: string) => { if (selected && k !== selected) { const path = [...trail, selected].slice(-8); select(k); setTrail(path); } };
  const comeBack = trail.length ? { label: layout?.entries.get(trail.at(-1)!)?.label ?? 'anterior', go: () => { const path = trail.slice(0, -1), key = trail.at(-1)!; select(key); setTrail(path); } } : undefined;
  /** Quantos faltam na caixa do objetivo recém-marcado; a caixa completa tem aviso próprio. */
  const afterMark = useCallback((key: string) => {
    const box = layout && primaryLocation(layout, key)?.boxIndex;
    if (!layout || box === undefined || box === null) return '';
    const left = boxKeys(layout, box).filter((k) => !isObtainedState(store.stateOf(k))).length;
    return left ? ` ${left === 1 ? 'Falta' : 'Faltam'} ${left} em ${layout.boxes[box]!.name}.` : ` ${layout.boxes[box]!.name} completa!`;
  }, [layout, store]);
  function setStage(key: string, next: GoalState) {
    const was = store.stateOf(key), name = layout!.entries.get(key)!.label;
    if (was === next) return;
    if (next === 'pending' && (was === 'transferred' || was === 'registration_confirmed')) { ToastQueue.info(`${name} já está no HOME. Para desmarcar, use a ficha.`); return; }
    const r = store.setState(key, next);
    if (!r.ok) ToastQueue.negative(`Não foi possível salvar: ${r.errors.join('; ')}`);
    else undoable(store, `${name}: ${STAGE[next] ?? STATE_LABEL[next]}.${isObtainedState(next) ? afterMark(key) : ''}`);
  }
  const openArea = (game: string, slug: string | undefined, place: string) => {
    const version = data?.core.versions.find((v) => v.identifier === originVersionIdentifier(game));
    if (!version) return;
    areaMemory.now = { ...areaMemory.now, game: version.id, focus: areaId(slug, place), query: '', region: '', method: '', timeFilter: 'all' };
    setQuery('');
    if (filtering) setPref('filters', DEFAULT_FILTERS);
    setPref('view', 'areas');
    setAreaVisit((n) => n + 1);
    if (!wide) setSelected(null);
  };
  function closeDetails() {
    setSelected(null);
    if (!wide) return;
    if (detailsTrigger.current?.isConnected && entriesSection.current?.contains(detailsTrigger.current)) detailsTrigger.current.focus();
    else searchField.current?.focus();
    detailsTrigger.current = null;
  }
  const pickRef = useRef<(k: string | null) => void>(select);
  pickRef.current = (k) => { if (wide && k !== null && k === selected) closeDetails(); else select(k); };
  /** Clicar de novo na célula aberta fecha o painel. Identidade estável: as células são memorizadas. */
  const pick = useCallback((k: string | null) => pickRef.current(k), []);
  const focusInBox = useCallback((key: string) => setFocusRequest({ key }), []);
  const finishBoxFocus = useCallback((request: { key: string }) => setFocusRequest((current) => current === request ? null : current), []);
  const jumpToBox = (key: string) => { detailsTrigger.current = null; setSelected(null); focusInBox(key); };
  const locate = (key: string) => { setPref('view', 'boxes'); jumpToBox(key); };
  const showInGrid = () => {
    setSelected(null);
    focusGrid.current = true;
    setPref('view', 'grid');
  };
  const submitSearch = (text: string) => {
    const hits = searchDex(searchIndex, text).hits.filter((entry) => visible.has(entry.key));
    // No celular os resultados ficam listados no próprio diálogo; Enter só abre quando há um único.
    if (!hits.length || (!narrow && hits.length !== 1)) return;
    setMobileSearchOpen(false);
    if (view === 'boxes') jumpToBox(hits[0]!.key);
    else { detailsTrigger.current = null; setQuick(false); setSelected(hits[0]!.key); }
  };

  // Ligação vinda de outros módulos (ex.: HOME Challenges): `#/origin-living-dex?open=<chave>` abre a entrada (também com a Dex já aberta).
  useEffect(() => {
    if (!layout) return;
    const apply = () => {
    if (!window.location.hash.startsWith('#/origin-living-dex?')) return;
    const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    const box = params.get('box');
    const at = box ? layout.boxes.findIndex((b) => b.id === box) : -1;
    if (at >= 0) {
      setPref('view', 'boxes');
      setPref('box', at);
      setSelected(null);
      window.history.replaceState(window.history.state, '', '#/origin-living-dex');
      return;
    }
    const generation = Number(params.get('generation'));
    const origin = params.get('origin'), wanted = params.get('focus');
    if (origin || isFocus(wanted) || params.get('state') === 'planned') {
      setPref('filters', { ...DEFAULT_FILTERS, desiredGroup: origin, onlyMissing: !!origin, focus: isFocus(wanted) ? wanted : null, state: params.get('state') === 'planned' ? 'planned' : null });
      setPref('view', 'grid');
      setFocusMode(false);
      window.history.replaceState(window.history.state, '', '#/origin-living-dex');
      return;
    }
    const onlyMissing = params.get('missing') === 'all';
    if (onlyMissing || generation > 0) {
      setPref('filters', { ...DEFAULT_FILTERS, generation: generation || null, onlyMissing, speciesOnly: true });
      setPref('view', 'grid');
      setFocusMode(false);
      window.history.replaceState(window.history.state, '', '#/origin-living-dex');
      return;
    }
    const key = params.get('open');
    if (key) {
      if (layout.entries.has(key)) {
        setPref('view', 'boxes');
        setSelected(key);
        focusInBox(key);
      } else {
        setQuery(key);
        setPref('view', 'grid');
      }
      window.history.replaceState(window.history.state, '', '#/origin-living-dex');
    }
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [layout, setPref, focusInBox, setFocusMode]);

  useBackToClose(narrow && (selected !== null || mobileSearchOpen), () => { setSelected(null); setMobileSearchOpen(false); });
  const swipeEntry = useSwipe((step) => { const next = step > 0 ? neighbors.next : neighbors.prev; if (next) select(next); });

  useEffect(() => { asideRef.current?.scrollTo({ top: 0 }); if (selected) rememberEntry(selected); }, [selected]);
  // Recarregar (inclusive para atualizar o site) devolve a ficha que estava aberta.
  useEffect(() => {
    if (!layout) return;
    if (reopen) {
      reopen = false;
      let saved: string | null = null;
      try { saved = sessionStorage.getItem(OPEN_KEY); } catch { /* sem armazenamento */ }
      if (saved && !selected && layout.entries.has(saved)) { setSelected(saved); return; }
    }
    try { if (selected) sessionStorage.setItem(OPEN_KEY, selected); else sessionStorage.removeItem(OPEN_KEY); } catch { /* sem armazenamento */ }
  }, [layout, selected]);
  // A próxima ficha já vem carregada.
  const ahead = selected ? neighbors.nextMissing ?? neighbors.next : undefined;
  useEffect(() => {
    const next = ahead ? layout?.entries.get(ahead) : undefined;
    if (!next) return;
    const timer = window.setTimeout(() => void Promise.all([loadOrigins(next.speciesIdentifier, next.speciesId), loadSpeciesDetail(next.speciesId)]).catch(() => undefined), 600);
    return () => window.clearTimeout(timer);
  }, [ahead, layout]);

  const fail = error ?? layoutError;
  if (fail) {
    return (
      <div className={style({ padding: 16 })}>
        <InlineAlert variant="negative">
          <AlertHeading>Falha ao carregar os dados</AlertHeading>
          <AlertContent>{fail} <Button variant="secondary" onPress={() => { retry(); window.location.reload(); }}>Tentar novamente</Button></AlertContent>
        </InlineAlert>
      </div>
    );
  }
  if (!data || !layout) return <Loading />;

  const entry = !quick && selected ? layout.entries.get(selected) ?? null : null;
  const species = entry ? speciesById.get(entry.speciesId) ?? null : null;
  const hasPanel = !!(entry && species);
  const generations = data.core.generations;
  const advancedFiltering = !!f.speciesOnly || f.generation !== null || f.region !== null || f.state !== null || f.desiredMark !== null || f.obtainedMark !== null || !!f.desiredGroup || focus !== null;
  const filtering = advancedFiltering || f.onlyMissing;
  const hiddenByFilters = search.active && matching.length === 0 && search.hits.length > 0;
  const filterTags = [
    f.speciesOnly && { label: 'Uma por espécie', clear: { speciesOnly: false } },
    f.generation !== null && { label: `Geração ${f.generation}`, clear: { generation: null } },
    f.region && { label: REGION_ITEMS.find((item) => item.id === f.region)?.name ?? f.region, clear: { region: null } },
    f.desiredGroup && { label: `Origem: ${ORIGIN_GROUPS.find((g) => g.id === f.desiredGroup)?.label ?? f.desiredGroup}`, clear: { desiredGroup: null } },
    focus && { label: FOCUS.find((x) => x.id === focus)!.label, clear: { focus: null } },
    f.state && { label: STATE_LABEL[f.state as GoalState] ?? f.state, clear: { state: null } },
    f.desiredMark && { label: `Desejada: ${DESIRED_MARK_ITEMS.find((item) => item.id === f.desiredMark)?.name ?? f.desiredMark}`, clear: { desiredMark: null } },
    f.obtainedMark && { label: `Obtida: ${OBTAINED_MARK_ITEMS.find((item) => item.id === f.obtainedMark)?.name ?? f.obtainedMark}`, clear: { obtainedMark: null } },
  ];
  const exportScope = view === 'boxes' ? matching : flat;
  const hasMissing = exportScope.some((target) => !isObtainedState(store.stateOf(target.key)));
  const showMissingList = () => {
    const list = [...new Set(exportScope)].filter((target) => !isObtainedState(store.stateOf(target.key)));
    if (list.length) setMissingList(list);
  };
  const boxResults = view === 'boxes' && search.active ? dexShortcuts(matching, (entry) => entry.speciesId).flatMap((entry) => {
    const location = primaryLocation(layout, entry.key);
    return location ? [{ id: entry.key, name: entry.label, location: locationText(location) }] : [];
  }) : [];

  const searchBar = (
  <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingY: 8 })}>
    <Picker aria-label="Filtrar por geração" selectedKey={f.generation === null ? 'all' : String(f.generation)} onSelectionChange={(k) => setFilter({ generation: k === 'all' ? null : Number(k) })} styles={style({ width: { default: 'full', sm: 150 } })}
      items={[{ id: 'all', name: 'Geração: todas' }, ...generations.map((g) => ({ id: String(g.id), name: withMissing(`Geração ${g.id}`, missingBy.generation.get(g.id)) }))]}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
    <Picker aria-label="Filtrar por região" selectedKey={f.region ?? 'all'} onSelectionChange={(k) => setFilter({ region: k === 'all' ? null : String(k) })} styles={style({ width: { default: 'full', sm: 160 } })} items={REGION_ITEMS.map((r) => ({ ...r, name: withMissing(r.name, missingBy.region.get(r.id)) }))}>
      {i => editionItem({ ...i, region: i.id })}
    </Picker>
    <Picker aria-label="Filtrar por marca desejada" selectedKey={f.desiredMark ?? 'all'} onSelectionChange={(k) => setFilter({ desiredMark: k === 'all' ? null : String(k) })} styles={style({ width: { default: 'full', sm: 170 } })} items={DESIRED_MARK_ITEMS}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
    <Picker aria-label="Filtrar por marca obtida" selectedKey={f.obtainedMark ?? 'all'} onSelectionChange={(k) => setFilter({ obtainedMark: k === 'all' ? null : String(k) })} styles={style({ width: { default: 'full', sm: 170 } })} items={OBTAINED_MARK_ITEMS}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
  </div>
  );

  const selectToggle = <SelectToggle value={quick} count={selState.keys.size} onChange={(v) => { setSelected(null); setQuick(v); }} />;
  const missingToggle = <MissingToggle value={f.onlyMissing} onChange={(v) => setFilter({ onlyMissing: v, ...(v && f.state && isObtainedState(f.state as GoalState) ? { state: null } : {}) })} />;
  const stagePicker = (
    <Picker aria-label="Etapa da coleção" size="S" selectedKey={f.state ?? 'all'} onSelectionChange={(k) => {
              const state = k === 'all' ? null : k as GoalState;
              setFilter({ state, ...(state && isObtainedState(state) ? { onlyMissing: false } : {}) });
            }} styles={style({ width: { default: 'full', sm: 152 }, maxWidth: 'full' })}
              items={[{ id: 'all', name: 'Todas as etapas' }, ...GOAL_STATE_ORDER.map((s) => ({ id: s, name: STATE_LABEL[s] }))]}>
              {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
            </Picker>
  );
  const originPicker = (
    <Picker aria-label="Origem desejada" size={narrow ? 'M' : 'S'} selectedKey={f.desiredGroup ?? 'all'} items={originItems}
      onSelectionChange={(k) => setFilter({ desiredGroup: k === 'all' ? null : String(k) })} styles={style({ width: { default: 'full', sm: 160 }, maxWidth: 'full' })}>
      {editionItem}
    </Picker>
  );
  const originGroup = ORIGIN_GROUPS.find((g) => g.id === f.desiredGroup);
  const trainers = originGroup ? applicableProfiles(profiles, originGroup.id) : [];
  const trainerHint = originGroup && originGroup.kind !== 'service' && <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, font: 'body-sm' })}>
    <span>{trainers.length
      ? `OT em ${originGroup.label}: ${trainers.map((t) => t.trainerId ? `${t.name} (ID ${t.trainerId})` : t.name).join(', ')}`
      : `Sem treinador cadastrado para ${originGroup.label}.`}</span>
    <Link href="#/profile">{trainers.length ? 'Editar' : 'Cadastrar OT'}</Link>
  </div>;
  const hunting = ordered.reduce((n, e) => n + (store.stateOf(e.key) === 'planned' ? 1 : 0), 0);
  const huntButton = (hunting > 0 || f.state === 'planned') && <ToggleButton styles={style({ flexShrink: 0 })} size="S" isSelected={f.state === 'planned'}
    onChange={(on) => { setFilter({ state: on ? 'planned' : null, onlyMissing: false }); if (on && view === 'boxes') setPref('view', 'grid'); }}>{narrow ? `Caça (${hunting})` : `Minha caça (${hunting})`}</ToggleButton>;
  const setFocusFilter = (next: FocusId | null) => {
    setFilter({ focus: next, state: null });
    if (next && view === 'boxes') setPref('view', 'grid');
  };
  const focusBar = <FocusBar value={focus} counts={focusCounts} onChange={setFocusFilter} />;
  const gridTools = view === 'grid' && <>
    <Picker aria-label="Separar a grade" size="S" selectedKey={gridGroup} onSelectionChange={(k) => setPref('gridGroup', k as GridGroup)} styles={style({ width: 160 })}>
      <PickerItem id="none">Sem separação</PickerItem><PickerItem id="origin">Por origem</PickerItem><PickerItem id="box">Por caixa</PickerItem>
    </Picker>
    <Picker aria-label="Tamanho da grade" size="S" selectedKey={prefs.gridSize ?? 'M'} onSelectionChange={(k) => setPref('gridSize', k as 'S' | 'M' | 'L')} styles={style({ width: 140 })}>
      <PickerItem id="S">Grade pequena</PickerItem><PickerItem id="M">Grade média</PickerItem><PickerItem id="L">Grade grande</PickerItem>
    </Picker>
  </>;
  const clearCriteria = () => { updateQuery(''); setPref('filters', DEFAULT_FILTERS); searchField.current?.focus(); };
  const tags: FilterTag[] = filterTags.flatMap((tag) => (tag ? [{ label: tag.label, clear: () => { setFilter(tag.clear); if (!narrow) searchField.current?.focus(); } }] : []));
  const activeFilters = <ActiveFilters tags={tags} canClear={!!query || filtering} onClear={clearCriteria} />;
  const emptyState = <EmptyState title="Nenhum resultado" onClear={query || filtering ? clearCriteria : undefined}>Nada corresponde à busca e aos filtros.</EmptyState>;
  const searchAll = hiddenByFilters && <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', font: 'body-sm' })}>
    <span>Há resultados fora dos filtros.</span>
    <ActionButton isQuiet onPress={() => { setPref('filters', DEFAULT_FILTERS); searchField.current?.focus(); }}>Buscar em todos</ActionButton>
  </div>;
  const filterMenu = (
    <DialogTrigger>
      <ActionButton>{!narrow && <Filter />}<Text>{filtersLabel(tags.length + (narrow && f.onlyMissing ? 1 : 0))}</Text></ActionButton>
      <Popover size="L" placement={narrow ? 'top end' : 'bottom start'}>
        <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, padding: 16 })}>
          {narrow && <>
            <h3 className="filter-section">Mostrar</h3>
            {originPicker}
            {trainerHint}
            <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'start' })}><div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8 })}>{missingToggle}{selectToggle}</div>{stagePicker}</div>
            {activeFilters}
            <h3 className="filter-section">O que fazer agora</h3>
            {focusBar}
            <h3 className="filter-section">Refinar</h3>
          </>}
          {searchBar}
          <Switch isSelected={!!f.speciesOnly} onChange={speciesOnly => setFilter({ speciesOnly })}>Uma entrada por espécie</Switch>
          <h3 className="filter-section">{view === 'boxes' ? 'Caixas e listas' : 'Listas'}</h3>
          <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingY: 4 })}>
            {narrow && <ActionButton size="S" onPress={() => setFocusMode(true)}>Ocultar controles</ActionButton>}
            {narrow && gridTools}
            {view === 'boxes' && <>
              <Picker aria-label="Layout das caixas" size="S" selectedKey={bl.setting.active} onSelectionChange={(k) => bl.setSetting({ ...bl.setting, active: String(k) as PresetId })} styles={style({ width: 250, maxWidth: 'full' })}>
                {(['classic', 'optimized', 'national', 'custom'] as PresetId[]).map((id) => <PickerItem key={id} id={id} isDisabled={id === 'custom' && !bl.setting.custom}>{PRESET_LABEL[id]}</PickerItem>)}
              </Picker>
              <ActionButton size="S" isDisabled={!baseLayout} onPress={() => {
                if (!baseLayout) return;
                if (bl.setting.active !== 'custom' || !bl.setting.custom) {
                  const from = bl.setting.active === 'custom' ? 'classic' : bl.setting.active;
                  bl.setSetting({ ...bl.setting, active: 'custom', custom: { ...presetData(from, baseLayout), basedOn: from } });
                }
                setQuick(false);
                setEditing(true);
              }}>Editar caixas</ActionButton>
              <Switch isSelected={prefs.familyCounters !== false} onChange={(v) => setPref('familyCounters', v)}>Contadores de família</Switch>
            </>}
            <ActionButton size="S" onPress={() => setReviewOpen(true)}>{`Revisão de formas (${layout.review.excluded.length + layout.review.unknown.length})`}</ActionButton>
            <ActionButton size="S" isDisabled={!hasMissing} onPress={showMissingList}>Preparar lista de faltantes</ActionButton>
          </div>
        </div>
      </Popover>
    </DialogTrigger>
  );
  const history = historyOf(store);
  const today = obtainedToday(store);
  const viewPicker = (
    <Picker aria-label="Modo de visualização" size="M" menuWidth={168} selectedKey={view} onSelectionChange={(k) => setPref('view', String(k) as typeof view)} styles={style({ width: 96, flexShrink: 0 })}>
      <PickerItem id="boxes">Caixas</PickerItem><PickerItem id="families">Famílias</PickerItem><PickerItem id="grid">Grade</PickerItem><PickerItem id="list">Lista</PickerItem><PickerItem id="areas">Por área</PickerItem>
    </Picker>
  );
  /** Ação principal da ficha no celular, fixa no rodapé. */
  const gotAndNext = () => {
    if (!entry) return;
    if (!isObtainedState(store.stateOf(entry.key))) {
      const r = store.setState(entry.key, 'obtained');
      if (!r.ok) { ToastQueue.negative(`Não foi possível salvar: ${r.errors.join('; ')}`); return; }
      undoable(store, `${entry.label} obtido.${afterMark(entry.key)}`);
    }
    if (neighbors.nextMissing) select(neighbors.nextMissing);
    else setSelected(null);
  };
  const navigation = (
    <div role="group" aria-label="Navegação dos resultados" className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 })}>
      <ActionButton isQuiet aria-label="Entrada anterior" aria-keyshortcuts={wide ? '[' : undefined} isDisabled={!neighbors.prev} onPress={() => neighbors.prev && select(neighbors.prev)}><ChevronLeft /></ActionButton>
      <ActionButton isQuiet aria-label="Próxima entrada" aria-keyshortcuts={wide ? ']' : undefined} isDisabled={!neighbors.next} onPress={() => neighbors.next && select(neighbors.next)}><ChevronRight /></ActionButton>
      <span role="status" className={style({ font: 'detail-sm', color: 'neutral-subdued', flexGrow: 1 })}>
        {wide && entry && <strong>{entry.label} · </strong>}
        {neighbors.index >= 0 ? `${neighbors.index + 1} de ${detailOrder.length}` : `${detailOrder.length} resultados · entrada fora do filtro`}
      </span>
      <ActionButton size="S" isQuiet isDisabled={!neighbors.nextMissing} onPress={() => neighbors.nextMissing && select(neighbors.nextMissing)}>Próx. faltante</ActionButton>
    </div>
  );

  return (
    <FamilyContext.Provider value={familyIndex}>
    <PreferredContext.Provider value={preferred}>
    <SelectionContext.Provider value={selApi}>
    <AfterMarkContext.Provider value={afterMark}>
    <div data-collection-layout="" className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      <CollectionHeader title="Origin Living Dex" label="Obtidos" done={doneInView} total={scope.length} history={history}
        status={!narrow && <>{view === 'boxes' ? `${num(layout.boxes.length)} caixas · ${num(ordered.length)} objetivos` : view === 'families' ? `${plural(familyView.families.length, 'família', 'famílias')} · ${plural(flat.length, 'objetivo', 'objetivos')}` : `${num(flat.length)} de ${num(ordered.length)} objetivos`} · {num(scope.length - doneInView)} faltantes{today > 0 && <strong>{` · hoje: +${num(today)}`}</strong>}</>}
        beside={narrow && <>
            {query && <ActionButton size="S" aria-label={'Limpar busca: ' + query} onPress={() => updateQuery('')} styles={style({ maxWidth: 120 })}><span className={style({ truncate: true })}>{query} ×</span></ActionButton>}
            {!focusMode && originGroup && <ActionButton size="S" aria-label={'Remover origem: ' + originGroup.label} onPress={() => setFilter({ desiredGroup: null })} styles={style({ maxWidth: 120 })}><span className={style({ truncate: true })}>{originGroup.label} ×</span></ActionButton>}
            {!focusMode && huntButton}
        </>}>
        {!narrow && <ActionButton size="S" isQuiet aria-expanded={!focusMode} onPress={() => setFocusMode((v) => !v)}>{focusMode ? 'Mostrar controles' : 'Ocultar controles'}</ActionButton>}
      </CollectionHeader>
      {!narrow && editing && view === 'boxes' && (
        <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingTop: 4 })}>
        <SegmentedControl aria-label="Modo de visualização" isJustified={narrow} styles={style({ width: { default: 'full', sm: 'auto' } })} selectedKey={view} onSelectionChange={(k) => setPref('view', k as typeof prefs.view)}>
          <SegmentedControlItem id="boxes"><Archive /><Text>Caixas</Text></SegmentedControlItem>
          <SegmentedControlItem id="families"><UserGroup /><Text>Famílias</Text></SegmentedControlItem>
          <SegmentedControlItem id="grid"><ViewGrid /><Text>Grade</Text></SegmentedControlItem>
          <SegmentedControlItem id="list"><ViewList /><Text>Lista</Text></SegmentedControlItem>
              <SegmentedControlItem id="areas"><Location /><Text>Por área</Text></SegmentedControlItem>
        </SegmentedControl>
        </div>
      )}
      {!narrow && !focusMode && !(editing && view === 'boxes') && (
        <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, paddingY: 4 })}>
          <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 })}>
            <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 })}>
            <SegmentedControl aria-label="Modo de visualização" selectedKey={view} onSelectionChange={(k) => setPref('view', k as typeof prefs.view)}>
              <SegmentedControlItem id="boxes"><Archive /><Text>Caixas</Text></SegmentedControlItem>
              <SegmentedControlItem id="families"><UserGroup /><Text>Famílias</Text></SegmentedControlItem>
              <SegmentedControlItem id="grid"><ViewGrid /><Text>Grade</Text></SegmentedControlItem>
              <SegmentedControlItem id="list"><ViewList /><Text>Lista</Text></SegmentedControlItem>
              <SegmentedControlItem id="areas"><Location /><Text>Por área</Text></SegmentedControlItem>
            </SegmentedControl>
            {selectToggle}
            </div>
          <div role="search" aria-label="Buscar na Origin Living Dex" className={'search-wide ' + style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', flexGrow: 1, flexBasis: 0 })}>
            <SearchField ref={searchField} aria-label="Pesquisar por número ou nome" placeholder={searchHint('Nome, nº ou intervalo')} value={query} onChange={updateQuery} onSubmit={submitSearch} styles={style({ width: 160, flexGrow: 1, minWidth: 80, maxWidth: { default: 'full', sm: 320 } })} />
            {originPicker}{huntButton}{missingToggle}{stagePicker}
            {filterMenu}
          </div>
          </div>
          <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8 })}>{focusBar}{gridTools}</div>
          {trainerHint}
          {activeFilters}
          {searchAll}
        </div>
      )}
      {selState.keys.size > 0 && <Suspense fallback={null}><BulkBar keys={selState.keys} layout={layout} onClear={() => setSelState(EMPTY_SELECTION)} /></Suspense>}

      <div className={style({ display: 'flex', flexGrow: 1, minHeight: 0, gap: 8, paddingBottom: 8 })}>
        <section aria-label={view === 'grid' ? `Resultados na grade (${flat.length})` : 'Entradas'} tabIndex={-1} data-dex-entries=""
          ref={attachEntries}
          onMouseDownCapture={(ev) => {
            if (ev.button !== 0 || !(ev.target instanceof Element)) return;
            const card = ev.target.closest<HTMLElement>('[data-dex-card]');
            if (!card) return;
            // Shift+clique pode estender uma seleção anterior, mesmo com user-select:none.
            ev.preventDefault();
            const range = card.ownerDocument.getSelection();
            if (range && !range.isCollapsed) range.removeAllRanges();
            card.focus({ preventScroll: true });
          }}
          className={view === 'list' ? SECTION_FIXED : SECTION_SCROLL}>
          {view === 'boxes' ? (
            editing && baseLayout && bl.setting.custom ? (
              <Suspense fallback={<Loading />}><BoxEditor base={baseLayout} data={bl.setting.custom} sprites={data.sprites} spriteIds={spriteIds} onChange={(d) => bl.setSetting({ ...bl.setting, active: 'custom', custom: d })} onClose={() => setEditing(false)} /></Suspense>
            ) : <>
              {(search.active || filtering) && <BoxSearchResults results={boxResults} count={matching.length} onLocate={jumpToBox}>
                {matching.length > 0 && <ActionButton size="S" isQuiet onPress={showInGrid}>Ver resultados na grade</ActionButton>}
              </BoxSearchResults>}
              <BoxesView layout={layout} sprites={data.sprites} spriteIds={spriteIds} highlight={highlight} filtered={search.active || filtering}
                nextBoxLabel={search.active || advancedFiltering ? 'Próxima com resultados' : 'Próxima com faltantes'}
                mobileControls={mobileControls} mobileActions={mobileBoxActions} selectedKey={selected} onSelect={pick} focusRequest={focusRequest} onFocusHandled={finishBoxFocus} />
            </>
          ) : view === 'areas' ? (
            <Suspense fallback={<Loading />}>
              <AreaPanel key={areaVisit} mobileControls={mobileControls} core={data.core} catalog={ordered} targets={matching} onResults={setAreaResults}
                sprites={data.sprites} spriteIds={spriteIds} onSelect={pick}
                lead={narrow ? viewPicker : undefined} extra={narrow ? filterMenu : undefined}
                selectedKeys={quick ? selState.keys : new Set(selected ? [selected] : [])} />
            </Suspense>
          ) : view === 'families' ? (
            <Suspense fallback={<Loading />}><FamiliesView families={familyView.families} visible={familyView.visible} sprites={data.sprites} spriteIds={spriteIds} selectedKey={selected} onSelect={pick} empty={emptyState}/></Suspense>
          ) : view === 'grid' ? (
            <GridView sections={sections} size={prefs.gridSize ?? 'M'} resetKey={JSON.stringify([deferred, f, bl.setting.active, gridGroup])} sprites={data.sprites} spriteIds={spriteIds} selectedKey={selected} onSelect={pick} empty={emptyState} />
          ) : (
            <ListTable sort={sort} onSort={setSort} narrow={narrow} inlinePanel={wide} entries={flat} layout={layout} core={data.core} sprites={data.sprites} spriteIds={spriteIds} selectedKey={selected} onSelect={select} empty={emptyState} />
          )}
        </section>
        {wide && hasPanel && (
          <aside ref={asideRef} aria-label="Detalhes da entrada selecionada" className={style({ width: { default: 400, '2xl': 460 }, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg', borderWidth: 1, borderStyle: 'solid', borderColor: 'gray-200' })}>
            <div className={style({ display: 'flex', alignItems: 'center', gap: 4, padding: 4, position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'layer-1' })}>
              <div className={style({ flexGrow: 1, minWidth: 0 })}>{navigation}</div>
              <ActionButton isQuiet aria-label="Fechar detalhes (Esc)" onPress={closeDetails}><Close /></ActionButton>
            </div>
            <Suspense fallback={<Loading />}><DetailPanel key={entry!.key} entry={entry!} species={species!} bootstrap={data} layout={layout} onSelect={follow} back={comeBack} onArea={openArea} onLocate={locate} onNextMissing={neighbors.nextMissing ? () => select(neighbors.nextMissing!) : undefined} /></Suspense>
          </aside>
        )}
      </div>
      {narrow && <div ref={setMobileControls} hidden={focusMode && view !== 'boxes'} className={style({ flexShrink: 0, minWidth: 0, paddingBottom: 8 })} />}
      {narrow && mobileToolbar && (view !== 'areas' || focusMode) && createPortal(
        <div role="group" aria-label="Controles da coleção" className={style({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 4, paddingY: 4, flexShrink: 0 })}>
          {focusMode ? <ActionButton onPress={() => setFocusMode(false)}>Mostrar controles</ActionButton> : <>
            {viewPicker}
            <DialogTrigger isOpen={mobileSearchOpen} onOpenChange={setMobileSearchOpen}>
              <ActionButton aria-label={query ? `Buscar Pokémon. Busca atual: ${query}` : 'Buscar Pokémon'}><Search /></ActionButton>
              <Dialog isDismissible size="S">
                <Heading>Buscar Pokémon</Heading>
                <DialogContent>
                  <SearchField ref={searchField} autoFocus aria-label="Pesquisar por número ou nome" placeholder="Nome, nº ou intervalo" value={query} onFocus={(ev) => (ev.target as HTMLInputElement).select()} onChange={updateQuery} onSubmit={submitSearch} styles={style({ width: 'full' })} />
                  <p role="status">{search.active ? `${matching.length} ${matching.length === 1 ? 'resultado' : 'resultados'}${matching.length > 12 ? ' · mostrando 12' : ''}` : 'Digite um nome ou número.'}</p>
                  {search.active && <ul className="dex-hits">{matching.slice(0, 12).map((hit) => <li key={hit.key} data-done={isObtainedState(store.stateOf(hit.key)) || undefined}>
                    <button type="button" onClick={() => { setMobileSearchOpen(false); setQuick(false); detailsTrigger.current = null; updateQuery(''); setSelected(hit.key); }}>
                      <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={hit.pokemonId} fallbackId={hit.speciesId} size={40} female={hit.kind === 'female'} formKey={hit.formKey} />
                      <span><strong>{hit.label}</strong><small>{`#${String(hit.speciesId).padStart(4, '0')} · ${SHORT[store.stateOf(hit.key)]}`}</small></span>
                    </button>
                  </li>)}</ul>}
                  {!search.active && <>
                    <p><strong>Próximos faltantes</strong></p>
                    <ul className="dex-hits">{flat.filter((e) => !isObtainedState(store.stateOf(e.key))).slice(0, 5).map((hit) => <li key={hit.key}>
                      <button type="button" onClick={() => { setMobileSearchOpen(false); setQuick(false); detailsTrigger.current = null; setSelected(hit.key); }}>
                        <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={hit.pokemonId} fallbackId={hit.speciesId} size={40} female={hit.kind === 'female'} formKey={hit.formKey} />
                        <span><strong>{hit.label}</strong><small>{`#${String(hit.speciesId).padStart(4, '0')} · ${SHORT[store.stateOf(hit.key)]}`}</small></span>
                      </button>
                    </li>)}</ul>
                  </>}
                  {searchAll}
                </DialogContent>
                <Footer><Button variant="accent" onPress={() => setMobileSearchOpen(false)}>{view === 'boxes' ? 'Destacar nas caixas' : 'Ver resultados'}</Button></Footer>
              </Dialog>
            </DialogTrigger>
            {!(editing && view === 'boxes') && filterMenu}
          </>}
          {view === 'boxes' && <div ref={setMobileBoxActions} />}
        </div>, mobileToolbar
      )}
      {!wide && (
        <DialogContainer onDismiss={() => setSelected(null)}>
          {hasPanel && (narrow ? (
            <FullscreenDialog variant="fullscreenTakeover">
              <Heading slot="title"><span className="sheet-title">{`${entry!.label} #${String(entry!.speciesId).padStart(4, '0')}`}</span></Heading>
              <Content>
                <div {...swipeEntry}>
                  <p className="sheet-position" key={entry!.key} ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>{neighbors.index >= 0 ? `${neighbors.index + 1} de ${num(detailOrder.length)}` : 'Fora do filtro'}</p>
                  <Suspense fallback={<Loading />}><DetailPanel key={entry!.key} entry={entry!} species={species!} bootstrap={data} layout={layout} inDialog onSelect={follow} back={comeBack} onArea={openArea} onLocate={locate} /></Suspense></div>
              <div className={'sheet-actions ' + sheetBar} role="group" aria-label="Ações da ficha">
                <ActionButton aria-label="Fechar ficha" onPress={() => setSelected(null)}><Close /></ActionButton>
                <ActionButton aria-label="Entrada anterior" isDisabled={!neighbors.prev} onPress={() => neighbors.prev && select(neighbors.prev)}><ChevronLeft /></ActionButton>
                <ActionButton aria-label="Próxima entrada" isDisabled={!neighbors.next} onPress={() => neighbors.next && select(neighbors.next)}><ChevronRight /></ActionButton>
                <Button variant="accent" onPress={gotAndNext}>{isObtainedState(store.stateOf(entry!.key)) ? (neighbors.nextMissing ? 'Próximo faltante' : 'Fechar ficha') : neighbors.nextMissing ? 'Peguei! Próximo' : 'Peguei!'}</Button>
              </div>
              </Content>
            </FullscreenDialog>
          ) : (
            <Dialog isDismissible size="L">
              <Heading>{entry!.label}</Heading>
              <DialogContent>
                <Suspense fallback={<Loading />}><DetailPanel key={entry!.key} entry={entry!} species={species!} bootstrap={data} layout={layout} inDialog onSelect={follow} back={comeBack} onArea={openArea} onLocate={locate} onNextMissing={neighbors.nextMissing ? () => select(neighbors.nextMissing!) : undefined} /></Suspense>
              </DialogContent>
              <Footer>{navigation}</Footer>
            </Dialog>
          ))}
        </DialogContainer>
      )}
      <DialogContainer onDismiss={() => setReviewOpen(false)}>
        {reviewOpen && (
          <Dialog isDismissible size="XL">
            <Heading>Revisão de formas e objetivos</Heading>
            <DialogContent><Suspense fallback={<Loading />}><ReviewPanel layout={layout} /></Suspense></DialogContent>
          </Dialog>
        )}
      </DialogContainer>
      <DialogContainer onDismiss={() => setMissingList(null)}>
        {missingList !== null && orderContext && <Suspense fallback={null}><MissingList entries={missingList} context={orderContext} onClose={() => setMissingList(null)} /></Suspense>}
      </DialogContainer>
    </div>
    </AfterMarkContext.Provider>
    </SelectionContext.Provider>
    </PreferredContext.Provider>
    </FamilyContext.Provider>
  );
}
