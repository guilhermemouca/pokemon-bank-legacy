import { num } from '../../domain/text';
import { useDetailLayout } from '../../app/useDetailLayout';
import { editionItem } from '../../ui/Edition';
import { buildFamilies, familyGeneration } from '../../domain/families';
import { FamilyContext } from './family-context';
import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import type { TextFieldRef } from '@react-spectrum/s2/TextField';
import { TextArea } from '@react-spectrum/s2/TextArea';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import { ActionButton, Text } from '@react-spectrum/s2/ActionButton';
import { Switch } from '@react-spectrum/s2/Switch';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { Meter } from '@react-spectrum/s2/Meter';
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
import { PreferredContext, SelectionContext, type SelectionApi } from './knowledge';
import { EMPTY_SELECTION, boxKeys, addKeys, applyPick, extendTo, replaceKeys, selectionOrder, toggleKey, type SelState } from '../../domain/selection';
import './entry-selection.css';
import { ToastQueue } from '../../app/toasts';
import { indexBoxEntries, locationText, primaryLocation, type BoxEntry } from '../../domain/boxes';
import { dexShortcuts, indexDexSearch, searchDex } from '../../domain/dex-search';
import { detailNeighbors } from '../../domain/detail-navigation';
import { BoxSearchResults } from '../../ui/BoxSearchResults';
import { GOAL_STATE_ORDER, STATE_LABEL, isObtainedState } from '../../data/origins-view';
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
const ReviewPanel = lazy(() => import('./ReviewDialog'));
const BulkBar = lazy(() => import('./BulkBar'));
const isEditable = (t: EventTarget | null) => { const el = t as HTMLElement | null; if (el?.matches?.('input[type="checkbox"]')) return false; return !!el?.closest?.('input, textarea, select, [contenteditable="true"], [role="combobox"], [role="textbox"], [role="searchbox"], [role="listbox"], [role="dialog"]'); };
const markNames = Object.values(MARKS).map((m) => ({ id: m.id as string, name: m.id === 'none' ? m.name : `${m.short} · ${m.name}` }));
const DESIRED_MARK_ITEMS = [{ id: 'all', name: 'Marca desejada: todas' }, ...markNames];
const OBTAINED_MARK_ITEMS = [{ id: 'all', name: 'Marca obtida: todas' }, ...markNames];
const REGION_ITEMS = [{ id: 'all', name: 'Região: todas' }, ...REGIONS.map((r) => ({ id: r.id as string, name: r.name })), { id: 'unknown', name: 'Unknown Origin' }];

const sheetBar = style({ backgroundColor: 'layer-2' });

export default function OriginLivingDex() {
  const { store, prefs, setPref, methodPrefs, profiles } = useApp();
  const [areaResults, setAreaResults] = useState<BoxEntry[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [missingList, setMissingList] = useState<string | null>(null);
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

  const stateKey = f.state || f.onlyMissing || f.desiredMark || f.obtainedMark || f.desiredGroup ? version : 0;
  /** Recorte da coleção (o que conta no progresso): sem “somente faltantes” e sem etapa, que escondem os obtidos. */
  /** Filtros de geração/região/estado/faltantes. Em Boxes só esmaecem; em Grade/Lista removem. Nunca alteram posições. */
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
    return (f.state === null || st === f.state) && !(f.onlyMissing && isObtainedState(st));
  }, [inScope, store, f.state, f.onlyMissing]);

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
  const familyIndex=useMemo(()=>buildFamilies(data?.species ?? [],ordered,
    k=>isObtainedState(store.stateOf(k)), k=>store.get(k)?.desiredOriginId),[data,ordered,store,version]);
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
  const flat = view === 'areas' ? areaResults : familyView.flat;
  const detailOrder = useMemo(() => [...new Set(flat.map((entry) => entry.key))], [flat]);
  const neighbors = detailNeighbors(detailOrder, selected, previousDetailOrder.current, (key) => !isObtainedState(store.stateOf(key)));
  useLayoutEffect(() => {
    if (selected === null || neighbors.index >= 0) previousDetailOrder.current = detailOrder;
  }, [detailOrder, neighbors.index, selected]);
  const scope = useMemo(() => (view !== 'boxes' && search.active ? search.hits : ordered).filter(inScope), [view, search, ordered, inScope]);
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
  const replay = (redo: boolean) => {
    const label = redo ? store.redo() : store.undo();
    if (label) ToastQueue.info((redo ? 'Refeito: ' : 'Desfeito: ') + label);
    else ToastQueue.info(redo ? 'Nada a refazer.' : 'Nada a desfazer.');
  };
  const onShortcut = (ev: KeyboardEvent) => {
    if (isEditable(ev.target)) return; // nunca em campos editáveis, comboboxes ou diálogos
    const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
    if ((ev.key === '[' || ev.key === ']') && !mod && !ev.altKey && selected) {
      const next = ev.key === ']' ? neighbors.next : neighbors.prev;
      if (next) { ev.preventDefault(); select(next); }
      return;
    }
    if (ev.key === '/' && !mod && !ev.altKey) {
      ev.preventDefault();
      setFocusMode(false);
      if (narrow) setMobileSearchOpen(true);
      else requestAnimationFrame(() => searchField.current?.focus());
      return;
    }
    if (mod && k === 'z' && !ev.shiftKey) { ev.preventDefault(); replay(false); }
    else if ((mod && k === 'y') || (mod && ev.shiftKey && k === 'z')) { ev.preventDefault(); replay(true); }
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
    setSelected(k);
  }, [quick]);
  function closeDetails() {
    setSelected(null);
    if (!wide) return;
    if (detailsTrigger.current?.isConnected && entriesSection.current?.contains(detailsTrigger.current)) detailsTrigger.current.focus();
    else searchField.current?.focus();
    detailsTrigger.current = null;
  }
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
    const generation = Number(params.get('generation'));
    const onlyMissing = params.get('missing') === 'all';
    if (onlyMissing || generation > 0) {
      setPref('filters', { ...DEFAULT_FILTERS, generation: generation || null, onlyMissing, speciesOnly: true });
      setPref('view', 'grid');
      setFocusMode(false);
      window.history.replaceState(null, '', '#/origin-living-dex');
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
      window.history.replaceState(null, '', '#/origin-living-dex');
    }
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [layout, setPref, focusInBox, setFocusMode]);

  useBackToClose(narrow && (selected !== null || mobileSearchOpen), () => { setSelected(null); setMobileSearchOpen(false); });
  const swipeEntry = useSwipe((step) => { const next = step > 0 ? neighbors.next : neighbors.prev; if (next) select(next); });

  useEffect(() => { asideRef.current?.scrollTo({ top: 0 }); }, [selected]);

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
  const emptyText = 'Nenhuma entrada corresponde à busca e aos filtros.';
  const advancedFiltering = !!f.speciesOnly || f.generation !== null || f.region !== null || f.state !== null || f.desiredMark !== null || f.obtainedMark !== null || !!f.desiredGroup;
  const filtering = advancedFiltering || f.onlyMissing;
  const hiddenByFilters = search.active && matching.length === 0 && search.hits.length > 0;
  const filterTags = [
    f.speciesOnly && { label: 'Uma por espécie', clear: { speciesOnly: false } },
    f.generation !== null && { label: `Geração ${f.generation}`, clear: { generation: null } },
    f.region && { label: REGION_ITEMS.find((item) => item.id === f.region)?.name ?? f.region, clear: { region: null } },
    f.desiredGroup && { label: `Origem: ${ORIGIN_GROUPS.find((g) => g.id === f.desiredGroup)?.label ?? f.desiredGroup}`, clear: { desiredGroup: null } },
    f.state && { label: STATE_LABEL[f.state as GoalState] ?? f.state, clear: { state: null } },
    f.desiredMark && { label: `Desejada: ${DESIRED_MARK_ITEMS.find((item) => item.id === f.desiredMark)?.name ?? f.desiredMark}`, clear: { desiredMark: null } },
    f.obtainedMark && { label: `Obtida: ${OBTAINED_MARK_ITEMS.find((item) => item.id === f.obtainedMark)?.name ?? f.obtainedMark}`, clear: { obtainedMark: null } },
  ];
  const exportScope = view === 'boxes' ? matching : flat;
  const hasMissing = exportScope.some((target) => !isObtainedState(store.stateOf(target.key)));
  const showMissingList = () => {
    const unique = new Map(exportScope.map((target) => [target.key, target]));
    const lines = [...unique.values()].filter((target) => !isObtainedState(store.stateOf(target.key))).map((target) => {
      const location = primaryLocation(layout, target.key);
      return [`#${String(target.speciesId).padStart(4, '0')} ${target.label}`, location && locationText(location)].filter(Boolean).join(' · ');
    });
    if (lines.length) setMissingList(lines.join('\n'));
  };
  const boxResults = view === 'boxes' && search.active ? dexShortcuts(matching, (entry) => entry.speciesId).flatMap((entry) => {
    const location = primaryLocation(layout, entry.key);
    return location ? [{ id: entry.key, name: entry.label, location: locationText(location) }] : [];
  }) : [];

  const searchBar = (
  <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingY: 8 })}>
    <Picker aria-label="Filtrar por geração" selectedKey={f.generation === null ? 'all' : String(f.generation)} onSelectionChange={(k) => setFilter({ generation: k === 'all' ? null : Number(k) })} styles={style({ width: { default: 'full', sm: 150 } })}
      items={[{ id: 'all', name: 'Geração: todas' }, ...generations.map((g) => ({ id: String(g.id), name: `Geração ${g.id}` }))]}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
    <Picker aria-label="Filtrar por região" selectedKey={f.region ?? 'all'} onSelectionChange={(k) => setFilter({ region: k === 'all' ? null : String(k) })} styles={style({ width: { default: 'full', sm: 160 } })} items={REGION_ITEMS}>
      {i => editionItem({ ...i, region: i.id })}
    </Picker>
    <Picker aria-label="Filtrar por marca desejada" selectedKey={f.desiredMark ?? 'all'} onSelectionChange={(k) => setFilter({ desiredMark: k === 'all' ? null : String(k) })} styles={style({ width: { default: 'full', sm: 170 } })} items={DESIRED_MARK_ITEMS}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
    <Picker aria-label="Filtrar por marca obtida" selectedKey={f.obtainedMark ?? 'all'} onSelectionChange={(k) => setFilter({ obtainedMark: k === 'all' ? null : String(k) })} styles={style({ width: { default: 'full', sm: 170 } })} items={OBTAINED_MARK_ITEMS}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
    {filtering && <ActionButton isQuiet onPress={() => setPref('filters', DEFAULT_FILTERS)}>Remover filtros</ActionButton>}
  </div>
  );

  const quickSwitch = <Switch isSelected={quick} onChange={(v) => { setSelected(null); setQuick(v); }}>{`Seleção rápida${quick && selState.keys.size ? ` (${selState.keys.size})` : ''}`}</Switch>;
  const missingSwitch = <Switch isSelected={f.onlyMissing} onChange={(v) => setFilter({ onlyMissing: v, ...(v && f.state && isObtainedState(f.state as GoalState) ? { state: null } : {}) })}>Somente faltantes</Switch>;
  const stagePicker = (
    <Picker aria-label="Etapa da coleção" size="S" selectedKey={f.state ?? 'all'} onSelectionChange={(k) => {
              const state = k === 'all' ? null : k as GoalState;
              setFilter({ state, ...(state && isObtainedState(state) ? { onlyMissing: false } : {}) });
            }} styles={style({ width: { default: 'full', sm: 176 }, maxWidth: 'full' })}
              items={[{ id: 'all', name: 'Todas as etapas' }, ...GOAL_STATE_ORDER.map((s) => ({ id: s, name: STATE_LABEL[s] }))]}>
              {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
            </Picker>
  );
  const originPicker = (
    <Picker aria-label="Origem desejada" size={narrow ? 'M' : 'S'} selectedKey={f.desiredGroup ?? 'all'} items={originItems}
      onSelectionChange={(k) => setFilter({ desiredGroup: k === 'all' ? null : String(k) })} styles={style({ width: { default: 'full', sm: 232 }, maxWidth: 'full' })}>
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
  const clearCriteria = () => { updateQuery(''); setPref('filters', DEFAULT_FILTERS); searchField.current?.focus(); };
  const activeFilters = advancedFiltering && <div role="group" aria-label="Filtros ativos" className={style({ display: 'flex', flexWrap: 'wrap', gap: 4 })}>
    {filterTags.map((tag, i) => tag && <ActionButton key={i} size="S" aria-label={`Remover filtro: ${tag.label}`} onPress={() => { setFilter(tag.clear); if (!narrow) searchField.current?.focus(); }}>
      <Close /><Text>{tag.label}</Text>
    </ActionButton>)}
  </div>;
  const searchAll = hiddenByFilters && <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', font: 'body-sm' })}>
    <span>Há resultados fora dos filtros.</span>
    <ActionButton isQuiet onPress={() => { setPref('filters', DEFAULT_FILTERS); searchField.current?.focus(); }}>Buscar em todos</ActionButton>
  </div>;
  const filterMenu = (
    <DialogTrigger>
      <ActionButton>{narrow ? (filtering ? `Filtros (${filterTags.filter(Boolean).length + (f.onlyMissing ? 1 : 0)})` : 'Filtros') : advancedFiltering ? 'Filtros e opções (ativos)' : 'Filtros e opções'}</ActionButton>
      <Popover size="L" placement={narrow ? 'top end' : 'bottom start'}>
        <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, padding: 16 })}>
          {narrow && <>
            <h3 className="filter-section">Mostrar</h3>
            {originPicker}
            {trainerHint}
            <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'start' })}>{quickSwitch}{missingSwitch}{stagePicker}</div>
            {activeFilters}
            <h3 className="filter-section">Refinar e organizar</h3>
            <ActionButton size="S" onPress={() => setFocusMode(true)}>Ocultar controles</ActionButton>
            {(query || filtering) && <ActionButton isQuiet onPress={clearCriteria}>Limpar busca e filtros</ActionButton>}
          </>}
          {searchBar}
          <Switch isSelected={!!f.speciesOnly} onChange={speciesOnly => setFilter({ speciesOnly })}>Uma entrada por espécie</Switch>
          <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingY: 4 })}>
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
  const historyControls = <div className="dex-history" role="group" aria-label="Histórico de edições">
    <ActionButton isQuiet aria-label={'Desfazer' + (store.nextUndo() ? ': ' + store.nextUndo() : '')}
      isDisabled={!store.canUndo()} onPress={() => replay(false)}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3 2.5 7.5 7 12M3 7.5h9a5 5 0 0 1 0 10H9"/></svg>
    </ActionButton>
    <ActionButton isQuiet aria-label={'Refazer' + (store.nextRedo() ? ': ' + store.nextRedo() : '')}
      isDisabled={!store.canRedo()} onPress={() => replay(true)}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M13 3 17.5 7.5 13 12M17 7.5H8a5 5 0 0 0 0 10h3"/></svg>
    </ActionButton>
  </div>;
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
      undoable(store, `${entry.label} obtido.`);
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
    <div data-collection-layout="" className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      {narrow ? (
        <div className={style({ display: 'flex', flexDirection: 'column', gap: 4, paddingBottom: 8 })}>
          <div className="dex-title"><h1>Origin Living Dex</h1>{historyControls}</div>
          <div className={style({ display: 'flex', alignItems: 'center', gap: 8 })}>
            {query && <ActionButton size="S" aria-label={'Limpar busca: ' + query} onPress={() => updateQuery('')} styles={style({ maxWidth: 120 })}><span className={style({ truncate: true })}>{query} ×</span></ActionButton>}
            <Meter size="S" label={`${num(scope.length - doneInView)} faltantes`} value={doneInView} minValue={0} maxValue={Math.max(scope.length, 1)} valueLabel={`${num(doneInView)} de ${num(scope.length)} · ${(doneInView / Math.max(scope.length, 1) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`} styles={style({ flexGrow: 1, minWidth: 0 })} />
            {!focusMode && originGroup && <ActionButton size="S" aria-label={'Remover origem: ' + originGroup.label} onPress={() => setFilter({ desiredGroup: null })} styles={style({ maxWidth: 120 })}><span className={style({ truncate: true })}>{originGroup.label} ×</span></ActionButton>}
            {!focusMode && huntButton}
          </div>
        </div>
      ) : (
      <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 4, paddingBottom: 4 })}>
        <h1 className={style({ font: 'heading-lg', margin: 0 })}>Origin Living Dex</h1>
        <Meter size="S" label="Obtidos" value={doneInView} minValue={0} maxValue={Math.max(scope.length, 1)} valueLabel={`${num(doneInView)} de ${num(scope.length)} (${(doneInView / Math.max(scope.length, 1) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`} styles={style({ width: 200, flexGrow: 1, maxWidth: 420 })} />
        {historyControls}
        <span role="status" aria-live="polite" className={style({ font: 'body-sm', color: 'neutral-subdued' })}>
          {view === 'boxes' ? `${layout.boxes.length} caixas · ${num(ordered.length)} objetivos` : view === 'families' ? `${familyView.families.length} ${familyView.families.length===1?'família':'famílias'} · ${flat.length} ${flat.length===1?'objetivo':'objetivos'}` : `${num(flat.length)} de ${num(ordered.length)} entradas`} · {num(scope.length - doneInView)} faltantes
        </span>
        <ActionButton size="S" isQuiet aria-expanded={!focusMode} onPress={() => setFocusMode((v) => !v)}>{focusMode ? 'Mostrar controles' : 'Ocultar controles'}</ActionButton>
      </div>
      )}
      {!narrow && editing && view === 'boxes' && (
        <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingTop: 4 })}>
        <SegmentedControl aria-label="Modo de visualização" isJustified={narrow} styles={style({ width: { default: 'full', sm: 'auto' } })} selectedKey={view} onSelectionChange={(k) => setPref('view', k as typeof prefs.view)}>
          <SegmentedControlItem id="boxes">Caixas</SegmentedControlItem>
          <SegmentedControlItem id="families">Famílias</SegmentedControlItem>
          <SegmentedControlItem id="grid">Grade</SegmentedControlItem>
          <SegmentedControlItem id="list">Lista</SegmentedControlItem>
              <SegmentedControlItem id="areas">Por área</SegmentedControlItem>
        </SegmentedControl>
        </div>
      )}
      {!narrow && !focusMode && !(editing && view === 'boxes') && (
        <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, paddingY: 4 })}>
          <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: { default: 8, sm: 16 }, rowGap: 8 })}>
            <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 })}>
            <SegmentedControl aria-label="Modo de visualização" selectedKey={view} onSelectionChange={(k) => setPref('view', k as typeof prefs.view)}>
              <SegmentedControlItem id="boxes">Caixas</SegmentedControlItem>
              <SegmentedControlItem id="families">Famílias</SegmentedControlItem>
              <SegmentedControlItem id="grid">Grade</SegmentedControlItem>
              <SegmentedControlItem id="list">Lista</SegmentedControlItem>
              <SegmentedControlItem id="areas">Por área</SegmentedControlItem>
            </SegmentedControl>
            {quickSwitch}
            </div>
          <div role="search" aria-label="Buscar na Origin Living Dex" className={style({ display: 'flex', flexWrap: { default: 'nowrap', sm: 'wrap' }, gap: 8, alignItems: 'center', flexGrow: { default: 1, sm: 0 } })}>
            <SearchField ref={searchField} aria-label="Pesquisar por número ou nome" placeholder="Nome, nº ou intervalo (/)" value={query} onChange={updateQuery} onSubmit={submitSearch} styles={style({ width: { default: 'auto', sm: 280 }, flexGrow: { default: 1, sm: 0 }, minWidth: { default: 80, sm: 280 }, maxWidth: 'full' })} />
            {originPicker}{huntButton}{missingSwitch}{stagePicker}
            {(query || filtering) && <ActionButton isQuiet onPress={clearCriteria}>Limpar busca e filtros</ActionButton>}
            {filterMenu}
          </div>
          </div>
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
                nextBoxLabel={search.active || advancedFiltering ? 'Próxima caixa com resultados' : 'Próxima caixa com faltantes'}
                mobileControls={mobileControls} mobileActions={mobileBoxActions} selectedKey={selected} onSelect={select} focusRequest={focusRequest} onFocusHandled={finishBoxFocus} />
            </>
          ) : view === 'areas' ? (
            <Suspense fallback={<Loading />}>
              <AreaPanel mobileControls={mobileControls} core={data.core} catalog={ordered} targets={matching} onResults={setAreaResults}
                sprites={data.sprites} spriteIds={spriteIds} onSelect={select}
                lead={narrow ? viewPicker : undefined} extra={narrow ? filterMenu : undefined}
                selectedKeys={quick ? selState.keys : new Set(selected ? [selected] : [])} />
            </Suspense>
          ) : view === 'families' ? (
            <Suspense fallback={<Loading />}><FamiliesView families={familyView.families} visible={familyView.visible} sprites={data.sprites} spriteIds={spriteIds} selectedKey={selected} onSelect={select} empty={emptyText}/></Suspense>
          ) : view === 'grid' ? (
            <GridView entries={flat} resetKey={JSON.stringify([deferred, f, bl.setting.active])} sprites={data.sprites} spriteIds={spriteIds} selectedKey={selected} onSelect={select} empty={emptyText} />
          ) : (
            <ListTable narrow={narrow} inlinePanel={wide} entries={flat} layout={layout} core={data.core} sprites={data.sprites} spriteIds={spriteIds} selectedKey={selected} onSelect={select} empty={emptyText} />
          )}
        </section>
        {wide && hasPanel && (
          <aside ref={asideRef} aria-label="Detalhes da entrada selecionada" className={style({ width: { default: 400, '2xl': 460 }, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg', borderWidth: 1, borderStyle: 'solid', borderColor: 'gray-200' })}>
            <div className={style({ display: 'flex', alignItems: 'center', gap: 4, padding: 4, position: 'sticky', top: 0, zIndex: 2, backgroundColor: 'layer-1' })}>
              <div className={style({ flexGrow: 1, minWidth: 0 })}>{navigation}</div>
              <ActionButton isQuiet aria-label="Fechar detalhes (Esc)" onPress={closeDetails}><Close /></ActionButton>
            </div>
            <Suspense fallback={<Loading />}><DetailPanel key={entry!.key} entry={entry!} species={species!} bootstrap={data} layout={layout} onSelect={select} onLocate={locate} onNextMissing={neighbors.nextMissing ? () => select(neighbors.nextMissing!) : undefined} /></Suspense>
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
                  <Suspense fallback={<Loading />}><DetailPanel key={entry!.key} entry={entry!} species={species!} bootstrap={data} layout={layout} inDialog onSelect={select} onLocate={locate} /></Suspense></div>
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
                <Suspense fallback={<Loading />}><DetailPanel key={entry!.key} entry={entry!} species={species!} bootstrap={data} layout={layout} inDialog onSelect={select} onLocate={locate} onNextMissing={neighbors.nextMissing ? () => select(neighbors.nextMissing!) : undefined} /></Suspense>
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
        {missingList !== null && <Dialog isDismissible size="L">
          <Heading>Faltantes da visualização atual</Heading>
          <DialogContent>
            <div className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
              <TextArea label="Pokémon e posições nas caixas" isReadOnly value={missingList} styles={style({ width: 'full' })} />
              <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8 })}>
                <Button variant="accent" onPress={async () => {
                  try { await navigator.clipboard.writeText(missingList); ToastQueue.positive('Lista copiada.'); }
                  catch { ToastQueue.info('Selecione o texto da lista para copiar.'); }
                }}>Copiar lista</Button>
                <Button variant="secondary" onPress={() => setMissingList(null)}>Fechar lista</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>}
      </DialogContainer>
    </div>
    </SelectionContext.Provider>
    </PreferredContext.Provider>
    </FamilyContext.Provider>
  );
}
