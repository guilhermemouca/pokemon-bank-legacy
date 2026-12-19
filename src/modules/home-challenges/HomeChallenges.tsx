import { useRowCompletion } from '../rowCompletion';
import { Suspense, lazy, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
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
import { useChallengeVersion, useProgressVersion } from '../../app/hooks';
import { Loading } from '../../app/App';
import { loadHcCatalog, type HcCatalog } from '../../catalog/hc';
import { loadSeed } from '../../data/catalog';
import {
  NO_FILTERS, bankInfoOf, buildContexts, completionOf, evaluateChallenge, filterChallenges, gamesOf, lifecycleOf, progressBy, progressOf, tiersOf,
  type Completion, type Continuity, type HcFilters, type Lifecycle,
} from '../../domain/challenges';
import { allRulesList } from './seed-view';
import { FillControls } from '../../ui/FillControls';
import { hcKey } from '../../progress/registry-store';
import type { FillItem } from '../../domain/fill';
import { CATEGORY_LABEL, COMPLETION_LABEL, CONTINUITY_LABEL, LIFECYCLE_LABEL, SECTION_LABEL } from './labels';

const ChallengePanel = lazy(() => import('./ChallengePanel'));
type Seed = Awaited<ReturnType<typeof loadSeed>>;
const all = <T extends string>(label: string, ids: readonly T[], names: Record<string, string>) => [{ id: 'all', name: label }, ...ids.map((i) => ({ id: i as string, name: names[i] ?? i }))];

export default function HomeChallenges() {
  const completion = useRowCompletion();
  const { store, challenges, methodPrefs, fillPrefs } = useApp();
  const onlyMissing = fillPrefs.modules['home-challenges'].onlyMissing;
  const { data, error: dataError } = useBootstrap();
  const dexVersion = useProgressVersion();
  const hcVersion = useChallengeVersion();
  const [cat, setCat] = useState<HcCatalog | null>(null);
  const [seed, setSeed] = useState<Seed | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [f, setF] = useState<HcFilters>(NO_FILTERS);
  const [selected, setSelected] = useState<string | null>(null);
  const [multi, setMulti] = useState<ReadonlySet<string>>(new Set());
  const deferred = useDeferredValue(f.query);
  const wide = useMediaQuery('(min-width: 1100px)');
  const narrow = useMediaQuery('(max-width: 767px)');

  useEffect(() => {
    let alive = true;
    Promise.all([loadHcCatalog(), loadSeed()]).then(([c, s]) => alive && (setCat(c), setSeed(s)), (e: Error) => alive && setLoadError(e.message));
    return () => { alive = false; };
  }, []);

  const speciesByIdent = useMemo(() => new Map((data?.species ?? []).map((s) => [s.identifier, s])), [data]);
  const speciesName = useMemo(() => (id: string) => speciesByIdent.get(id.replace(/^species:/, ''))?.name ?? id.replace(/^species:/, ''), [speciesByIdent]);
  const rules = useMemo(() => (seed ? allRulesList(seed) : []), [seed]);

  const contexts = useMemo(() => {
    if (!seed) return null;
    const goals = [...store.entries()].map(([, g]) => g);
    return buildContexts(goals, (id) => seed.rules.get(id), challenges.personalActions());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, store, challenges, dexVersion, hcVersion]);

  const confirmedOf = useMemo(() => (id: string) => challenges.confirmedTiers(id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [challenges, hcVersion]);
  const bankOf = useMemo(() => {
    const cache = new Map<string, ReturnType<typeof bankInfoOf>>();
    return (c: HcCatalog['challenges'][number]) => cache.get(c.id) ?? (cache.set(c.id, bankInfoOf(c, rules)), cache.get(c.id)!);
  }, [rules]);

  const list = useMemo(() => {
    if (!cat || !seed) return [];
    const base = filterChallenges(cat.challenges, { ...f, query: deferred }, {
      gameGeneration: (g) => seed.games.get(g)?.generation, speciesName, confirmedOf, bank: bankOf,
    });
    return onlyMissing ? base.filter((c) => tiersOf(c).some((t) => challenges.statusOfTier(c.id, t) !== 'registered')) : base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, seed, f, deferred, speciesName, confirmedOf, bankOf, hcVersion, onlyMissing]);

  /** Unidade de preenchimento = nível de um desafio. Elegível só com situação conhecida e concluível (ativo/legacy). */
  const fillItems = useMemo<FillItem[]>(() => (cat ? cat.challenges.flatMap((c) => {
    const life = lifecycleOf(c);
    return tiersOf(c).map((t) => ({ key: hcKey(c.id, t), status: challenges.statusOfTier(c.id, t), eligible: life === 'active' || life === 'legacy' }));
  }) : []),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [cat, challenges, hcVersion]);
  const filteredKeys = useMemo(() => list.flatMap((c) => tiersOf(c).map((t) => hcKey(c.id, t))), [list]);

  const selectedTiers = useMemo(() => new Set(multi.size > 0 && cat ? cat.challenges.filter((c) => multi.has(c.id)).flatMap((c) => tiersOf(c).map((t) => hcKey(c.id, t))) : []), [multi, cat]);

  const totals = useMemo(() => (cat ? progressOf(cat.challenges, confirmedOf) : { done: 0, total: 0 }), [cat, confirmedOf]);
  const byCategory = useMemo(() => (cat ? progressBy(cat.challenges, (c) => c.category, confirmedOf) : new Map()), [cat, confirmedOf]);
  const inView = useMemo(() => progressOf(list, confirmedOf), [list, confirmedOf]);

  if (loadError || dataError) {
    return <div className={style({ padding: 16 })}><InlineAlert variant="negative"><AlertHeading>Falha ao carregar os dados</AlertHeading><AlertContent>{loadError ?? dataError} <Button variant="secondary" onPress={() => window.location.reload()}>Tentar novamente</Button></AlertContent></InlineAlert></div>;
  }
  if (!cat || !seed || !data || !contexts) return <Loading />;

  const patch = (p: Partial<HcFilters>) => setF((x) => ({ ...x, ...p }));
  const filtering = JSON.stringify({ ...f, query: '' }) !== JSON.stringify(NO_FILTERS);
  const gameList = [...new Set(cat.challenges.flatMap((c) => gamesOf(c.requirement)))].sort();
  const gens = [...new Set(gameList.map((g) => seed.games.get(g)?.generation).filter((g): g is number => g !== undefined))].sort((a, b) => a - b);
  const current = selected ? cat.challenges.find((c) => c.id === selected) ?? null : null;
  const rowOf = (c: HcCatalog['challenges'][number]) => {
    const ev = evaluateChallenge(c, contexts);
    const done = completionOf(c, confirmedOf(c.id));
    const b = bankOf(c);
    return { id: c.id, c, label: c.label, category: CATEGORY_LABEL[c.category] ?? c.category, life: LIFECYCLE_LABEL[lifecycleOf(c)], req: ev.progress.total ? `${ev.progress.done}/${ev.progress.total}` : '—', bank: CONTINUITY_LABEL[b.continuity], done: `${COMPLETION_LABEL[done]}${tiersOf(c).length > 1 ? ` (${[...confirmedOf(c.id)].length}/${tiersOf(c).length})` : ''}` };
  };
  const rows = list.map(rowOf);

  const searchBar = (
    <div role="search" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end', padding: 12 })}>
      <SearchField aria-label="Pesquisar desafios" placeholder="Desafio, Pokémon ou texto" value={f.query} onChange={(v) => patch({ query: v })} styles={style({ width: 220, flexGrow: 1, maxWidth: 340 })} />
      <Picker aria-label="Filtrar por geração" selectedKey={f.generation === null ? 'all' : String(f.generation)} onSelectionChange={(k) => patch({ generation: k === 'all' ? null : Number(k) })} styles={style({ width: 150 })}
        items={[{ id: 'all', name: 'Geração: todas' }, ...gens.map((g) => ({ id: String(g), name: `Geração ${g}` }))]}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por jogo" selectedKey={f.game ?? 'all'} onSelectionChange={(k) => patch({ game: k === 'all' ? null : String(k) })} styles={style({ width: 190 })}
        items={[{ id: 'all', name: 'Jogo: todos' }, ...gameList.map((g) => ({ id: g, name: seed.games.get(g)?.title ?? g }))]}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por categoria" selectedKey={f.category ?? 'all'} onSelectionChange={(k) => patch({ category: k === 'all' ? null : String(k) })} styles={style({ width: 200 })}
        items={all('Categoria: todas', [...new Set(cat.challenges.map((c) => c.category))], CATEGORY_LABEL)}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por seção da fonte" selectedKey={f.section ?? 'all'} onSelectionChange={(k) => patch({ section: k === 'all' ? null : String(k) })} styles={style({ width: 160 })}
        items={all('Seção: todas', ['pokemon', 'trade', 'others', 'legacy'], SECTION_LABEL)}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por situação no app" selectedKey={f.lifecycle ?? 'all'} onSelectionChange={(k) => patch({ lifecycle: k === 'all' ? null : (k as Lifecycle) })} styles={style({ width: 190 })}
        items={all('Situação: todas', ['active', 'legacy', 'hidden', 'unavailable', 'unverified'] as Lifecycle[], LIFECYCLE_LABEL)}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por estado de conclusão" selectedKey={f.completion ?? 'all'} onSelectionChange={(k) => patch({ completion: k === 'all' ? null : (k as Completion) })} styles={style({ width: 190 })}
        items={all('Conclusão: todas', ['pending', 'partial', 'completed'] as Completion[], COMPLETION_LABEL)}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por dependência do Bank" selectedKey={f.continuity ?? 'all'} onSelectionChange={(k) => patch({ continuity: k === 'all' ? null : (k as Continuity) })} styles={style({ width: 280 })}
        items={all('Bank: todas as situações', ['direct-bank-action', 'existing-specimens', 'independent', 'unknown'] as Continuity[], CONTINUITY_LABEL)}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      {(filtering || f.query) && <ActionButton isQuiet onPress={() => setF(NO_FILTERS)}>Limpar filtros</ActionButton>}
    </div>
  );

  const panel = current && <Suspense fallback={<Loading />}><ChallengePanel key={current.id} challenge={current} bootstrap={data} seed={seed} rules={rules} contexts={contexts} speciesName={speciesName} methodPrefs={methodPrefs} /></Suspense>;
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingX: 12, paddingTop: 8 })}>
        <h1 className={style({ font: 'heading', margin: 0, marginEnd: 8 })}>HOME Challenges</h1>
        <span role="status" aria-live="polite" className={style({ font: 'body-sm', color: 'neutral-subdued' })}>{list.length} de {cat.challenges.length} desafios · {inView.done}/{inView.total} níveis confirmados na seleção</span>
        <Meter size="S" label="Concluídos (confirmados no HOME)" value={totals.done} minValue={0} maxValue={Math.max(totals.total, 1)} valueLabel={`${totals.done} de ${totals.total} níveis`} styles={style({ width: 280, maxWidth: 'full' })} />
      </div>
      <p className={style({ font: 'body-sm', color: 'neutral-subdued', margin: 0, paddingX: 12 })} role="note">
        Catálogo parcial (v{cat.manifest.catalogVersion}, {cat.challenges.length} desafios): {cat.manifest.coverageNote} Possuir um Pokémon, satisfazer o requisito e concluir a conquista são coisas distintas; só você confirma a conclusão, depois de vê-la no HOME.
      </p>
      <Disclosure styles={style({ marginX: 12, marginTop: 4 })}>
        <DisclosureTitle>Progresso por categoria</DisclosureTitle>
        <DisclosurePanel>
          <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 })}>
            {[...byCategory].sort((a, b) => a[0].localeCompare(b[0])).map(([k, p]) => (
              <Meter key={k} size="S" label={CATEGORY_LABEL[k] ?? k} value={p.done} minValue={0} maxValue={Math.max(p.total, 1)} valueLabel={`${p.done} de ${p.total}`} />
            ))}
          </div>
        </DisclosurePanel>
      </Disclosure>
      <div className={style({ paddingX: 12, paddingY: 4 })}>
        <FillControls moduleId="home-challenges" store={challenges.registry} items={fillItems} filteredKeys={filteredKeys} selected={selectedTiers} onSelect={(keys) => setMulti(new Set([...keys].map((k) => k.slice(0, k.lastIndexOf('#')))))} noun="níveis" selectable />
      </div>
      {narrow ? <Disclosure styles={style({ marginX: 12 })}><DisclosureTitle>{filtering ? 'Busca e filtros (ativos)' : 'Busca e filtros'}</DisclosureTitle><DisclosurePanel>{searchBar}</DisclosurePanel></Disclosure> : searchBar}
      <div className={style({ display: 'flex', flexGrow: 1, minHeight: 0, gap: 8, paddingX: 8, paddingBottom: 8 })}>
        <section {...completion.handlers(challenges.registry, id => {
          const row = rows.find(r => r.id === id);
          return row ? tiersOf(row.c).map(t => hcKey(id, t)) : [];
        })} aria-label="Lista de desafios" className={style({ flexGrow: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' })}>
          <TableView aria-label="Checklist de HOME Challenges" density="compact" overflowMode="truncate" selectionMode="multiple" selectionStyle="highlight"
            selectedKeys={multi.size > 0 ? multi : selected ? new Set([selected]) : new Set()}
            onSelectionChange={(k) => {
              // 0–1 linha = abre o painel; 2+ = seleção múltipla (todos os níveis de cada desafio entram no escopo "Selecionados" da marcação em massa)
              const keys = k === 'all' ? rows.map((r) => r.id) : ([...k] as string[]);
              if (!wide || keys.length >= 2) { setMulti(new Set(keys)); return; } // sem painel lateral o painel é modal: só a ação da linha o abre
              setMulti(new Set());
              completion.openGuide(() => setSelected(keys[0] ?? null));
            }}
            onAction={(k) => { setMulti(new Set()); setSelected(String(k)); }}
            styles={style({ width: 'full', height: 'full' })}>
            <TableHeader>
              <Column id="label" isRowHeader width={300} minWidth={180}>Desafio</Column>
              <Column id="category" width={190} minWidth={120}>Categoria</Column>
              <Column id="life" width={120} minWidth={96}>Situação</Column>
              <Column id="req" width={110} minWidth={90}>Requisitos</Column>
              <Column id="bank" width={270} minWidth={150}>Bank</Column>
              <Column id="done" width={190} minWidth={130}>Conclusão</Column>
            </TableHeader>
            <TableBody items={rows} dependencies={[dexVersion, hcVersion, wide]} renderEmptyState={() => <div className={style({ padding: 24, textAlign: 'center' })}>Nenhum desafio corresponde à busca e aos filtros.</div>}>
              {(r) => (
                <Row data-completion-id={r.id} id={r.id} textValue={r.label}>
                  <Cell>{wide ? r.label : <ActionButton isQuiet size="S" onPress={e => completion.openGuide(() => setSelected(r.id), e.pointerType === 'mouse')}>{r.label}</ActionButton>}</Cell><Cell>{r.category}</Cell><Cell>{r.life}</Cell><Cell>{r.req}</Cell><Cell>{r.bank}</Cell><Cell>{r.done}</Cell>
                </Row>
              )}
            </TableBody>
          </TableView>
        </section>
        {wide && current && (
          <aside aria-label="Detalhes do desafio selecionado" className={style({ width: 440, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg' })}>
            <div className={style({ display: 'flex', justifyContent: 'end', padding: 4 })}><ActionButton isQuiet aria-label="Fechar detalhes" onPress={() => setSelected(null)}><Close /></ActionButton></div>
            {panel}
          </aside>
        )}
      </div>
      {!wide && (
        <DialogContainer onDismiss={() => setSelected(null)}>
          {current && <Dialog isDismissible size="L"><Heading>{current.label}</Heading><DialogContent>{panel}</DialogContent></Dialog>}
        </DialogContainer>
      )}
    </div>
  );
}
