import { useRowCompletion } from '../rowCompletion';
import { Suspense, lazy, useDeferredValue, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Meter } from '@react-spectrum/s2/Meter';
import { Button } from '@react-spectrum/s2/Button';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { DialogContainer, Dialog, Heading, Content as DialogContent } from '@react-spectrum/s2/Dialog';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { TableView, TableHeader, Column, TableBody, Row, Cell } from '@react-spectrum/s2/TableView';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import Close from '@react-spectrum/s2/icons/Close';
import { useApp } from '../../app/context';
import { useMediaQuery } from '../../app/routes';
import { useBootstrap } from '../../app/useCatalog';
import { Loading } from '../../app/App';
import { loadMvCatalog, type MvCatalog } from '../../catalog/mv';
import { loadMoves, loadSeed, loadSpeciesMoveIds } from '../../data/catalog';
import { fillProgress, controlChecked, controlLabel, nextStatus, type FillItem } from '../../domain/fill';
import {
  AVAILABILITY_LABEL, BANK_CLASS_LABEL, CLASS_NAME, ELIGIBILITY_LABEL, NO_MOVE_FILTERS, TYPE_NAME, buildViews, filterMoves, moveRowOf, hasBit,
  type Availability, type BankClass, type Eligibility, type MoveFilters, type MoveSort, type MoveView,
} from '../../domain/movedex';
import { evidenceLabel } from '../../domain/evidence';
import { normalizeText } from '../../domain/challenges';
import { FillControls } from '../../ui/FillControls';
import { METHOD_LABEL, STATUS_LABEL } from './labels';
import { ToastQueue } from '../../app/toasts';
import { setModuleFill } from '../../progress/fill-prefs';

const MovePanel = lazy(() => import('./MovePanel'));
type Seed = Awaited<ReturnType<typeof loadSeed>>;
type Opt = { id: string; name: string };
const all = (label: string, opts: Opt[]): Opt[] => [{ id: 'all', name: label }, ...opts];
const pick = (id: string | number | null) => (id === 'all' || id === null ? null : String(id));
const MAX_NAME_MATCHES = 3;

export default function MoveDex() {
  const completion = useRowCompletion();
  const { moveDex, methodPrefs, store, fillPrefs, setFillPrefs } = useApp();
  const { data, error: dataError } = useBootstrap();
  const version = useSyncExternalStore(moveDex.subscribe, moveDex.getVersion);
  const [views, setViews] = useState<MoveView[] | null>(null);
  const [cat, setCat] = useState<MvCatalog | null>(null);
  const [seed, setSeed] = useState<Seed | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [f, setF] = useState<MoveFilters>(NO_MOVE_FILTERS);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [speciesMoves, setSpeciesMoves] = useState<{ ids: Set<number> | null; loading: boolean; names: string[] }>({ ids: null, loading: false, names: [] });
  const deferred = useDeferredValue(f.query);
  const wide = useMediaQuery('(min-width: 1100px)');
  const prefs = fillPrefs.modules['move-dex'];

  useEffect(() => {
    let alive = true;
    Promise.all([loadMoves(), loadMvCatalog(), loadSeed()]).then(([m, c, s]) => {
      if (!alive) return;
      setCat(c); setSeed(s);
      setViews(buildViews(m.rows.map(moveRowOf), c, s.moveRegistrable));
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
  const list = useMemo(() => (views ? filterMoves(views, { ...f, query: deferred, onlyMissing: prefs.onlyMissing }, { statusOf: moveDex.statusOf, speciesMoveIds: speciesMoves.ids }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views, f, deferred, prefs.onlyMissing, moveDex, version, speciesMoves.ids]);
  const progress = useMemo(() => fillProgress(items), [items]);
  const byClass = useMemo(() => {
    const out = new Map<number, ReturnType<typeof fillProgress>>();
    for (const c of [2, 3, 1]) out.set(c, fillProgress(items.filter((_, i) => views![i]!.row.classId === c)));
    return out;
  }, [items, views]);
  const unverified = items.filter((i) => !i.eligible).length;

  if (loadError || dataError) {
    return <div className={style({ padding: 16 })}><InlineAlert variant="negative"><AlertHeading>Falha ao carregar os dados</AlertHeading><AlertContent>{loadError ?? dataError} <Button variant="secondary" onPress={() => window.location.reload()}>Tentar novamente</Button></AlertContent></InlineAlert></div>;
  }
  if (!views || !cat || !seed || !data) return <Loading />;

  const patch = (p: Partial<MoveFilters>) => setF((x) => ({ ...x, ...p }));
  const filtering = JSON.stringify({ ...f, query: '' }) !== JSON.stringify({ ...NO_MOVE_FILTERS, query: '' }) || prefs.onlyMissing;
  const current = open ? views.find((v) => v.key === open) ?? null : null;
  const gens = [...new Set(views.map((v) => v.row.generationId))].sort((a, b) => a - b);
  const vgs = data.core.versionGroups.filter((g) => views.some((v) => hasBit(v.row.vgMask, g.id - 1)));
  const vgLabel = (id: number) => { const g = data.core.versionGroups.find((x) => x.id === id); return g ? data.core.versions.filter((v) => v.versionGroupId === id).map((v) => v.name ?? v.identifier).join(' / ') || g.identifier : String(id); };
  const keys = list.map((v) => v.key);
  const mode = prefs.mode;
  const statusOf = (k: string) => moveDex.statusOf(k);
  const toggle = (v: MoveView) => { const r = moveDex.set(v.key, nextStatus(statusOf(v.key), mode)); if (!r.ok) ToastQueue.negative(r.error); };

  const searchBar = (
    <div role="search" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end', padding: 12 })}>
      <SearchField aria-label="Pesquisar por movimento ou Pokémon" placeholder="Movimento ou Pokémon" value={f.query} onChange={(v) => patch({ query: v })} styles={style({ width: 240, flexGrow: 1, maxWidth: 340 })} />
      <Picker aria-label="Filtrar por tipo" selectedKey={f.type === null ? 'all' : String(f.type)} onSelectionChange={(k) => patch({ type: pick(k) === null ? null : Number(k) })} styles={style({ width: 140 })}
        items={all('Tipo: todos', Object.entries(TYPE_NAME).filter(([id]) => views.some((v) => v.row.typeId === Number(id))).map(([id, n]) => ({ id, name: n })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por categoria" selectedKey={f.cls === null ? 'all' : String(f.cls)} onSelectionChange={(k) => patch({ cls: pick(k) === null ? null : Number(k) })} styles={style({ width: 160 })}
        items={all('Categoria: todas', Object.entries(CLASS_NAME).map(([id, n]) => ({ id, name: n })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por geração de introdução" selectedKey={f.generation === null ? 'all' : String(f.generation)} onSelectionChange={(k) => patch({ generation: pick(k) === null ? null : Number(k) })} styles={style({ width: 150 })}
        items={all('Geração: todas', gens.map((g) => ({ id: String(g), name: `Geração ${g}` })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por jogo em que algum Pokémon aprende" selectedKey={f.vg === null ? 'all' : String(f.vg)} onSelectionChange={(k) => patch({ vg: pick(k) === null ? null : Number(k) })} styles={style({ width: 220 })}
        items={all('Jogo: todos', vgs.map((g) => ({ id: String(g.id), name: vgLabel(g.id) })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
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
      {(filtering || f.query) && <ActionButton isQuiet onPress={() => { setF(NO_MOVE_FILTERS); setFillPrefs((p) => setModuleFill(p, 'move-dex', { onlyMissing: false })); }}>Limpar filtros</ActionButton>}
    </div>
  );

  const fillBar = <FillControls moduleId="move-dex" store={moveDex} items={items} filteredKeys={keys} selected={selected} onSelect={setSelected} noun="movimentos" />;
  const panel = current && (
    <Suspense fallback={<Loading />}>
      <MovePanel key={current.key} view={current} bootstrap={data} cat={cat} seed={seed} methodPrefs={methodPrefs} store={store} moveDex={moveDex} mode={mode} />
    </Suspense>
  );
  const rows = list.map((v) => ({ id: v.key, v }));
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingX: 12, paddingTop: 8 })}>
        <h1 className={style({ font: 'heading', margin: 0, marginEnd: 8 })}>Move Dex</h1>
        <span role="status" aria-live="polite" className={style({ font: 'body-sm', color: 'neutral-subdued' })}>
          {list.length} de {views.length} movimentos{speciesMoves.loading ? ` · carregando aprendizado de ${speciesMoves.names.join(', ')}…` : speciesMoves.ids ? ` · incluindo aprendizes de ${speciesMoves.names.join(', ')}` : ''}
        </span>
        <Meter size="S" label="Registrados (confirmados no HOME, elegíveis)" value={progress.registered} minValue={0} maxValue={Math.max(progress.eligible, 1)} valueLabel={`${progress.registered} de ${progress.eligible}`} styles={style({ width: 300, maxWidth: 'full' })} />
      </div>
      {wide ? <p className={style({ font: 'body-sm', color: 'neutral-subdued', margin: 0, paddingX: 12 })} role="note">
        Catálogo parcial ({cat.manifest.catalogVersion}). O denominador conta só os {progress.eligible} movimentos comuns cobertos pela regra geral <strong>documentada pela comunidade</strong> (não oficial); {unverified} movimentos (Z-Moves, Max Moves, Shadow, exclusivos, sem aprendizes e Struggle) ficam fora dele, mas consultáveis. Registro é declaração sua: o aplicativo não lê o HOME. {cat.manifest.coverageNote}
      </p> : <Disclosure styles={style({ marginX: 12, marginTop: 4 })}><DisclosureTitle>Cobertura e avisos</DisclosureTitle><DisclosurePanel><p className={style({ font: 'body-sm', color: 'neutral-subdued', margin: 0, paddingX: 12 })} role="note">
        Catálogo parcial ({cat.manifest.catalogVersion}). O denominador conta só os {progress.eligible} movimentos comuns cobertos pela regra geral <strong>documentada pela comunidade</strong> (não oficial); {unverified} movimentos (Z-Moves, Max Moves, Shadow, exclusivos, sem aprendizes e Struggle) ficam fora dele, mas consultáveis. Registro é declaração sua: o aplicativo não lê o HOME. {cat.manifest.coverageNote}
      </p></DisclosurePanel></Disclosure>}
      <Disclosure styles={style({ marginX: 12, marginTop: 4 })}>
        <DisclosureTitle>Progresso por categoria</DisclosureTitle>
        <DisclosurePanel>
          <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 })}>
            {[...byClass].map(([c, p]) => (
              <Meter key={c} size="S" label={CLASS_NAME[c]!} value={p.registered} minValue={0} maxValue={Math.max(p.eligible, 1)} valueLabel={`${p.registered} de ${p.eligible} (${p.pending} pendentes)`} />
            ))}
          </div>
        </DisclosurePanel>
      </Disclosure>
      {wide ? <div className={style({ paddingX: 12, paddingY: 4 })}>{fillBar}</div> : <Disclosure styles={style({ marginX: 12 })}><DisclosureTitle>Preenchimento e marcação em massa</DisclosureTitle><DisclosurePanel>{fillBar}</DisclosurePanel></Disclosure>}
      {!wide ? <Disclosure styles={style({ marginX: 12 })}><DisclosureTitle>{filtering ? 'Busca e filtros (ativos)' : 'Busca e filtros'}</DisclosureTitle><DisclosurePanel>{searchBar}</DisclosurePanel></Disclosure> : searchBar}
      <div className={style({ display: 'flex', flexGrow: 1, minHeight: 0, gap: 8, paddingX: 8, paddingBottom: 8 })}>
        <section {...completion.handlers(moveDex, id => keys.includes(id) ? [id] : [])} aria-label="Checklist de movimentos" className={style({ flexGrow: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' })}>
          <TableView aria-label="Checklist da Move Dex" density="compact" overflowMode="truncate" selectionMode="multiple"
            selectedKeys={selected} onSelectionChange={(k) => setSelected(k === 'all' ? new Set(keys) : new Set([...k].map(String)))}
            styles={style({ width: 'full', height: 'full' })}>
            <TableHeader>
              <Column id="name" isRowHeader width={190} minWidth={140}>Movimento</Column>
              <Column id="mark" width={110} minWidth={90}>{controlLabel(mode)}</Column>
              <Column id="type" width={90} minWidth={70}>Tipo</Column>
              <Column id="cat" width={90} minWidth={70}>Categoria</Column>
              <Column id="gen" width={60} minWidth={50}>Ger.</Column>
              <Column id="elig" width={190} minWidth={120}>Elegibilidade</Column>
              <Column id="bank" width={280} minWidth={150}>Bank / disponibilidade</Column>
              <Column id="ev" width={110} minWidth={90}>Evidência</Column>
              <Column id="status" width={110} minWidth={90}>Registro</Column>
            </TableHeader>
            <TableBody items={rows} dependencies={[version, mode]} renderEmptyState={() => <div className={style({ padding: 24, textAlign: 'center' })}>Nenhum movimento corresponde à busca e aos filtros.</div>}>
              {({ v }) => (
                <Row data-completion-id={v.key} id={v.key} textValue={v.row.name}>
                  <Cell><ActionButton isQuiet size="S" onPress={e => completion.openGuide(() => setOpen(v.key), e.pointerType === 'mouse')} aria-label={`Abrir guia de ${v.row.name}`}>{v.row.name}</ActionButton></Cell>
                  <Cell><Checkbox aria-label={`${controlLabel(mode)}: ${v.row.name}`} isSelected={controlChecked(statusOf(v.key), mode)} onChange={() => toggle(v)} /></Cell>
                  <Cell>{TYPE_NAME[v.row.typeId] ?? v.row.typeId}</Cell>
                  <Cell>{CLASS_NAME[v.row.classId] ?? v.row.classId}</Cell>
                  <Cell>{v.row.generationId}</Cell>
                  <Cell>{ELIGIBILITY_LABEL[v.eligibility]}</Cell>
                  <Cell>{BANK_CLASS_LABEL[v.bank]}</Cell>
                  <Cell>{evidenceLabel(v.grade)}</Cell>
                  <Cell>{STATUS_LABEL[statusOf(v.key)]}</Cell>
                </Row>
              )}
            </TableBody>
          </TableView>
        </section>
        {wide && current && (
          <aside aria-label="Guia de obtenção do movimento" className={style({ width: 480, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg' })}>
            <div className={style({ display: 'flex', justifyContent: 'end', padding: 4 })}><ActionButton isQuiet aria-label="Fechar guia" onPress={() => setOpen(null)}><Close /></ActionButton></div>
            {panel}
          </aside>
        )}
      </div>
      {!wide && (
        <DialogContainer onDismiss={() => setOpen(null)}>
          {current && <Dialog isDismissible size="L"><Heading>{current.row.name}</Heading><DialogContent>{panel}</DialogContent></Dialog>}
        </DialogContainer>
      )}
    </div>
  );
}
