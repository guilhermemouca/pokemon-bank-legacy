import { useRowCompletion } from '../rowCompletion';
import { Suspense, lazy, useDeferredValue, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Meter } from '@react-spectrum/s2/Meter';
import { Button } from '@react-spectrum/s2/Button';
import { Switch } from '@react-spectrum/s2/Switch';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { DialogContainer, Dialog, Heading, Content as DialogContent } from '@react-spectrum/s2/Dialog';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { TableView, TableHeader, Column, TableBody, Row, Cell } from '@react-spectrum/s2/TableView';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import Close from '@react-spectrum/s2/icons/Close';
import { useApp } from '../../app/context';
import { useMediaQuery } from '../../app/routes';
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
const pretty = (s: string) => s.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/** Ability Dex: checklist de habilidades com preenchimento reutilizado da Move Dex (RegistryStore + FillControls). */
export default function AbilityDex() {
  const completion = useRowCompletion();
  const { abilityDex, methodPrefs, store, fillPrefs, setFillPrefs } = useApp();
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
  const wide = useMediaQuery('(min-width: 1100px)');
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
  const vgLabel = (id: number) => { const g = data.core.versionGroups.find((x) => x.id === id); return g ? data.core.versions.filter((v) => v.versionGroupId === id).map((v) => v.name ?? pretty(v.identifier)).join(' / ') || pretty(g.identifier) : String(id); };
  const vgs = [...new Set(views.flatMap((v) => v.games))].sort((a, b) => a - b);
  const keys = list.map((v) => v.key);
  const mode = prefs.mode;
  const statusOf = (k: string) => abilityDex.statusOf(k);
  const toggle = (v: AbilityView) => { const r = abilityDex.set(v.key, nextStatus(statusOf(v.key), mode)); if (!r.ok) ToastQueue.negative(r.error); };
  const note = (
    <p className={style({ font: 'body-sm', color: 'neutral-subdued', margin: 0, paddingX: 12 })} role="note">
      Catálogo parcial ({cat.manifest.catalogVersion}). Nenhuma fonte consultada define quais habilidades o HOME registra: o denominador conta as {progress.eligible} habilidades da série principal com algum Pokémon armazenável nos dados da PokéAPI (<strong>hipótese do projeto</strong>); {unverified} (Mega/forma só de batalha, sem Pokémon ou fora da série principal) ficam fora dele, mas consultáveis. Registrar uma habilidade não é possuir todos os Pokémon que a têm. Registro é declaração sua: o aplicativo não lê o HOME. {cat.manifest.coverageNote}
    </p>
  );

  const searchBar = (
    <div role="search" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end', padding: 12 })}>
      <SearchField aria-label="Pesquisar por habilidade ou Pokémon" placeholder="Habilidade ou Pokémon" value={f.query} onChange={(v) => patch({ query: v })} styles={style({ width: 240, flexGrow: 1, maxWidth: 340 })} />
      <Picker aria-label="Filtrar por geração de introdução" selectedKey={f.generation === null ? 'all' : String(f.generation)} onSelectionChange={(k) => patch({ generation: pick(k) === null ? null : Number(k) })} styles={style({ width: 150 })}
        items={all('Geração: todas', gens.map((g) => ({ id: String(g), name: `Geração ${g}` })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por jogo de uma rota de obtenção" selectedKey={f.vg === null ? 'all' : String(f.vg)} onSelectionChange={(k) => patch({ vg: pick(k) === null ? null : Number(k) })} styles={style({ width: 230 })}
        items={all('Jogo: todos', vgs.map((g) => ({ id: String(g), name: vgLabel(g) })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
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
      {(filtering || f.query) && <ActionButton isQuiet onPress={() => { setF(NO_ABILITY_FILTERS); setFillPrefs((p) => setModuleFill(p, 'ability-dex', { onlyMissing: false })); }}>Limpar filtros</ActionButton>}
    </div>
  );

  const fillBar = <FillControls moduleId="ability-dex" store={abilityDex} items={items} filteredKeys={keys} selected={selected} onSelect={setSelected} noun="habilidades" />;
  const panel = current && (
    <Suspense fallback={<Loading />}>
      <AbilityPanel key={current.key} view={current} bootstrap={data} cat={cat} methodPrefs={methodPrefs} store={store} abilityDex={abilityDex} mode={mode} ownedSpecies={ownedSpecies} />
    </Suspense>
  );
  const rows = list.map((v) => ({ id: v.key, v }));
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingX: 12, paddingTop: 8 })}>
        <h1 className={style({ font: 'heading', margin: 0, marginEnd: 8 })}>Ability Dex</h1>
        <span role="status" aria-live="polite" className={style({ font: 'body-sm', color: 'neutral-subdued' })}>{list.length} de {views.length} habilidades</span>
        <Meter size="S" label="Registradas (confirmadas no HOME, elegíveis)" value={progress.registered} minValue={0} maxValue={Math.max(progress.eligible, 1)} valueLabel={`${progress.registered} de ${progress.eligible}`} styles={style({ width: 300, maxWidth: 'full' })} />
      </div>
      {wide ? note : <Disclosure styles={style({ marginX: 12, marginTop: 4 })}><DisclosureTitle>Cobertura e avisos</DisclosureTitle><DisclosurePanel>{note}</DisclosurePanel></Disclosure>}
      <Disclosure styles={style({ marginX: 12, marginTop: 4 })}>
        <DisclosureTitle>Progresso por categoria</DisclosureTitle>
        <DisclosurePanel>
          <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 })}>
            {[...byCategory].map(([c, p]) => (
              <Meter key={c} size="S" label={CATEGORY_LABEL[c]} value={p.registered} minValue={0} maxValue={Math.max(p.eligible, 1)} valueLabel={`${p.registered} de ${p.eligible} (${p.pending} pendentes)`} />
            ))}
          </div>
        </DisclosurePanel>
      </Disclosure>
      {wide ? <div className={style({ paddingX: 12, paddingY: 4 })}>{fillBar}</div> : <Disclosure styles={style({ marginX: 12 })}><DisclosureTitle>Preenchimento e marcação em massa</DisclosureTitle><DisclosurePanel>{fillBar}</DisclosurePanel></Disclosure>}
      {!wide ? <Disclosure styles={style({ marginX: 12 })}><DisclosureTitle>{filtering ? 'Busca e filtros (ativos)' : 'Busca e filtros'}</DisclosureTitle><DisclosurePanel>{searchBar}</DisclosurePanel></Disclosure> : searchBar}
      <div className={style({ display: 'flex', flexGrow: 1, minHeight: 0, gap: 8, paddingX: 8, paddingBottom: 8 })}>
        <section {...completion.handlers(abilityDex, id => keys.includes(id) ? [id] : [])} aria-label="Checklist de habilidades" className={style({ flexGrow: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' })}>
          <TableView aria-label="Checklist da Ability Dex" density="compact" overflowMode="truncate" selectionMode="multiple"
            selectedKeys={selected} onSelectionChange={(k) => setSelected(k === 'all' ? new Set(keys) : new Set([...k].map(String)))}
            styles={style({ width: 'full', height: 'full' })}>
            <TableHeader>
              <Column id="name" isRowHeader width={210} minWidth={150}>Habilidade</Column>
              <Column id="mark" width={110} minWidth={90}>{controlLabel(mode)}</Column>
              <Column id="cat" width={220} minWidth={140}>Categoria</Column>
              <Column id="gen" width={60} minWidth={50}>Ger.</Column>
              <Column id="elig" width={210} minWidth={130}>Elegibilidade</Column>
              <Column id="bank" width={300} minWidth={160}>Bank / disponibilidade</Column>
              <Column id="ev" width={110} minWidth={90}>Evidência</Column>
              <Column id="status" width={110} minWidth={90}>Registro</Column>
            </TableHeader>
            <TableBody items={rows} dependencies={[version, mode]} renderEmptyState={() => <div className={style({ padding: 24, textAlign: 'center' })}>Nenhuma habilidade corresponde à busca e aos filtros.</div>}>
              {({ v }) => (
                <Row data-completion-id={v.key} id={v.key} textValue={v.name}>
                  <Cell><ActionButton isQuiet size="S" onPress={e => completion.openGuide(() => setOpen(v.key), e.pointerType === 'mouse')} aria-label={`Abrir guia de ${v.name}`}>{v.name}</ActionButton></Cell>
                  <Cell><Checkbox aria-label={`${controlLabel(mode)}: ${v.name}`} isSelected={controlChecked(statusOf(v.key), mode)} onChange={() => toggle(v)} /></Cell>
                  <Cell>{CATEGORY_LABEL[v.category]}</Cell>
                  <Cell>{v.row.generationId}</Cell>
                  <Cell>{ELIGIBILITY_LABEL[v.eligibility]}</Cell>
                  <Cell>{ABILITY_BANK_LABEL[v.bank]} · {AVAILABILITY_LABEL[availabilityOfAbility(v.bank)]}</Cell>
                  <Cell>{evidenceLabel(v.grade)}</Cell>
                  <Cell>{STATUS_LABEL[statusOf(v.key)]}</Cell>
                </Row>
              )}
            </TableBody>
          </TableView>
        </section>
        {wide && current && (
          <aside aria-label="Guia de obtenção da habilidade" className={style({ width: 500, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg' })}>
            <div className={style({ display: 'flex', justifyContent: 'end', padding: 4 })}><ActionButton isQuiet aria-label="Fechar guia" onPress={() => setOpen(null)}><Close /></ActionButton></div>
            {panel}
          </aside>
        )}
      </div>
      {!wide && (
        <DialogContainer onDismiss={() => setOpen(null)}>
          {current && <Dialog isDismissible size="L"><Heading>{current.name}</Heading><DialogContent>{panel}</DialogContent></Dialog>}
        </DialogContainer>
      )}
    </div>
  );
}
