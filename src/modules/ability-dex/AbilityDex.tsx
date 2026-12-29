import { num } from '../../domain/text';
import { titleCase } from '../../domain/text';
import { useDetailLayout } from '../../app/useDetailLayout';
import { editionItem } from '../../ui/Edition';
import { ToggleList } from '../ToggleList';
import { Suspense, lazy, useDeferredValue, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Meter } from '@react-spectrum/s2/Meter';
import { Button } from '@react-spectrum/s2/Button';
import { Switch } from '@react-spectrum/s2/Switch';
import { GameDisclosure } from '../../ui/GameProgress';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { DialogContainer, Dialog, Heading, Content as DialogContent } from '@react-spectrum/s2/Dialog';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { GuideBar } from '../../ui/GuideBar';
import { useApp } from '../../app/context';
import { useBootstrap } from '../../app/useCatalog';
import { Loading } from '../../app/App';
import { loadAbCatalog, type AbCatalog } from '../../catalog/ab';
import { loadAbilities, loadAbilityMap, loadForms, loadPokemonTable, loadSpeciesBank } from '../../data/catalog';
import { fillProgress, controlChecked, controlLabel, nextStatus, type FillItem } from '../../domain/fill';
import {
  ABILITY_BANK_LABEL, CATEGORY_LABEL, ELIGIBILITY_LABEL, NO_ABILITY_FILTERS, ROUTE_METHOD_LABEL, abilityRowOf, availabilityOfAbility, buildAbilityViews, filterAbilities,
  type AbilityBankClass, type AbilityCategory, type AbilityFilters, type AbilitySort, type AbilityView, type Eligibility, type RouteMethod,
} from '../../domain/abilitydex';
import { AVAILABILITY_LABEL, type Availability } from '../../domain/movedex';
import { POSSESSED_STATES } from '../../domain/movedex-owned';
import { evidenceLabel } from '../../domain/evidence';
import { FillControls } from '../../ui/FillControls';
import { STATUS_LABEL } from './labels';
import { setModuleFill } from '../../progress/fill-prefs';

const AbilityPanel = lazy(() => import('./AbilityPanel'));
type Opt = { id: string; name: string };
const all = (label: string, opts: Opt[]): Opt[] => [{ id: 'all', name: label }, ...opts];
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
  const [f, setF] = useState<AbilityFilters>(NO_ABILITY_FILTERS);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const deferred = useDeferredValue(f.query);
  const wide = useDetailLayout(500);
  const prefs = fillPrefs.modules['ability-dex'];

  useEffect(() => {
    if (!data) return;
    let alive = true;
    Promise.all([loadAbilities(), loadAbilityMap(), loadPokemonTable(), loadForms(), loadSpeciesBank(), loadAbCatalog()]).then(([a, map, pk, forms, sb, c]) => {
      if (!alive) return;
      setCat(c);
      setViews(buildAbilityViews({
        rows: a.rows.map(abilityRowOf), map, pokemon: pk.rows, forms, speciesBank: sb, cat: c,
        speciesName: new Map(data.species.map((s) => [s.id, { identifier: s.identifier, name: s.name }])),
        vgGeneration: new Map(data.core.versionGroups.map((g) => [g.id, g.generationId])),
      }));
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
  const list = useMemo(() => (views ? filterAbilities(views, { ...f, query: deferred, onlyMissing: prefs.onlyMissing }, { statusOf: abilityDex.statusOf, ownedSpecies }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views, f, deferred, prefs.onlyMissing, abilityDex, version, ownedSpecies]);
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

  if (loadError || dataError) {
    return <div className={style({ padding: 16 })}><InlineAlert variant="negative"><AlertHeading>Falha ao carregar os dados</AlertHeading><AlertContent>{loadError ?? dataError} <Button variant="secondary" onPress={() => window.location.reload()}>Tentar novamente</Button></AlertContent></InlineAlert></div>;
  }
  if (!views || !cat || !data) return <Loading />;

  const patch = (p: Partial<AbilityFilters>) => setF((x) => ({ ...x, ...p }));
  const filtering = JSON.stringify({ ...f, query: '' }) !== JSON.stringify({ ...NO_ABILITY_FILTERS, query: '' }) || prefs.onlyMissing;
  const current = open ? views.find((v) => v.key === open) ?? null : null;
  const gens = [...new Set(views.map((v) => v.row.generationId))].sort((a, b) => a - b);
  const vgLabel = (id: number) => { const g = data.core.versionGroups.find((x) => x.id === id); return g ? data.core.versions.filter((v) => v.versionGroupId === id).map((v) => v.name ?? titleCase(v.identifier)).join(' / ') || titleCase(g.identifier) : String(id); };
  const vgs = [...new Set(views.flatMap((v) => v.games))].sort((a, b) => a - b);
  const keys = list.map((v) => v.key);
  const mode = prefs.mode;
  const note = (
    <p className={style({ font: 'body-sm', color: 'neutral-subdued', margin: 0 })} role="note">
      Catálogo parcial ({cat.manifest.catalogVersion}). <strong>Hipótese do projeto</strong> · {progress.eligible} habilidades com Pokémon armazenáveis na série principal. Outras {unverified} ficam fora da contagem. O registro é manual. {cat.manifest.coverageNote}
    </p>
  );

  const searchBar = (
    <div role="search" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingY: 12 })}>
      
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

  const fillBar = <FillControls moduleId="ability-dex" store={abilityDex} items={items} filteredKeys={keys} selected={selected} onSelect={setSelected} noun="habilidades" />;
  const controls = current && <GuideBar ids={keys} current={current.key}
    title={current.name} visit={setOpen} close={wide ? () => setOpen(null) : undefined} />;
  const panel = current && (
    <Suspense fallback={<Loading />}>
      <AbilityPanel key={current.key} view={current} bootstrap={data} cat={cat} methodPrefs={methodPrefs} store={store} abilityDex={abilityDex} mode={mode} ownedSpecies={ownedSpecies} />
    </Suspense>
  );
  return (
    <div data-collection-layout="" className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      <div className="registry-summary">
        <div className="registry-title"><h1 className={style({ font: 'heading-lg', margin: 0, marginEnd: 8 })}>Ability Dex</h1>
        <span role="status" aria-live="polite" className={style({ font: 'body-sm', color: 'neutral-subdued' })}>{list.length === views.length ? `${num(views.length)} habilidades` : `${num(list.length)} de ${num(views.length)} habilidades`}</span></div>
        <Meter size="S" label="Registradas no HOME" value={progress.registered} minValue={0} maxValue={Math.max(progress.eligible, 1)} valueLabel={`${num(progress.registered)} de ${num(progress.eligible)}`} styles={style({ width: 'full', minWidth: 0 })} />
      </div>
      <div role="search" aria-label="Buscar habilidades" className={style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingY: 8 })}>
        <SearchField aria-label="Pesquisar por habilidade ou Pokémon" placeholder="Habilidade ou Pokémon" value={f.query} onChange={(v) => patch({ query: v })} styles={style({ width: 160, flexGrow: 1, maxWidth: 340 })} />
        <ToggleButton isSelected={prefs.onlyMissing} onChange={(onlyMissing) => setFillPrefs((p) => setModuleFill(p, 'ability-dex', { onlyMissing }))}>Só faltantes</ToggleButton>
        {(filtering || f.query) && <ActionButton isQuiet onPress={() => { setF(NO_ABILITY_FILTERS); setFillPrefs((p) => setModuleFill(p, 'ability-dex', { onlyMissing: false })); }}>Limpar filtros</ActionButton>}
        {abilityDex.canUndo() && <ActionButton isQuiet onPress={() => { abilityDex.undo(); }}>Desfazer</ActionButton>}
        {mode === 'missing' && <strong>Marcando faltantes</strong>}
      </div>
      <GameDisclosure selected={f.vg === null ? null : String(f.vg)} onSelect={(id) => patch({ vg: id === null ? null : Number(id) })}
        note="Habilidades com rota de obtenção em cada jogo. Uma habilidade conta em vários jogos."
        rows={() => vgs.map((g) => { const own = views.filter((v) => v.eligibility === 'eligible' && v.games.includes(g)); return { id: String(g), name: vgLabel(g), total: own.length, done: own.filter((v) => abilityDex.statusOf(v.key) === 'registered').length }; })} />
      <div className={style({ maxHeight: '[min(50vh, 440px)]', overflow: 'auto', flexShrink: 0, paddingBottom: 8 })}>
      <Disclosure>
        <DisclosureTitle>{filtering ? 'Filtros e seleção (ativos)' : 'Filtros e seleção'}</DisclosureTitle>
        <DisclosurePanel>
        {searchBar}
        {fillBar}
        <p className={style({ display: { default: 'none', md: 'block' }, font: 'body-sm', color: 'neutral-subdued', margin: 0 })}>Ctrl/⌘ + clique para selecionar vários itens.</p>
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
        </DisclosurePanel>
      </Disclosure>
      </div>
      <div className={style({ display: 'flex', flexGrow: 1, minHeight: 0, gap: 8, paddingBottom: 8 })}>
        <ToggleList label="Ability Dex" store={abilityDex} missing={mode === 'missing'}
          selected={selected} select={setSelected} details={setOpen}
          entries={list.map(v => ({ id:v.key, name:v.name, keys:[v.key], extra:v.eligibility === 'eligible' ? '' : 'fora da contagem', suggested:crossLinks.has(`ab:${v.key}`) }))} />
        {wide && current && (
          <aside aria-label="Guia de obtenção da habilidade" className={style({ width: 500, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg' })}>
            {controls}
            {panel}
          </aside>
        )}
      </div>
      {!wide && (
        <DialogContainer onDismiss={() => setOpen(null)}>
          {current && <Dialog isDismissible size="L"><Heading>{current.name}</Heading><DialogContent>{controls}{panel}</DialogContent></Dialog>}
        </DialogContainer>
      )}
    </div>
  );
}
