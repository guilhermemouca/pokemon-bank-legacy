import { num, plural } from '../../domain/text';
import { titleCase } from '../../domain/text';
import { useDetailLayout } from '../../app/useDetailLayout';
import { editionItem } from '../../ui/Edition';
import { ToggleList } from '../ToggleList';
import { useOpenParam, useSessionState } from '../../app/session';
import { Faces, type Face } from '../../ui/Faces';
import { Tile } from '../../ui/Tile';
import Properties from '@react-spectrum/s2/icons/Properties';
import { Suspense, lazy, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import type { TextFieldRef } from '@react-spectrum/s2/TextField';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Meter } from '@react-spectrum/s2/Meter';
import { Button } from '@react-spectrum/s2/Button';
import { Switch } from '@react-spectrum/s2/Switch';
import { GamePanel } from '../../ui/GameProgress';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { DialogContainer, Dialog, Heading, Content as DialogContent } from '@react-spectrum/s2/Dialog';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { GuideBar } from '../../ui/GuideBar';
import { useApp } from '../../app/context';
import { useBootstrap } from '../../app/useCatalog';
import { Loading } from '../../app/App';
import type { AbCatalog } from '../../catalog/ab';
import { loadAbilityViews } from '../../data/views';
import { fillProgress, controlChecked, controlLabel, nextStatus, type FillItem } from '../../domain/fill';
import {
  ABILITY_BANK_LABEL, CATEGORY_LABEL, ELIGIBILITY_LABEL, NO_ABILITY_FILTERS, ROUTE_METHOD_LABEL, filterAbilities,
  type AbilityBankClass, type AbilityCategory, type AbilityFilters, type AbilitySort, type AbilityView, type Eligibility, type RouteMethod,
} from '../../domain/abilitydex';
import { AVAILABILITY_LABEL, type Availability } from '../../domain/movedex';
import { POSSESSED_STATES } from '../../domain/movedex-owned';
import { evidenceLabel } from '../../domain/evidence';
import { FillControls } from '../../ui/FillControls';
import { SelectionBar } from '../../ui/SelectionBar';
import { Toolbox } from '../../ui/Toolbox';
import { ActiveFilters, BankToggle, CollectionHeader, MissingToggle, SelectToggle, filtersLabel, historyOf, replay, useBankTag, type FilterTag } from '../../ui/Collection';
import { searchHint, useCollectionShortcuts } from '../../ui/shortcuts';
import { STATUS_LABEL } from './labels';
import { setModuleFill } from '../../progress/fill-prefs';

const AbilityPanel = lazy(() => import('./AbilityPanel'));
const Combos = lazy(() => import('../combos/Combos'));
type Opt = { id: string; name: string };
const all = (label: string, opts: Opt[]): Opt[] => [{ id: 'all', name: label }, ...opts];
/** Um rosto por espécie, na ordem da Pokédex, para ilustrar quem tem a habilidade. */
const facesOf = (v: AbilityView): Face[] => {
  const out = new Map<number, Face>();
  for (const h of v.holders) if (!out.has(h.speciesId)) out.set(h.speciesId, { id: h.pokemonId, species: h.speciesId });
  return [...out.values()].sort((a, b) => a.species! - b.species!);
};
const pick = (id: string | number | null) => (id === 'all' || id === null ? null : String(id));

/** Ability Dex: checklist de habilidades com preenchimento reutilizado da Move Dex (RegistryStore + FillControls). */
export default function AbilityDex() {

  const { abilityDex, methodPrefs, store, fillPrefs, setFillPrefs, crossLinks } = useApp();
  useSyncExternalStore(crossLinks.subscribe, crossLinks.getVersion);
  const { data, error: dataError } = useBootstrap();
  const version = useSyncExternalStore(abilityDex.subscribe, abilityDex.getVersion);
  const storeVersion = useSyncExternalStore(store.subscribe, store.getVersion);
  const [views, setViews] = useState<AbilityView[] | null>(null);
  const [cat, setCat] = useState<AbCatalog | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [f, setF] = useSessionState<AbilityFilters>('pbl-filters-ability-dex', NO_ABILITY_FILTERS);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const deferred = useDeferredValue(f.query);
  const [picking, setPicking] = useState(false);
  const searchField = useRef<TextFieldRef>(null);
  const wide = useDetailLayout(500);
  const prefs = fillPrefs.modules['ability-dex'];

  useEffect(() => {
    if (!data) return;
    let alive = true;
    loadAbilityViews(data).then((a) => {
      if (!alive) return;
      setCat(a.cat); setViews(a.views);
    }, (e: Error) => alive && setLoadError(e.message));
    return () => { alive = false; };
  }, [data]);

  const ownedSpecies = useMemo(() => {
    const set = new Set<string>();
    for (const [key, g] of store.entries()) if (POSSESSED_STATES.has(g.state)) set.add(key.split('/')[0]!);
    return set;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, storeVersion]);

  const items = useMemo<FillItem[]>(() => (views ?? []).map((v) => ({ key: v.key, status: abilityDex.statusOf(v.key), eligible: v.eligibility === 'eligible' })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views, abilityDex, version]);
  const list = useMemo(() => (views ? filterAbilities(views, { ...f, query: deferred, onlyMissing: prefs.onlyMissing, onlyBank: prefs.onlyBank === true }, { statusOf: abilityDex.statusOf, ownedSpecies }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views, f, deferred, prefs.onlyMissing, prefs.onlyBank, abilityDex, version, ownedSpecies]);
  const progress = useMemo(() => fillProgress(items), [items]);
  const byCategory = useMemo(() => {
    const out = new Map<AbilityCategory, ReturnType<typeof fillProgress>>();
    for (const c of Object.keys(CATEGORY_LABEL) as AbilityCategory[]) {
      const sub = items.filter((_, i) => views![i]!.category === c);
      if (sub.some((i) => i.eligible)) out.set(c, fillProgress(sub));
    }
    return out;
  }, [items, views]);
  const unverified = items.filter((i) => !i.eligible).length;

  const patch = (p: Partial<AbilityFilters>) => setF((x) => ({ ...x, ...p }));
  const setMissing = (onlyMissing: boolean) => setFillPrefs((p) => setModuleFill(p, 'ability-dex', { onlyMissing }));
  const setBank = (onlyBank: boolean) => setFillPrefs((p) => setModuleFill(p, 'ability-dex', { onlyBank }));
  const bankTag = useBankTag(prefs.onlyBank === true, () => setBank(false));
  /** Limpa busca e filtros; a ordem escolhida continua. */
  const clearCuts = () => setFillPrefs((p) => setModuleFill(p, 'ability-dex', { onlyMissing: false, onlyBank: false }));
  const clearAll = () => { setF((x) => ({ ...NO_ABILITY_FILTERS, sort: x.sort })); clearCuts(); };
  useOpenParam(!!views && !!data, (key) => { if (views?.some((v) => v.key === key)) setOpen(key); });
  const step = (by: number) => { const i = list.findIndex((x) => x.key === open); const next = i < 0 ? undefined : list[i + by]; if (next) setOpen(next.key); };
  useCollectionShortcuts({
    search: () => searchField.current?.focus(),
    undo: () => replay(abilityDex, 'undo'), redo: () => replay(abilityDex, 'redo'),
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
  if (!views || !cat || !data) return <Loading />;

  const vgLabel = (id: number) => { const g = data.core.versionGroups.find((x) => x.id === id); return g ? data.core.versions.filter((v) => v.versionGroupId === id).map((v) => v.name ?? titleCase(v.identifier)).join(' / ') || titleCase(g.identifier) : String(id); };
  const tags: FilterTag[] = [
    f.generation !== null && { label: `Geração ${f.generation}`, clear: () => patch({ generation: null }) },
    f.vg !== null && { label: `Jogo: ${vgLabel(f.vg)}`, clear: () => patch({ vg: null }) },
    f.method !== null && { label: `Método: ${ROUTE_METHOD_LABEL[f.method]}`, clear: () => patch({ method: null }) },
    f.category !== null && { label: CATEGORY_LABEL[f.category], clear: () => patch({ category: null }) },
    f.availability !== null && { label: AVAILABILITY_LABEL[f.availability], clear: () => patch({ availability: null }) },
    f.bank !== null && { label: `Bank: ${ABILITY_BANK_LABEL[f.bank]}`, clear: () => patch({ bank: null }) },
    f.grade !== null && { label: `Evidência: ${({ documented: 'Documentado', inferred: 'Hipótese', unverified: 'Não verificado' } as Record<string, string>)[f.grade] ?? f.grade}`, clear: () => patch({ grade: null }) },
    f.eligibility !== null && { label: ELIGIBILITY_LABEL[f.eligibility], clear: () => patch({ eligibility: null }) },
    f.status !== null && { label: `Registro: ${STATUS_LABEL[f.status]}`, clear: () => patch({ status: null }) },
    f.ownedChange && { label: 'Possuídos com rota de alteração', clear: () => patch({ ownedChange: false }) },
    ...bankTag,
  ].flatMap((x) => (x ? [x] : []));
  const hiddenCount = !list.length && deferred.trim() && (tags.length > 0 || prefs.onlyMissing || prefs.onlyBank === true) ? filterAbilities(views, { ...NO_ABILITY_FILTERS, query: deferred }, { statusOf: abilityDex.statusOf, ownedSpecies }).length : 0;
  const hidden = hiddenCount ? { count: hiddenCount, show: () => { setF((x) => ({ ...NO_ABILITY_FILTERS, sort: x.sort, query: x.query })); clearCuts(); } } : undefined;
  const filtering = tags.length > 0 || f.query.trim() !== '' || prefs.onlyMissing || prefs.onlyBank === true;
  const current = open ? views.find((v) => v.key === open) ?? null : null;
  const gens = [...new Set(views.map((v) => v.row.generationId))].sort((a, b) => a - b);
  const vgs = [...new Set(views.flatMap((v) => v.games))].sort((a, b) => a - b);
  const keys = list.map((v) => v.key);
  const mode = prefs.mode;
  const note = (
    <p className={style({ font: 'body-sm', color: 'neutral-subdued', margin: 0 })} role="note">
      Catálogo parcial ({cat.manifest.catalogVersion}). <strong>Hipótese do projeto</strong> · {progress.eligible} habilidades com Pokémon armazenáveis na série principal. Outras {unverified} ficam fora da contagem. O registro é manual. {cat.manifest.coverageNote}
    </p>
  );

  const searchBar = (
    <div role="group" aria-label="Filtros" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' })}>
      <BankToggle place="filters" value={prefs.onlyBank === true} onChange={setBank} />
      <Picker aria-label="Filtrar por geração de introdução" selectedKey={f.generation === null ? 'all' : String(f.generation)} onSelectionChange={(k) => patch({ generation: pick(k) === null ? null : Number(k) })} styles={style({ width: 150 })}
        items={all('Geração: todas', gens.map((g) => ({ id: String(g), name: `Geração ${g}` })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por jogo de uma rota de obtenção" selectedKey={f.vg === null ? 'all' : String(f.vg)} onSelectionChange={(k) => patch({ vg: pick(k) === null ? null : Number(k) })} styles={style({ width: 230 })}
        items={all('Jogo: todos', vgs.map((g) => ({ id: String(g), name: vgLabel(g) })))}>{editionItem}</Picker>
      <Picker aria-label="Filtrar por método de obtenção" selectedKey={f.method ?? 'all'} onSelectionChange={(k) => patch({ method: pick(k) as RouteMethod | null })} styles={style({ width: 280 })}
        items={all('Método: todos', (Object.keys(ROUTE_METHOD_LABEL) as RouteMethod[]).map((m) => ({ id: m, name: ROUTE_METHOD_LABEL[m] })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por categoria" selectedKey={f.category ?? 'all'} onSelectionChange={(k) => patch({ category: pick(k) as AbilityCategory | null })} styles={style({ width: 280 })}
        items={all('Categoria: todas', (Object.keys(CATEGORY_LABEL) as AbilityCategory[]).map((c) => ({ id: c, name: CATEGORY_LABEL[c] })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por disponibilidade" selectedKey={f.availability ?? 'all'} onSelectionChange={(k) => patch({ availability: pick(k) as Availability | null })} styles={style({ width: 260 })}
        items={all('Disponibilidade: todas', (['switch', 'bank-only', 'historical', 'unknown'] as Availability[]).map((a) => ({ id: a, name: AVAILABILITY_LABEL[a] })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por dependência do Bank" selectedKey={f.bank ?? 'all'} onSelectionChange={(k) => patch({ bank: pick(k) as AbilityBankClass | null })} styles={style({ width: 320 })}
        items={all('Bank: todas as situações', (Object.keys(ABILITY_BANK_LABEL) as AbilityBankClass[]).map((a) => ({ id: a, name: ABILITY_BANK_LABEL[a] })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por evidência" selectedKey={f.grade ?? 'all'} onSelectionChange={(k) => patch({ grade: pick(k) as AbilityFilters['grade'] })} styles={style({ width: 190 })}
        items={all('Evidência: todas', [{ id: 'documented', name: 'Documentado' }, { id: 'inferred', name: 'Hipótese' }, { id: 'unverified', name: 'Não verificado' }])}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por elegibilidade" selectedKey={f.eligibility ?? 'all'} onSelectionChange={(k) => patch({ eligibility: pick(k) as Eligibility | null })} styles={style({ width: 260 })}
        items={all('Elegibilidade: todas', (Object.keys(ELIGIBILITY_LABEL) as Eligibility[]).map((a) => ({ id: a, name: ELIGIBILITY_LABEL[a] })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por situação de registro" selectedKey={f.status ?? 'all'} onSelectionChange={(k) => patch({ status: pick(k) as AbilityFilters['status'] })} styles={style({ width: 200 })}
        items={all('Registro: todos', Object.entries(STATUS_LABEL).map(([id, n]) => ({ id, name: n })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Ordenar por" selectedKey={f.sort} onSelectionChange={(k) => patch({ sort: String(k) as AbilitySort })} styles={style({ width: 190 })}
        items={[{ id: 'urgency', name: 'Ordem: urgência' }, { id: 'number', name: 'Ordem: número' }, { id: 'name', name: 'Ordem: nome' }]}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Switch isSelected={f.ownedChange} onChange={(v) => patch({ ownedChange: v })}>Só com exemplar possuído e rota de alteração</Switch>
    </div>
  );

  const art = (v: AbilityView) => { const faces = facesOf(v).slice(0, 2); return faces.length ? <Faces sprites={data.sprites} faces={faces} /> : <Tile tone="gray" size="L"><Properties /></Tile>; };
  const fillBar = <FillControls moduleId="ability-dex" store={abilityDex} items={items} filteredKeys={keys} selected={selected} onSelect={setSelected} noun="habilidades" done="registradas" />;
  const pendingKeys = new Set(items.filter((i) => i.eligible && i.status !== 'registered').map((i) => i.key));
  const pending = (key: string) => pendingKeys.has(key);
  const controls = current && <GuideBar ids={keys} current={current.key} pending={pending}
    title={current.name} visit={setOpen} close={wide ? () => setOpen(null) : undefined} art={art(current)} />;
  const panel = current && (
    <Suspense fallback={<Loading />}>
      <AbilityPanel key={current.key} view={current} views={views} bootstrap={data} cat={cat} methodPrefs={methodPrefs} store={store} abilityDex={abilityDex} mode={mode} ownedSpecies={ownedSpecies} />
    </Suspense>
  );
  return (
    <div data-collection-layout="" className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      <CollectionHeader title="Ability Dex" label="Registradas no HOME" done={progress.registered} total={progress.eligible} history={historyOf(abilityDex)}
        brief={list.length !== views.length && `${num(list.length)} de ${plural(views.length, 'habilidade', 'habilidades')}`}
        status={`${list.length === views.length ? plural(views.length, 'habilidade', 'habilidades') : `${num(list.length)} de ${plural(views.length, 'habilidade', 'habilidades')}`} · ${num(progress.eligible - progress.registered)} faltantes`} />
      <Toolbox label="Buscar habilidades" result={`Ver ${plural(list.length, 'habilidade', 'habilidades')}`}
        search={<SearchField ref={searchField} aria-label="Pesquisar por habilidade ou Pokémon" placeholder={searchHint('Habilidade ou Pokémon')} value={f.query} onChange={(v) => patch({ query: v })} onSubmit={() => { if (list.length === 1 || (list.length && deferred.trim() && window.matchMedia('(min-width: 768px)').matches)) setOpen(list[0]!.key); }} styles={style({ width: { default: 'full', sm: 180 }, flexGrow: 1, maxWidth: { default: 'full', sm: 320 } })} />}
        toggles={<>
          <MissingToggle value={prefs.onlyMissing} onChange={setMissing} />
          <BankToggle value={prefs.onlyBank === true} onChange={setBank} />
          <SelectToggle value={picking} count={selected.size} onChange={setPicking} />
          {mode === 'missing' && <strong>Marcando pendentes</strong>}
        </>}
        tools={[
          { id: 'filters', label: filtersLabel(tags.length), content: () => searchBar },
          { id: 'combos', label: 'Combos', tall: true, content: () => <Suspense fallback={<Loading />}><Combos data={data} onlyBank={prefs.onlyBank === true} /></Suspense> },
          { id: 'games', label: 'Por jogo', content: (close) => <GamePanel selected={f.vg === null ? null : String(f.vg)} onSelect={(id) => { patch({ vg: id === null ? null : Number(id) }); close(); }}
            note="Habilidades com rota de obtenção em cada jogo. Uma habilidade conta em vários jogos."
            rows={vgs.map((g) => { const own = views.filter((v) => v.eligibility === 'eligible' && v.games.includes(g)); return { id: String(g), name: vgLabel(g), total: own.length, done: own.filter((v) => abilityDex.statusOf(v.key) === 'registered').length }; })} /> },
          { id: 'bulk', label: 'Em massa', content: () => <>
            {fillBar}
            <Disclosure styles={style({ marginTop: 4 })}>
              <DisclosureTitle>Progresso por categoria</DisclosureTitle>
              <DisclosurePanel>
                <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 })}>
                  {[...byCategory].map(([c, p]) => (
                    <Meter key={c} size="S" label={CATEGORY_LABEL[c]} value={p.registered} minValue={0} maxValue={Math.max(p.eligible, 1)} valueLabel={`${p.registered} de ${p.eligible} (${p.pending} pendentes)`} />
                  ))}
                </div>
              </DisclosurePanel>
            </Disclosure>
            {note}
          </> },
        ]} />
      <ActiveFilters tags={tags} canClear={filtering} onClear={clearAll} />
      <div className={style({ display: 'flex', flexGrow: 1, minHeight: 0, gap: 8, paddingBottom: 8 })}>
        <ToggleList opens artSize="two" label="Ability Dex" query={deferred} current={open} hidden={hidden} done="Registrada" picking={picking} clear={clearAll} store={abilityDex} missing={mode === 'missing'}
          selected={selected} select={setSelected} details={setOpen}
          entries={list.map(v => ({ id:v.key, name:v.name, art:art(v), keys:[v.key], facts:`Geração ${v.row.generationId} · ${v.holders.length} Pokémon`, outside:v.eligibility !== 'eligible', suggested:crossLinks.has(`ab:${v.key}`) }))} />
        {wide && current && (
          <aside aria-label="Guia de obtenção da habilidade" className={style({ width: 500, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg' })}>
            {controls}
            {panel}
          </aside>
        )}
      </div>
      <SelectionBar store={abilityDex} items={items} keys={selected} count={selected.size} done="registradas" names={() => (views ?? []).filter((v) => selected.has(v.key)).map((v) => v.name)} onClear={() => setSelected(new Set())} />
      {!wide && (
        <DialogContainer onDismiss={() => setOpen(null)}>
          {current && <Dialog isDismissible size="L"><Heading>{current.name}</Heading><DialogContent>{controls}{panel}</DialogContent></Dialog>}
        </DialogContainer>
      )}
    </div>
  );
}
