import { buildFamilies, familyGeneration } from '../../domain/families';
import { FamilyContext } from './family-context';
import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import type { TextFieldRef } from '@react-spectrum/s2/TextField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Switch } from '@react-spectrum/s2/Switch';
import { Meter } from '@react-spectrum/s2/Meter';
import { DialogContainer, Dialog, Heading, Content as DialogContent } from '@react-spectrum/s2/Dialog';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { Button } from '@react-spectrum/s2/Button';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import Close from '@react-spectrum/s2/icons/Close';
import { useApp, type DexFilters } from '../../app/context';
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
import { DEFAULT_FILTERS } from '../../app/context';
import { PreferredContext, SelectionContext, type SelectionApi } from './knowledge';
import { EMPTY_SELECTION, boxKeys, addKeys, applyPick, extendTo, replaceKeys, selectionOrder, toggleKey, type SelState } from '../../domain/selection';
import './entry-selection.css';
import { ToastQueue } from '../../app/toasts';
import { indexBoxEntries, locationText, primaryLocation, type BoxEntry } from '../../domain/boxes';
import { dexShortcuts, indexDexSearch, searchDex } from '../../domain/dex-search';
import { BoxSearchResults } from '../../ui/BoxSearchResults';
import { GOAL_STATE_ORDER, STATE_LABEL, isObtainedState } from '../../data/origins-view';
import type { GoalState } from '../../progress/schema';
import { BoxesView } from './BoxesView';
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
const SECTION_SCROLL = style({ flexGrow: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' });
const BoxEditor = lazy(() => import('./BoxEditor'));
const DetailPanel = lazy(() => import('./DetailPanel'));
const FamiliesView = lazy(()=>import('./FamiliesView'));
const ReviewPanel = lazy(() => import('./ReviewDialog'));
const BulkBar = lazy(() => import('./BulkBar'));
const isEditable = (t: EventTarget | null) => { const el = t as HTMLElement | null; if (el?.matches?.('input[type="checkbox"]')) return false; return !!el?.closest?.('input, textarea, select, [contenteditable="true"], [role="combobox"], [role="textbox"], [role="searchbox"], [role="listbox"], [role="dialog"]'); };
const markNames = Object.values(MARKS).map((m) => ({ id: m.id as string, name: m.id === 'none' ? m.name : `${m.short} · ${m.name}` }));
const DESIRED_MARK_ITEMS = [{ id: 'all', name: 'Marca desejada: todas' }, ...markNames];
const OBTAINED_MARK_ITEMS = [{ id: 'all', name: 'Marca obtida: todas' }, ...markNames];
const REGION_ITEMS = [{ id: 'all', name: 'Região: todas' }, ...REGIONS.map((r) => ({ id: r.id as string, name: r.name })), { id: 'unknown', name: 'Unknown Origin' }];

export default function OriginLivingDex() {
  const { store, prefs, setPref, methodPrefs } = useApp();
  const [reviewOpen, setReviewOpen] = useState(false);
  const { data, error, retry } = useBootstrap();
  const { layout: baseLayout, error: layoutError } = useLayout(data);
  const bl = useBoxLayout(baseLayout);
  const layout = bl.layout;
  const [editing, setEditing] = useState(false);
  const wide = useMediaQuery('(min-width: 1100px)');
  const version = useProgressVersion();
  const [query, setQuery] = useState('');
  const [quick, setQuick] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ key: string } | null>(null);
  const searchField = useRef<TextFieldRef>(null);
  const entriesSection = useRef<HTMLElement>(null);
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

  const stateKey = f.state || f.onlyMissing || f.desiredMark || f.obtainedMark ? version : 0;
  /** Filtros de geração/região/estado/faltantes. Em Boxes só esmaecem; em Grade/Lista removem. Nunca alteram posições. */
  const matches = useCallback((e: BoxEntry) => {
    const sp = speciesById.get(e.speciesId);
    if (f.generation !== null && (view==='families' && sp ? familyGeneration(e,sp.generationId) : sp?.generationId) !== f.generation) return false;
    if (f.region !== null && regionOfKey.get(e.key) !== f.region) return false;
    const st = store.stateOf(e.key);
    if (f.state !== null && st !== f.state) return false;
    if (f.onlyMissing && isObtainedState(st)) return false;
    if (f.desiredMark || f.obtainedMark) {
      const o = entryOrigin(store.get(e.key), preferred?.[e.key] ?? null, methodPrefs.equivalences);
      if (f.desiredMark && o.desiredMark !== f.desiredMark) return false;
      if (f.obtainedMark && o.obtainedMark !== f.obtainedMark) return false;
    }
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, f.generation, f.region, f.state, f.onlyMissing, f.desiredMark, f.obtainedMark, speciesById, regionOfKey, store, stateKey, preferred, methodPrefs.equivalences]);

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
  const flat=familyView.flat;
  const scope = view === 'boxes' ? ordered : flat;
  const doneInView = useMemo(() => scope.reduce((n, e) => n + (isObtainedState(store.stateOf(e.key)) ? 1 : 0), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scope, store, version]);

  const [selState, setSelState] = useState<SelState>(EMPTY_SELECTION);
  const order = useMemo(() => view==='families' ? flat.map(e=>e.key) : (layout ? selectionOrder(layout) : []), [layout,view,flat]);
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
    if (mod && k === 'z' && !ev.shiftKey) { ev.preventDefault(); const l = store.undo(); ToastQueue.info(l ? `Desfeito: ${l}` : 'Nada a desfazer.'); }
    else if ((mod && k === 'y') || (mod && ev.shiftKey && k === 'z')) { ev.preventDefault(); const l = store.redo(); ToastQueue.info(l ? `Refeito: ${l}` : 'Nada a refazer.'); }
    else if (mod && k === 'a' && layout) {
      ev.preventDefault();
      const boxes = view === 'boxes' ? layout.boxes.slice(prefs.box, prefs.box + (document.querySelectorAll('[data-box]').length || prefs.boxCount || 1)).flatMap((b) => boxKeys(layout, b.index)) : flat.map((e) => e.key);
      setSelState(replaceKeys(boxes));
    }
    else if (ev.key === 'Escape') { if (selState.keys.size > 0) setSelState(EMPTY_SELECTION); else if (quick) setQuick(false); else if (selected) setSelected(null); }
  };
  // Atalhos globais só enquanto o módulo está montado (listener removido no desmonte); ignorados em campos editáveis.
  const shortcutRef = useRef(onShortcut);
  shortcutRef.current = onShortcut;
  useEffect(() => {
    const h = (ev: KeyboardEvent) => shortcutRef.current(ev);
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, []);
  const select = useCallback((k: string | null) => { if (!quick) setSelected(k); }, [quick]);
  const focusInBox = useCallback((key: string) => setFocusRequest({ key }), []);
  const finishBoxFocus = useCallback((request: { key: string }) => setFocusRequest((current) => current === request ? null : current), []);
  const jumpToBox = (key: string) => { setSelected(null); focusInBox(key); };
  const locate = (key: string) => { setPref('view', 'boxes'); jumpToBox(key); };
  const showInGrid = () => {
    setSelected(null);
    focusGrid.current = true;
    setPref('view', 'grid');
  };
  const submitSearch = (text: string) => {
    const hits = searchDex(searchIndex, text).hits.filter((entry) => visible.has(entry.key));
    if (hits.length !== 1) return;
    if (view === 'boxes') jumpToBox(hits[0]!.key);
    else { setQuick(false); setSelected(hits[0]!.key); }
  };

  // Ligação vinda de outros módulos (ex.: HOME Challenges): `#/origin-living-dex?open=<chave>` abre a entrada uma única vez.
  const deepLinked = useRef(false);
  useEffect(() => {
    if (!layout || deepLinked.current) return;
    deepLinked.current = true;
    const key = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('open');
    if (key && layout.entries.has(key)) {
      setPref('view', 'boxes');
      setSelected(key);
      focusInBox(key);
      window.history.replaceState(null, '', '#/origin-living-dex');
    }
  }, [layout, setPref, focusInBox]);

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
  const advancedFiltering = f.generation !== null || f.region !== null || f.state !== null || f.desiredMark !== null || f.obtainedMark !== null;
  const filtering = advancedFiltering || f.onlyMissing;
  const hiddenByFilters = search.active && matching.length === 0 && search.hits.length > 0;
  const boxResults = view === 'boxes' && search.active ? dexShortcuts(matching, (entry) => entry.speciesId).flatMap((entry) => {
    const location = primaryLocation(layout, entry.key);
    return location ? [{ id: entry.key, name: entry.label, location: locationText(location) }] : [];
  }) : [];

  const searchBar = (
  <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end', paddingY: 8 })}>
    <Picker aria-label="Filtrar por geração" selectedKey={f.generation === null ? 'all' : String(f.generation)} onSelectionChange={(k) => setFilter({ generation: k === 'all' ? null : Number(k) })} styles={style({ width: 150 })}
      items={[{ id: 'all', name: 'Geração: todas' }, ...generations.map((g) => ({ id: String(g.id), name: `Geração ${g.id}` }))]}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
    <Picker aria-label="Filtrar por região" selectedKey={f.region ?? 'all'} onSelectionChange={(k) => setFilter({ region: k === 'all' ? null : String(k) })} styles={style({ width: 160 })} items={REGION_ITEMS}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
    <Picker aria-label="Filtrar por estado" selectedKey={f.state ?? 'all'} onSelectionChange={(k) => setFilter({ state: k === 'all' ? null : (k as GoalState) })} styles={style({ width: 190 })}
      items={[{ id: 'all', name: 'Estado: todos' }, ...GOAL_STATE_ORDER.map((s) => ({ id: s, name: STATE_LABEL[s] }))]}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
    <Picker aria-label="Filtrar por marca desejada" selectedKey={f.desiredMark ?? 'all'} onSelectionChange={(k) => setFilter({ desiredMark: k === 'all' ? null : String(k) })} styles={style({ width: 170 })} items={DESIRED_MARK_ITEMS}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
    <Picker aria-label="Filtrar por marca obtida" selectedKey={f.obtainedMark ?? 'all'} onSelectionChange={(k) => setFilter({ obtainedMark: k === 'all' ? null : String(k) })} styles={style({ width: 170 })} items={OBTAINED_MARK_ITEMS}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
    {view==='boxes' && <Switch isSelected={prefs.familyCounters!==false} onChange={v=>setPref('familyCounters',v)}>Contadores de família</Switch>}
    {filtering && <ActionButton isQuiet onPress={() => setPref('filters', DEFAULT_FILTERS)}>Remover filtros</ActionButton>}
  </div>
  );

  return (
    <FamilyContext.Provider value={familyIndex}>
    <PreferredContext.Provider value={preferred}>
    <SelectionContext.Provider value={selApi}>
    <div className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      <h1 className={style({ font: 'heading', margin: 0, paddingX: 12, paddingTop: 8 })}>Origin Living Dex</h1>
      {!(editing && view === 'boxes') && (
        <div className={style({ display: 'flex', flexDirection: 'column', gap: 4, paddingX: 12, paddingY: 8 })}>
          <div role="search" aria-label="Buscar na Origin Living Dex" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' })}>
            <SearchField ref={searchField} aria-label="Pesquisar por número ou nome" placeholder="Nome, nº ou intervalo" value={query} onChange={updateQuery} onSubmit={submitSearch} styles={style({ width: { default: 'full', sm: 280 }, maxWidth: 'full' })} />
            <Switch isSelected={f.onlyMissing} onChange={(v) => setFilter({ onlyMissing: v })}>Somente faltantes</Switch>
            {(query || filtering) && <ActionButton isQuiet onPress={() => { updateQuery(''); setPref('filters', DEFAULT_FILTERS); searchField.current?.focus(); }}>Limpar busca e filtros</ActionButton>}
          </div>
          <Disclosure>
            <DisclosureTitle>{advancedFiltering ? 'Filtros e opções (ativos)' : 'Filtros e opções'}</DisclosureTitle>
            <DisclosurePanel>{searchBar}</DisclosurePanel>
          </Disclosure>
          {hiddenByFilters && <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', font: 'body-sm' })}>
            <span>Há resultados fora dos filtros.</span><ActionButton isQuiet onPress={() => { setPref('filters', DEFAULT_FILTERS); searchField.current?.focus(); }}>Buscar em todos</ActionButton>
          </div>}
        </div>
      )}
      <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingX: 12, paddingBottom: 8 })}>
        <SegmentedControl aria-label="Modo de visualização" selectedKey={view} onSelectionChange={(k) => setPref('view', k as 'boxes' | 'families' | 'grid' | 'list')}>
          <SegmentedControlItem id="boxes">Caixas</SegmentedControlItem>
          <SegmentedControlItem id="families">Famílias</SegmentedControlItem>
          <SegmentedControlItem id="grid">Grade</SegmentedControlItem>
          <SegmentedControlItem id="list">Lista</SegmentedControlItem>
        </SegmentedControl>
        {!(editing && view === 'boxes') && (
          <Switch isSelected={quick} onChange={(v) => { setSelected(null); setQuick(v); }}>
            Seleção rápida
          </Switch>
        )}
        <span role="status" aria-live="polite" className={style({ font: 'body-sm', color: 'neutral-subdued' })}>
          {view === 'boxes' ? `${layout.boxes.length} caixas · ${ordered.length} objetivos` : view === 'families' ? `${familyView.families.length} ${familyView.families.length===1?'família':'famílias'} · ${flat.length} ${flat.length===1?'objetivo':'objetivos'}` : `${flat.length} de ${ordered.length} entradas`}
        </span>
        {view === 'boxes' && !editing && (
          <>
            <Picker aria-label="Layout das caixas" size="S" selectedKey={bl.setting.active} onSelectionChange={(k) => bl.setSetting({ ...bl.setting, active: String(k) as PresetId })} styles={style({ width: 250 })}>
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
          </>
        )}
        <ActionButton size="S" onPress={() => setReviewOpen(true)}>{`Revisão de formas (${layout.review.excluded.length + layout.review.unknown.length})`}</ActionButton>
        <Meter size="S" label="Obtidos" value={doneInView} minValue={0} maxValue={Math.max(scope.length, 1)} valueLabel={`${doneInView} de ${scope.length}`} styles={style({ width: 200, maxWidth: 'full' })} />
      </div>
      {selState.keys.size > 0 && <Suspense fallback={null}><BulkBar keys={selState.keys} layout={layout} onClear={() => setSelState(EMPTY_SELECTION)} /></Suspense>}

      <div className={style({ display: 'flex', flexGrow: 1, minHeight: 0, gap: 8, paddingX: 8, paddingBottom: 8 })}>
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
                selectedKey={selected} onSelect={select} focusRequest={focusRequest} onFocusHandled={finishBoxFocus} />
            </>
          ) : view === 'families' ? (
            <Suspense fallback={<Loading />}><FamiliesView families={familyView.families} visible={familyView.visible} sprites={data.sprites} spriteIds={spriteIds} selectedKey={selected} onSelect={select} empty={emptyText}/></Suspense>
          ) : view === 'grid' ? (
            <GridView entries={flat} sprites={data.sprites} spriteIds={spriteIds} selectedKey={selected} onSelect={select} empty={emptyText} />
          ) : (
            <ListTable inlinePanel={wide} entries={flat} layout={layout} core={data.core} sprites={data.sprites} spriteIds={spriteIds} selectedKey={selected} onSelect={select} empty={emptyText} />
          )}
        </section>
        {wide && hasPanel && (
          <aside aria-label="Detalhes da entrada selecionada" className={style({ width: 400, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg' })}>
            <div className={style({ display: 'flex', justifyContent: 'end', padding: 4 })}>
              <ActionButton isQuiet aria-label="Fechar detalhes" onPress={() => setSelected(null)}><Close /></ActionButton>
            </div>
            <Suspense fallback={<Loading />}><DetailPanel key={entry!.key} entry={entry!} species={species!} bootstrap={data} layout={layout} onSelect={select} onLocate={locate} /></Suspense>
          </aside>
        )}
      </div>
      {!wide && (
        <DialogContainer onDismiss={() => setSelected(null)}>
          {hasPanel && (
            <Dialog isDismissible size="L">
              <Heading>{entry!.label}</Heading>
              <DialogContent>
                <Suspense fallback={<Loading />}><DetailPanel key={entry!.key} entry={entry!} species={species!} bootstrap={data} layout={layout} inDialog onSelect={select} onLocate={locate} /></Suspense>
              </DialogContent>
            </Dialog>
          )}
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
    </div>
    </SelectionContext.Provider>
    </PreferredContext.Provider>
    </FamilyContext.Provider>
  );
}
