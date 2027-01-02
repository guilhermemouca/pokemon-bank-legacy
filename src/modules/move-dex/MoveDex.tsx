import { num, plural } from '../../domain/text';
import { useDetailLayout } from '../../app/useDetailLayout';
import { editionItem } from '../../ui/Edition';
import { TypeTag } from '../../ui/TypeTag';
import { ClassGlyph, TypeTile } from '../../ui/TypeTile';
import { ToggleList } from '../ToggleList';
import { useOpenParam, useSessionState } from '../../app/session';
import { Suspense, lazy, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import type { TextFieldRef } from '@react-spectrum/s2/TextField';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Meter } from '@react-spectrum/s2/Meter';
import { Button } from '@react-spectrum/s2/Button';
import { GamePanel } from '../../ui/GameProgress';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { DialogContainer, Dialog, Heading, Content as DialogContent } from '@react-spectrum/s2/Dialog';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { GuideBar } from '../../ui/GuideBar';
import { useApp } from '../../app/context';
import { useBootstrap } from '../../app/useCatalog';
import { Loading } from '../../app/App';
import type { MvCatalog } from '../../catalog/mv';
import { loadSpeciesMoveIds, type loadSeed } from '../../data/catalog';
import { loadMoveViews } from '../../data/views';
import { fillProgress, controlChecked, controlLabel, nextStatus, type FillItem } from '../../domain/fill';
import {
  AVAILABILITY_LABEL, BANK_CLASS_LABEL, CLASS_NAME, ELIGIBILITY_LABEL, NO_MOVE_FILTERS, TYPE_NAME, filterMoves, hasBit,
  type Availability, type BankClass, type Eligibility, type MoveFilters, type MoveSort, type MoveView,
} from '../../domain/movedex';
import { evidenceLabel } from '../../domain/evidence';
import { normalizeText } from '../../domain/challenges';
import { FillControls } from '../../ui/FillControls';
import { SelectionBar } from '../../ui/SelectionBar';
import { Toolbox } from '../../ui/Toolbox';
import { ActiveFilters, BankToggle, CollectionHeader, MissingToggle, SelectToggle, filtersLabel, historyOf, replay, useBankTag, type FilterTag } from '../../ui/Collection';
import { searchHint, useCollectionShortcuts } from '../../ui/shortcuts';
import { METHOD_LABEL, STATUS_LABEL } from './labels';
import { ToastQueue } from '../../app/toasts';
import { setModuleFill } from '../../progress/fill-prefs';

const MovePanel = lazy(() => import('./MovePanel'));
const Combos = lazy(() => import('../combos/Combos'));
type Seed = Awaited<ReturnType<typeof loadSeed>>;
type Opt = { id: string; name: string };
const all = (label: string, opts: Opt[]): Opt[] => [{ id: 'all', name: label }, ...opts];
const pick = (id: string | number | null) => (id === 'all' || id === null ? null : String(id));
const MAX_NAME_MATCHES = 3;

export default function MoveDex() {

  const { moveDex, methodPrefs, store, fillPrefs, setFillPrefs } = useApp();
  const { data, error: dataError } = useBootstrap();
  const version = useSyncExternalStore(moveDex.subscribe, moveDex.getVersion);
  const [views, setViews] = useState<MoveView[] | null>(null);
  const [cat, setCat] = useState<MvCatalog | null>(null);
  const [seed, setSeed] = useState<Seed | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [f, setF] = useSessionState<MoveFilters>('pbl-filters-move-dex', NO_MOVE_FILTERS);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [speciesMoves, setSpeciesMoves] = useState<{ ids: Set<number> | null; loading: boolean; names: string[] }>({ ids: null, loading: false, names: [] });
  const deferred = useDeferredValue(f.query);
  const [picking, setPicking] = useState(false);
  const searchField = useRef<TextFieldRef>(null);
  const wide = useDetailLayout(480);
  const prefs = fillPrefs.modules['move-dex'];

  useEffect(() => {
    let alive = true;
    loadMoveViews().then((m) => {
      if (!alive) return;
      setCat(m.cat); setSeed(m.seed); setViews(m.views);
    }, (e: Error) => alive && setLoadError(e.message));
    return () => { alive = false; };
  }, []);

  // Busca por Pokémon: só baixa o aprendizado quando o texto casa com o início do nome de espécie(s) (≥ 3 letras).
  useEffect(() => {
    const q = normalizeText(deferred);
    if (!data || q.length < 3) { setSpeciesMoves({ ids: null, loading: false, names: [] }); return; }
    const found = data.species.filter((s) => normalizeText(s.name).startsWith(q)).slice(0, MAX_NAME_MATCHES);
    if (!found.length) { setSpeciesMoves({ ids: null, loading: false, names: [] }); return; }
    let alive = true;
    setSpeciesMoves({ ids: null, loading: true, names: found.map((s) => s.name) });
    Promise.all(found.map((s) => loadSpeciesMoveIds(s.id))).then((sets) => {
      if (alive) setSpeciesMoves({ ids: new Set(sets.flatMap((x) => [...x])), loading: false, names: found.map((s) => s.name) });
    }, () => alive && setSpeciesMoves({ ids: null, loading: false, names: [] }));
    return () => { alive = false; };
  }, [deferred, data]);

  const items = useMemo<FillItem[]>(() => (views ?? []).map((v) => ({ key: v.key, status: moveDex.statusOf(v.key), eligible: v.eligibility === 'eligible' })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views, moveDex, version]);
  const list = useMemo(() => (views ? filterMoves(views, { ...f, query: deferred, onlyMissing: prefs.onlyMissing, onlyBank: prefs.onlyBank === true }, { statusOf: moveDex.statusOf, speciesMoveIds: speciesMoves.ids }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views, f, deferred, prefs.onlyMissing, prefs.onlyBank, moveDex, version, speciesMoves.ids]);
  const progress = useMemo(() => fillProgress(items), [items]);
  const byClass = useMemo(() => {
    const out = new Map<number, ReturnType<typeof fillProgress>>();
    for (const c of [2, 3, 1]) out.set(c, fillProgress(items.filter((_, i) => views![i]!.row.classId === c)));
    return out;
  }, [items, views]);
  const unverified = items.filter((i) => !i.eligible).length;

  const patch = (p: Partial<MoveFilters>) => setF((x) => ({ ...x, ...p }));
  const setMissing = (onlyMissing: boolean) => setFillPrefs((p) => setModuleFill(p, 'move-dex', { onlyMissing }));
  const setBank = (onlyBank: boolean) => setFillPrefs((p) => setModuleFill(p, 'move-dex', { onlyBank }));
  const bankTag = useBankTag(prefs.onlyBank === true, () => setBank(false));
  /** Limpa busca e filtros; a ordem escolhida continua. */
  const clearCuts = () => setFillPrefs((p) => setModuleFill(p, 'move-dex', { onlyMissing: false, onlyBank: false }));
  const clearAll = () => { setF((x) => ({ ...NO_MOVE_FILTERS, sort: x.sort })); clearCuts(); };
  useOpenParam(!!views && !!data, (key) => { if (views?.some((v) => v.key === key)) setOpen(key); });
  const step = (by: number) => { const i = list.findIndex((x) => x.key === open); const next = i < 0 ? undefined : list[i + by]; if (next) setOpen(next.key); };
  useCollectionShortcuts({
    search: () => searchField.current?.focus(),
    undo: () => replay(moveDex, 'undo'), redo: () => replay(moveDex, 'redo'),
    selectAll: () => setSelected(new Set(list.map((x) => x.key))),
    escape: () => {
      if (selected.size) setSelected(new Set()); else if (picking) setPicking(false); else if (open) setOpen(null); else return false;
      return true;
    },
    previous: () => step(-1), next: () => step(1),
  });

  if (loadError || dataError) {
    return <div className={style({ padding: 16 })}><InlineAlert variant="negative"><AlertHeading>Falha ao carregar os dados</AlertHeading><AlertContent>{loadError ?? dataError} <Button variant="secondary" onPress={() => window.location.reload()}>Tentar novamente</Button></AlertContent></InlineAlert></div>;
  }
  if (!views || !cat || !seed || !data) return <Loading />;

  const vgLabel = (id: number) => { const g = data.core.versionGroups.find((x) => x.id === id); return g ? data.core.versions.filter((v) => v.versionGroupId === id).map((v) => v.name ?? v.identifier).join(' / ') || g.identifier : String(id); };
  const tags: FilterTag[] = [
    f.type !== null && { label: `Tipo: ${TYPE_NAME[f.type] ?? f.type}`, clear: () => patch({ type: null }) },
    f.cls !== null && { label: `Categoria: ${CLASS_NAME[f.cls] ?? f.cls}`, clear: () => patch({ cls: null }) },
    f.generation !== null && { label: `Geração ${f.generation}`, clear: () => patch({ generation: null }) },
    f.vg !== null && { label: `Jogo: ${vgLabel(f.vg)}`, clear: () => patch({ vg: null }) },
    f.method !== null && { label: `Método: ${METHOD_LABEL[f.method] ?? f.method}`, clear: () => patch({ method: null }) },
    f.availability !== null && { label: AVAILABILITY_LABEL[f.availability], clear: () => patch({ availability: null }) },
    f.bank !== null && { label: `Bank: ${BANK_CLASS_LABEL[f.bank]}`, clear: () => patch({ bank: null }) },
    f.grade !== null && { label: `Evidência: ${({ documented: 'Documentado', inferred: 'Hipótese', unverified: 'Não verificado' } as Record<string, string>)[f.grade] ?? f.grade}`, clear: () => patch({ grade: null }) },
    f.eligibility !== null && { label: ELIGIBILITY_LABEL[f.eligibility], clear: () => patch({ eligibility: null }) },
    f.status !== null && { label: `Registro: ${STATUS_LABEL[f.status]}`, clear: () => patch({ status: null }) },
    ...bankTag,
  ].flatMap((x) => (x ? [x] : []));
  const hiddenCount = !list.length && deferred.trim() && (tags.length > 0 || prefs.onlyMissing || prefs.onlyBank === true) ? filterMoves(views, { ...NO_MOVE_FILTERS, query: deferred }, { statusOf: moveDex.statusOf, speciesMoveIds: speciesMoves.ids }).length : 0;
  const hidden = hiddenCount ? { count: hiddenCount, show: () => { setF((x) => ({ ...NO_MOVE_FILTERS, sort: x.sort, query: x.query })); clearCuts(); } } : undefined;
  const filtering = tags.length > 0 || f.query.trim() !== '' || prefs.onlyMissing || prefs.onlyBank === true;
  const current = open ? views.find((v) => v.key === open) ?? null : null;
  const gens = [...new Set(views.map((v) => v.row.generationId))].sort((a, b) => a - b);
  const vgs = data.core.versionGroups.filter((g) => views.some((v) => hasBit(v.row.vgMask, g.id - 1)));
  const keys = list.map((v) => v.key);
  const mode = prefs.mode;
  const learning = speciesMoves.loading ? ` · carregando aprendizado de ${speciesMoves.names.join(', ')}…` : speciesMoves.ids ? ` · incluindo aprendizes de ${speciesMoves.names.join(', ')}` : '';

  const searchBar = (
    <div role="group" aria-label="Filtros" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' })}>
      <BankToggle place="filters" value={prefs.onlyBank === true} onChange={setBank} />
      <Picker aria-label="Filtrar por tipo" selectedKey={f.type === null ? 'all' : String(f.type)} onSelectionChange={(k) => patch({ type: pick(k) === null ? null : Number(k) })} styles={style({ width: 140 })}
        items={all('Tipo: todos', Object.entries(TYPE_NAME).filter(([id]) => views.some((v) => v.row.typeId === Number(id))).map(([id, n]) => ({ id, name: n })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por categoria" selectedKey={f.cls === null ? 'all' : String(f.cls)} onSelectionChange={(k) => patch({ cls: pick(k) === null ? null : Number(k) })} styles={style({ width: 160 })}
        items={all('Categoria: todas', Object.entries(CLASS_NAME).map(([id, n]) => ({ id, name: n })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por geração de introdução" selectedKey={f.generation === null ? 'all' : String(f.generation)} onSelectionChange={(k) => patch({ generation: pick(k) === null ? null : Number(k) })} styles={style({ width: 150 })}
        items={all('Geração: todas', gens.map((g) => ({ id: String(g), name: `Geração ${g}` })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por jogo em que algum Pokémon aprende" selectedKey={f.vg === null ? 'all' : String(f.vg)} onSelectionChange={(k) => patch({ vg: pick(k) === null ? null : Number(k) })} styles={style({ width: 220 })}
        items={all('Jogo: todos', vgs.map((g) => ({ id: String(g.id), name: vgLabel(g.id) })))}>{editionItem}</Picker>
      <Picker aria-label="Filtrar por método de aprendizado" selectedKey={f.method === null ? 'all' : String(f.method)} onSelectionChange={(k) => patch({ method: pick(k) === null ? null : Number(k) })} styles={style({ width: 190 })}
        items={all('Método: todos', Object.entries(METHOD_LABEL).map(([id, n]) => ({ id, name: n })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por disponibilidade" selectedKey={f.availability ?? 'all'} onSelectionChange={(k) => patch({ availability: pick(k) as Availability | null })} styles={style({ width: 260 })}
        items={all('Disponibilidade: todas', (Object.keys(AVAILABILITY_LABEL) as Availability[]).map((a) => ({ id: a, name: AVAILABILITY_LABEL[a] })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por dependência do Bank" selectedKey={f.bank ?? 'all'} onSelectionChange={(k) => patch({ bank: pick(k) as BankClass | null })} styles={style({ width: 300 })}
        items={all('Bank: todas as situações', (Object.keys(BANK_CLASS_LABEL) as BankClass[]).map((a) => ({ id: a, name: BANK_CLASS_LABEL[a] })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por evidência" selectedKey={f.grade ?? 'all'} onSelectionChange={(k) => patch({ grade: pick(k) as MoveFilters['grade'] })} styles={style({ width: 190 })}
        items={all('Evidência: todas', [{ id: 'documented', name: 'Documentado' }, { id: 'inferred', name: 'Hipótese' }, { id: 'unverified', name: 'Não verificado' }])}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por elegibilidade para o denominador" selectedKey={f.eligibility ?? 'all'} onSelectionChange={(k) => patch({ eligibility: pick(k) as Eligibility | null })} styles={style({ width: 260 })}
        items={all('Elegibilidade: todas', (Object.keys(ELIGIBILITY_LABEL) as Eligibility[]).map((a) => ({ id: a, name: ELIGIBILITY_LABEL[a] })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por situação de registro" selectedKey={f.status ?? 'all'} onSelectionChange={(k) => patch({ status: pick(k) as MoveFilters['status'] })} styles={style({ width: 200 })}
        items={all('Registro: todos', Object.entries(STATUS_LABEL).map(([id, n]) => ({ id, name: n })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Ordenar por" selectedKey={f.sort} onSelectionChange={(k) => patch({ sort: String(k) as MoveSort })} styles={style({ width: 190 })}
        items={[{ id: 'urgency', name: 'Ordem: urgência' }, { id: 'number', name: 'Ordem: número' }, { id: 'name', name: 'Ordem: nome' }]}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
    </div>
  );

  const fillBar = <FillControls moduleId="move-dex" store={moveDex} items={items} filteredKeys={keys} selected={selected} onSelect={setSelected} noun="movimentos" />;
  const pendingKeys = new Set(items.filter((i) => i.eligible && i.status !== 'registered').map((i) => i.key));
  const pending = (key: string) => pendingKeys.has(key);
  const controls = current && <GuideBar ids={keys} current={current.key} pending={pending}
    title={current.row.name} visit={setOpen} close={wide ? () => setOpen(null) : undefined} art={<TypeTile typeId={current.row.typeId} size="L" />} />;
  const panel = current && (
    <Suspense fallback={<Loading />}>
      <MovePanel key={current.key} view={current} views={views} bootstrap={data} cat={cat} seed={seed} methodPrefs={methodPrefs} store={store} moveDex={moveDex} mode={mode} />
    </Suspense>
  );
  return (
    <div data-collection-layout="" className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      <CollectionHeader title="Move Dex" label="Registrados no HOME" done={progress.registered} total={progress.eligible} history={historyOf(moveDex)}
        brief={list.length !== views.length && `${num(list.length)} de ${plural(views.length, 'movimento', 'movimentos')}${learning}`}
        status={`${list.length === views.length ? plural(views.length, 'movimento', 'movimentos') : `${num(list.length)} de ${plural(views.length, 'movimento', 'movimentos')}`} · ${num(progress.eligible - progress.registered)} faltantes${learning}`} />
      <Toolbox label="Buscar movimentos" result={`Ver ${plural(list.length, 'movimento', 'movimentos')}`}
        search={<SearchField ref={searchField} aria-label="Pesquisar por movimento ou Pokémon" placeholder={searchHint('Movimento ou Pokémon')} value={f.query} onChange={(v) => patch({ query: v })} onSubmit={() => { if (list.length === 1 || (list.length && deferred.trim() && window.matchMedia('(min-width: 768px)').matches)) setOpen(list[0]!.key); }} styles={style({ width: { default: 'full', sm: 180 }, flexGrow: 1, maxWidth: { default: 'full', sm: 320 } })} />}
        toggles={<>
          <MissingToggle value={prefs.onlyMissing} onChange={setMissing} />
          <BankToggle value={prefs.onlyBank === true} onChange={setBank} />
          <SelectToggle value={picking} count={selected.size} onChange={setPicking} />
          {mode === 'missing' && <strong>Marcando pendentes</strong>}
        </>}
        tools={[
          { id: 'filters', label: filtersLabel(tags.length), content: () => searchBar },
          { id: 'combos', label: 'Combos', tall: true, content: () => <Suspense fallback={<Loading />}><Combos data={data} onlyBank={prefs.onlyBank === true} /></Suspense> },
          { id: 'types', label: 'Por tipo', content: (close) => <GamePanel noun={['tipo', 'tipos']} selected={f.type === null ? null : String(f.type)} onSelect={(id) => { patch({ type: id === null ? null : Number(id) }); close(); }}
            note="Movimentos de cada tipo que contam para o registro."
            rows={Object.entries(TYPE_NAME).flatMap(([id, name]) => { const own = views.filter((v) => v.eligibility === 'eligible' && v.row.typeId === Number(id)); return own.length ? [{ id, name, art: <TypeTile typeId={Number(id)} size="L" />, total: own.length, done: own.filter((v) => moveDex.statusOf(v.key) === 'registered').length }] : []; })} /> },
          { id: 'games', label: 'Por jogo', content: (close) => <GamePanel selected={f.vg === null ? null : String(f.vg)} onSelect={(id) => { patch({ vg: id === null ? null : Number(id) }); close(); }}
            note="Movimentos que algum Pokémon aprende em cada jogo. Um movimento conta em vários jogos."
            rows={vgs.map((g) => { const own = views.filter((v) => v.eligibility === 'eligible' && hasBit(v.row.vgMask, g.id - 1)); return { id: String(g.id), name: vgLabel(g.id), total: own.length, done: own.filter((v) => moveDex.statusOf(v.key) === 'registered').length }; })} /> },
          { id: 'bulk', label: 'Em massa', content: () => <>
            {fillBar}
            <Disclosure styles={style({ marginTop: 4 })}>
              <DisclosureTitle>Progresso por categoria</DisclosureTitle>
              <DisclosurePanel>
                <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 })}>
                  {[...byClass].map(([c, p]) => (
                    <Meter key={c} size="S" label={CLASS_NAME[c]!} value={p.registered} minValue={0} maxValue={Math.max(p.eligible, 1)} valueLabel={`${p.registered} de ${p.eligible} (${p.pending} pendentes)`} />
                  ))}
                </div>
              </DisclosurePanel>
            </Disclosure>
            <p>{cat.manifest.coverageNote}</p>
          </> },
        ]} />
      <ActiveFilters tags={tags} canClear={filtering} onClear={clearAll} />
      <div className={style({ display: 'flex', flexGrow: 1, minHeight: 0, gap: 8, paddingBottom: 8 })}>
        <ToggleList opens label="Move Dex" query={deferred} current={open} hidden={hidden} done="Registrado" picking={picking} clear={clearAll} store={moveDex} missing={mode === 'missing'}
          selected={selected} select={setSelected} details={setOpen}
          entries={list.map(v => ({ id:v.key, name:v.row.name, keys:[v.key], art:<TypeTile typeId={v.row.typeId} size="L" />, tag:<><TypeTag typeId={v.row.typeId} /><ClassGlyph classId={v.row.classId} /></>, facts:`${CLASS_NAME[v.row.classId] ?? '—'} · Geração ${v.row.generationId}`, outside:v.eligibility !== 'eligible' }))} />
        {wide && current && (
          <aside aria-label="Guia de obtenção do movimento" className={style({ width: 480, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg' })}>
            {controls}
            {panel}
          </aside>
        )}
      </div>
      <SelectionBar store={moveDex} items={items} keys={selected} count={selected.size} done="registrados" names={() => (views ?? []).filter((v) => selected.has(v.key)).map((v) => v.row.name)} onClear={() => setSelected(new Set())} />
      {!wide && (
        <DialogContainer onDismiss={() => setOpen(null)}>
          {current && <Dialog isDismissible size="L"><Heading>{current.row.name}</Heading><DialogContent>{controls}{panel}</DialogContent></Dialog>}
        </DialogContainer>
      )}
    </div>
  );
}
