import { Suspense, lazy, useCallback, useDeferredValue, useMemo, useState } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Meter } from '@react-spectrum/s2/Meter';
import { Card, CardPreview, CardView, Content, Text } from '@react-spectrum/s2/CardView';
import { ListView, ListViewItem, type Selection } from '@react-spectrum/s2/ListView';
import { DialogContainer, Dialog, Heading, Content as DialogContent } from '@react-spectrum/s2/Dialog';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { Button } from '@react-spectrum/s2/Button';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { useMediaQuery } from '../../app/routes';
import { useBootstrap } from '../../app/useCatalog';
import { useGoalState, useProgressVersion } from '../../app/hooks';
import { Loading } from '../../app/App';
import { GOAL_STATE_ORDER, STATE_LABEL, filterSpecies, isObtainedState, type Filters } from '../../data/origins-view';
import type { GoalState } from '../../progress/schema';
import type { SpeciesEntry } from '../../data/catalog';
import { Sprite } from './Sprite';

const DetailPanel = lazy(() => import('./DetailPanel'));

const pad = (n: number) => String(n).padStart(4, '0');

/** Texto de estado de UMA espécie: só ela re-renderiza quando o progresso dela muda. */
function StateText({ identifier, id }: { identifier: string; id: number }) {
  const s = useGoalState(identifier);
  return <Text slot="description">{`#${pad(id)} · ${STATE_LABEL[s]}`}</Text>;
}

export default function OriginLivingDex() {
  const { store, prefs, setPref } = useApp();
  const { data, error, retry } = useBootstrap();
  const wide = useMediaQuery('(min-width: 1024px)');
  const version = useProgressVersion();
  const [query, setQuery] = useState('');
  const [generation, setGeneration] = useState<number | null>(null);
  const [region, setRegion] = useState<number | null>(null);
  const [state, setState] = useState<GoalState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const deferredQuery = useDeferredValue(query);

  const spriteIds = useMemo(() => new Set(data?.sprites.defaultFront ?? []), [data]);
  const regionOfGen = useMemo(() => new Map((data?.core.generations ?? []).map((g) => [g.id, g.regionId])), [data]);
  const stateKey = state ? version : 0;
  const filtered = useMemo(() => {
    if (!data) return [];
    const f: Filters = { query: deferredQuery, generation, region, state };
    return filterSpecies(data.species, f, regionOfGen, store.stateOf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, deferredQuery, generation, region, state, regionOfGen, store, stateKey]);
  const doneInView = useMemo(() => filtered.reduce((n, s) => n + (isObtainedState(store.stateOf(s.identifier)) ? 1 : 0), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtered, store, version]);

  const onSelection = useCallback((keys: Selection) => {
    setSelected(keys === 'all' ? null : ((([...keys][0] as string | undefined)) ?? null));
  }, []);

  if (error) {
    return (
      <div className={style({ padding: 16 })}>
        <InlineAlert variant="negative">
          <AlertHeading>Falha ao carregar o índice de espécies</AlertHeading>
          <AlertContent>{error} <Button variant="secondary" onPress={retry}>Tentar novamente</Button></AlertContent>
        </InlineAlert>
      </div>
    );
  }
  if (!data) return <Loading />;

  const entry = selected ? data.species.find((s) => s.identifier === selected) ?? null : null;
  const regionItems = data.core.regions.filter((r) => data.core.generations.some((g) => g.regionId === r.id));
  const selectedKeys = selected ? new Set([selected]) : new Set<string>();
  const panelVisible = wide && prefs.panelOpen;

  const emptyState = () => <div className={style({ padding: 24, textAlign: 'center' })}>Nenhuma espécie corresponde à busca e aos filtros.</div>;

  return (
    <div className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      <div role="search" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end', padding: 12 })}>
        <SearchField aria-label="Pesquisar por número ou nome" placeholder="Número ou nome" value={query} onChange={setQuery} styles={style({ width: 200, flexGrow: 1, maxWidth: 320 })} />
        <Picker aria-label="Filtrar por geração" selectedKey={generation === null ? 'all' : String(generation)} onSelectionChange={(k) => setGeneration(k === 'all' ? null : Number(k))} styles={style({ width: 160 })}>
          {[<PickerItem key="all" id="all">Todas as gerações</PickerItem>, ...data.core.generations.map((g) => <PickerItem key={g.id} id={String(g.id)}>{`Geração ${g.id}`}</PickerItem>)]}
        </Picker>
        <Picker aria-label="Filtrar por região de introdução" selectedKey={region === null ? 'all' : String(region)} onSelectionChange={(k) => setRegion(k === 'all' ? null : Number(k))} styles={style({ width: 160 })}>
          {[<PickerItem key="all" id="all">Todas as regiões</PickerItem>, ...regionItems.map((r) => <PickerItem key={r.id} id={String(r.id)}>{r.name ?? r.identifier}</PickerItem>)]}
        </Picker>
        <Picker aria-label="Filtrar por estado" selectedKey={state ?? 'all'} onSelectionChange={(k) => setState(k === 'all' ? null : (k as GoalState))} styles={style({ width: 190 })}>
          {[<PickerItem key="all" id="all">Todos os estados</PickerItem>, ...GOAL_STATE_ORDER.map((s) => <PickerItem key={s} id={s}>{STATE_LABEL[s]}</PickerItem>)]}
        </Picker>
        <SegmentedControl aria-label="Modo de visualização" selectedKey={prefs.view} onSelectionChange={(k) => setPref('view', k as 'grid' | 'list')}>
          <SegmentedControlItem id="grid">Grade</SegmentedControlItem>
          <SegmentedControlItem id="list">Lista</SegmentedControlItem>
        </SegmentedControl>
        {wide && (
          <ActionButton isQuiet onPress={() => setPref('panelOpen', !prefs.panelOpen)} aria-pressed={prefs.panelOpen}>
            {prefs.panelOpen ? 'Ocultar detalhes' : 'Mostrar detalhes'}
          </ActionButton>
        )}
      </div>
      <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', paddingX: 12, paddingBottom: 8 })}>
        <span role="status" aria-live="polite" className={style({ font: 'body-sm' })}>
          {filtered.length === data.species.length ? `${filtered.length} espécies` : `${filtered.length} de ${data.species.length} espécies`}
        </span>
        <Meter size="S" label="Obtenção declarada (no filtro)" value={doneInView} minValue={0} maxValue={Math.max(filtered.length, 1)} valueLabel={`${doneInView} de ${filtered.length}`} styles={style({ width: 260, maxWidth: 'full' })} />
      </div>
      <div className={style({ display: 'flex', flexGrow: 1, minHeight: 0 })}>
        <section aria-label="Espécies" className={style({ flexGrow: 1, minWidth: 0, minHeight: 0, display: 'flex' })}>
          {prefs.view === 'grid' ? (
            <CardView
              aria-label="Grade de espécies"
              items={filtered}
              selectionMode="single"
              selectionStyle="highlight"
              disallowEmptySelection={false}
              selectedKeys={selectedKeys}
              onSelectionChange={onSelection}
              size="XS"
              density="compact"
              variant="quiet"
              renderEmptyState={emptyState}
              dependencies={[data.sprites]}
              styles={style({ width: 'full', height: 'full' })}
            >
              {(s: SpeciesEntry) => (
                <Card id={s.identifier} textValue={`${s.name}, número ${s.id}`}>
                  <CardPreview>
                    <div className={style({ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 4 })}>
                      <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={s.id} size={96} />
                    </div>
                  </CardPreview>
                  <Content>
                    <Text slot="title">{s.name}</Text>
                    <StateText identifier={s.identifier} id={s.id} />
                  </Content>
                </Card>
              )}
            </CardView>
          ) : (
            <ListView
              aria-label="Lista de espécies"
              items={filtered}
              selectionMode="single"
              selectionStyle="highlight"
              selectedKeys={selectedKeys}
              onSelectionChange={onSelection}
              renderEmptyState={emptyState}
              styles={style({ width: 'full', height: 'full' })}
            >
              {(s: SpeciesEntry) => (
                <ListViewItem id={s.identifier} textValue={`${s.name}, número ${s.id}`}>
                  <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={s.id} size={56} />
                  <Text>{s.name}</Text>
                  <StateText identifier={s.identifier} id={s.id} />
                </ListViewItem>
              )}
            </ListView>
          )}
        </section>
        {panelVisible && (
          <aside aria-label="Detalhes do Pokémon selecionado" className={style({ width: 420, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg', marginEnd: 8, marginBottom: 8 })}>
            {entry ? (
              <Suspense fallback={<Loading />}><DetailPanel key={entry.identifier} entry={entry} bootstrap={data} /></Suspense>
            ) : (
              <p className={style({ padding: 16, margin: 0, font: 'body' })}>Selecione um Pokémon para ver origens, obtenção, rotas e evidências. Selecionar não altera o seu progresso.</p>
            )}
          </aside>
        )}
      </div>
      {!wide && (
        <DialogContainer onDismiss={() => setSelected(null)}>
          {entry && (
            <Dialog isDismissible size="L">
              <Heading>{entry.name}</Heading>
              <DialogContent>
                <Suspense fallback={<Loading />}><DetailPanel key={entry.identifier} entry={entry} bootstrap={data} /></Suspense>
              </DialogContent>
            </Dialog>
          )}
        </DialogContainer>
      )}
    </div>
  );
}
