import { num, plural } from '../../domain/text';
import { useDetailLayout } from '../../app/useDetailLayout';
import { editionItem } from '../../ui/Edition';
import { setModuleFill } from '../../progress/fill-prefs';
import { ToggleList } from '../ToggleList';
import { useSessionState } from '../../app/session';
import { Suspense, lazy, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import type { TextFieldRef } from '@react-spectrum/s2/TextField';
import { Meter } from '@react-spectrum/s2/Meter';
import { Button } from '@react-spectrum/s2/Button';
import { GamePanel } from '../../ui/GameProgress';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { DialogContainer, Dialog, Heading, Content as DialogContent } from '@react-spectrum/s2/Dialog';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { GuideBar } from '../../ui/GuideBar';
import { useApp } from '../../app/context';
import { useMediaQuery } from '../../app/routes';
import { useBootstrap } from '../../app/useCatalog';
import { useChallengeVersion, useProgressVersion } from '../../app/hooks';
import { Loading } from '../../app/App';
import { loadHcCatalog, type HcCatalog } from '../../catalog/hc';
import { loadPokemonTable, loadSeed } from '../../data/catalog';
import { challengeArtist, type ArtDex } from '../../domain/challenge-art';
import { ChallengeGames, ChallengePicture } from './ChallengePicture';
import { Tile } from '../../ui/Tile';
import type { Tone } from '../../app/icons';
import Apps from '@react-spectrum/s2/icons/Apps';
import History from '@react-spectrum/s2/icons/History';
import More from '@react-spectrum/s2/icons/More';
import Switch from '@react-spectrum/s2/icons/Switch';
import {
  NO_FILTERS, bankInfoOf, buildContexts, challengeNeedsBank, completionOf, evaluateChallenge, filterChallenges, gamesOf, lifecycleOf, progressBy, progressOf, tiersOf,
  type Completion, type Continuity, type HcFilters, type Lifecycle,
} from '../../domain/challenges';
import { allRulesList } from './seed-view';
import { FillControls } from '../../ui/FillControls';
import { SelectionBar } from '../../ui/SelectionBar';
import { Toolbox } from '../../ui/Toolbox';
import { ActiveFilters, BankToggle, CollectionHeader, MissingToggle, SelectToggle, filtersLabel, historyOf, replay, useBankTag, type FilterTag } from '../../ui/Collection';
import { searchHint, useCollectionShortcuts } from '../../ui/shortcuts';
import { hcKey } from '../../progress/registry-store';
import type { FillItem } from '../../domain/fill';
import { CATEGORY_LABEL, COMPLETION_LABEL, CONTINUITY_LABEL, LIFECYCLE_LABEL, SECTION_LABEL } from './labels';

const SECTION_ART: Record<string, [Tone, typeof Apps]> = { 'Pokémon': ['red', Apps], Trade: ['cyan', Switch], Others: ['purple', More], Legacy: ['brown', History] };
const sectionArt = (title: string) => { const [tone, Icon] = SECTION_ART[title] ?? SECTION_ART.Others!; return <Tile tone={tone} size="S"><Icon /></Tile>; };
const ChallengePanel = lazy(() => import('./ChallengePanel'));
type Seed = Awaited<ReturnType<typeof loadSeed>>;
const all = <T extends string>(label: string, ids: readonly T[], names: Record<string, string>) => [{ id: 'all', name: label }, ...ids.map((i) => ({ id: i as string, name: names[i] ?? i }))];

export default function HomeChallenges() {

  const { store, challenges, methodPrefs, fillPrefs, setFillPrefs, crossLinks } = useApp();
  useSyncExternalStore(crossLinks.subscribe, crossLinks.getVersion);
  const mode = fillPrefs.modules['home-challenges'].mode;
  const onlyMissing = fillPrefs.modules['home-challenges'].onlyMissing;
  const onlyBank = fillPrefs.modules['home-challenges'].onlyBank === true;
  const { data, error: dataError } = useBootstrap();
  const dexVersion = useProgressVersion();
  const hcVersion = useChallengeVersion();
  const [cat, setCat] = useState<HcCatalog | null>(null);
  const [seed, setSeed] = useState<Seed | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [f, setF] = useSessionState<HcFilters>('pbl-filters-home-challenges', NO_FILTERS);
  const [selected, setSelected] = useState<string | null>(null);
  const [multi, setMulti] = useState<ReadonlySet<string>>(new Set());
  const deferred = useDeferredValue(f.query);
  const [picking, setPicking] = useState(false);
  const searchField = useRef<TextFieldRef>(null);
  const wide = useDetailLayout(440);
  const narrow = useMediaQuery('(max-width: 767px)');

  useEffect(() => {
    let alive = true;
    Promise.all([loadHcCatalog(), loadSeed()]).then(([c, s]) => alive && (setCat(c), setSeed(s)), (e: Error) => alive && setLoadError(e.message));
    return () => { alive = false; };
  }, []);

  const speciesByIdent = useMemo(() => new Map((data?.species ?? []).map((s) => [s.identifier, s])), [data]);
  const speciesName = useMemo(() => (id: string) => speciesByIdent.get(id.replace(/^species:/, ''))?.name ?? id.replace(/^species:/, ''), [speciesByIdent]);
  /** Formas regionais nas ilustrações; sem a tabela, elas usam o sprite da espécie. */
  const [varieties, setVarieties] = useState<ArtDex['pokemon']>([]);
  useEffect(() => { let alive = true; loadPokemonTable().then((t) => { if (alive) setVarieties(t.rows); }, () => undefined); return () => { alive = false; }; }, []);
  const arts = useMemo(() => {
    if (!data || !cat) return null;
    const artist = challengeArtist({ species: data.species, pokemon: varieties });
    return new Map(cat.challenges.map((c) => [c.id, artist(c)]));
  }, [data, cat, varieties]);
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
    const inBank = onlyBank ? base.filter((c) => challengeNeedsBank(bankOf(c))) : base;
    return onlyMissing ? inBank.filter((c) => tiersOf(c).some((t) => challenges.statusOfTier(c.id, t) !== 'registered')) : inBank;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, seed, f, deferred, speciesName, confirmedOf, bankOf, hcVersion, onlyMissing, onlyBank]);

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

  const patch = (p: Partial<HcFilters>) => setF((x) => ({ ...x, ...p }));
  const setMissing = (onlyMissing: boolean) => setFillPrefs((p) => setModuleFill(p, 'home-challenges', { onlyMissing }));
  const setBank = (onlyBank: boolean) => setFillPrefs((p) => setModuleFill(p, 'home-challenges', { onlyBank }));
  const bankTag = useBankTag(onlyBank, () => setBank(false));
  /** Limpa busca e filtros; a ordem escolhida continua. */
  const clearCuts = () => setFillPrefs((p) => setModuleFill(p, 'home-challenges', { onlyMissing: false, onlyBank: false }));
  const clearAll = () => { setF(NO_FILTERS); clearCuts(); };
  const step = (by: number) => { const i = list.findIndex((x) => x.id === selected); const next = i < 0 ? undefined : list[i + by]; if (next) setSelected(next.id); };
  useCollectionShortcuts({
    search: () => searchField.current?.focus(),
    undo: () => replay(challenges.registry, 'undo'), redo: () => replay(challenges.registry, 'redo'),
    selectAll: () => setMulti(new Set(list.map((x) => x.id))),
    escape: () => {
      if (multi.size) setMulti(new Set()); else if (picking) setPicking(false); else if (selected) setSelected(null); else return false;
      return true;
    },
    previous: () => step(-1), next: () => step(1),
  });

  if (loadError || dataError) {
    return <div className={style({ padding: 16 })}><InlineAlert variant="negative"><AlertHeading>Falha ao carregar os dados</AlertHeading><AlertContent>{loadError ?? dataError} <Button variant="secondary" onPress={() => window.location.reload()}>Tentar novamente</Button></AlertContent></InlineAlert></div>;
  }
  if (!cat || !seed || !data || !contexts || !arts) return <Loading />;

  const tags: FilterTag[] = [
    f.generation !== null && { label: `Geração ${f.generation}`, clear: () => patch({ generation: null }) },
    f.game !== null && { label: `Jogo: ${seed.games.get(f.game)?.title ?? f.game}`, clear: () => patch({ game: null }) },
    f.category !== null && { label: `Categoria: ${CATEGORY_LABEL[f.category] ?? f.category}`, clear: () => patch({ category: null }) },
    f.section !== null && { label: `Seção: ${SECTION_LABEL[f.section] ?? f.section}`, clear: () => patch({ section: null }) },
    f.lifecycle !== null && { label: `Situação: ${LIFECYCLE_LABEL[f.lifecycle]}`, clear: () => patch({ lifecycle: null }) },
    f.completion !== null && { label: `Conclusão: ${COMPLETION_LABEL[f.completion]}`, clear: () => patch({ completion: null }) },
    f.continuity !== null && { label: `Bank: ${CONTINUITY_LABEL[f.continuity]}`, clear: () => patch({ continuity: null }) },
    ...bankTag,
  ].flatMap((x) => (x ? [x] : []));
  const hiddenCount = !list.length && deferred.trim() && (tags.length > 0 || onlyMissing || onlyBank) ? filterChallenges(cat.challenges, { ...NO_FILTERS, query: deferred }, { gameGeneration: (g) => seed.games.get(g)?.generation, speciesName, confirmedOf, bank: bankOf }).length : 0;
  const hidden = hiddenCount ? { count: hiddenCount, show: () => { setF((x) => ({ ...NO_FILTERS, query: x.query })); clearCuts(); } } : undefined;
  const filtering = tags.length > 0 || f.query.trim() !== '' || onlyMissing || onlyBank;
  const gameList = [...new Set(cat.challenges.flatMap((c) => gamesOf(c.requirement)))].sort();
  const gens = [...new Set(gameList.map((g) => seed.games.get(g)?.generation).filter((g): g is number => g !== undefined))].sort((a, b) => a - b);
  const current = selected ? cat.challenges.find((c) => c.id === selected) ?? null : null;

  const searchBar = (
    <div role="group" aria-label="Filtros" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' })}>
      <BankToggle place="filters" value={onlyBank} onChange={setBank} />
      <Picker aria-label="Filtrar por geração" selectedKey={f.generation === null ? 'all' : String(f.generation)} onSelectionChange={(k) => patch({ generation: k === 'all' ? null : Number(k) })} styles={style({ width: 150 })}
        items={[{ id: 'all', name: 'Geração: todas' }, ...gens.map((g) => ({ id: String(g), name: `Geração ${g}` }))]}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por jogo" selectedKey={f.game ?? 'all'} onSelectionChange={(k) => patch({ game: k === 'all' ? null : String(k) })} styles={style({ width: 190 })}
        items={[{ id: 'all', name: 'Jogo: todos' }, ...gameList.map((g) => ({ id: g, name: seed.games.get(g)?.title ?? g }))]}>{editionItem}</Picker>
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
    </div>
  );

  const controls = current && <GuideBar ids={list.map(c => c.id)} current={current.id} pending={(id) => fillItems.some((i) => i.eligible && i.status !== 'registered' && i.key.startsWith(id + '#'))}
    title={current.label} visit={setSelected} close={wide ? () => setSelected(null) : undefined} art={<ChallengePicture art={arts.get(current.id)!} sprites={data.sprites} />} />;
  const panel = current && <Suspense fallback={<Loading />}><ChallengePanel key={current.id} challenge={current} bootstrap={data} seed={seed} rules={rules} contexts={contexts} speciesName={speciesName} methodPrefs={methodPrefs} /></Suspense>;
  return (
    <div data-collection-layout="" className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 })}>
      <CollectionHeader title="HOME Challenges" label="Concluídos no HOME" done={totals.done} total={totals.total} unit="níveis" history={historyOf(challenges.registry)}
        brief={list.length !== cat.challenges.length && `${num(list.length)} de ${plural(cat.challenges.length, 'desafio', 'desafios')}`}
        status={`${list.length === cat.challenges.length ? plural(cat.challenges.length, 'desafio', 'desafios') : `${num(list.length)} de ${plural(cat.challenges.length, 'desafio', 'desafios')}`} · ${num(totals.total - totals.done)} níveis faltantes`} />
      <Toolbox label="Buscar desafios" result={`Ver ${plural(list.length, 'desafio', 'desafios')}`}
        search={<SearchField ref={searchField} aria-label="Pesquisar desafios" placeholder={searchHint('Desafio, Pokémon ou texto')} value={f.query} onChange={(v) => patch({ query: v })} onSubmit={() => { if (list.length === 1 || (list.length && deferred.trim() && window.matchMedia('(min-width: 768px)').matches)) setSelected(list[0]!.id); }} styles={style({ width: { default: 'full', sm: 180 }, flexGrow: 1, maxWidth: { default: 'full', sm: 320 } })} />}
        toggles={<>
          <MissingToggle value={onlyMissing} onChange={setMissing} />
          <BankToggle value={onlyBank} onChange={setBank} />
          <SelectToggle value={picking} count={multi.size} onChange={setPicking} />
          {mode === 'missing' && <strong>Marcando pendentes</strong>}
        </>}
        tools={[
          { id: 'filters', label: filtersLabel(tags.length), content: () => searchBar },
          { id: 'games', label: 'Por jogo', content: (close) => <GamePanel selected={f.game} onSelect={(game) => { patch({ game }); close(); }}
            note="Níveis de desafios que citam cada jogo."
            rows={gameList.map((g) => ({ id: g, name: seed.games.get(g)?.title ?? g, ...progressOf(cat.challenges.filter((c) => gamesOf(c.requirement).includes(g)), confirmedOf) }))} /> },
          { id: 'bulk', label: 'Em massa', content: () => <>
            <FillControls moduleId="home-challenges" store={challenges.registry} items={fillItems} filteredKeys={filteredKeys} selected={selectedTiers} onSelect={(keys) => setMulti(new Set([...keys].map((k) => k.slice(0, k.lastIndexOf('#')))))} noun="níveis" done="concluídos" selectable />
            <Disclosure styles={style({ marginTop: 4 })}>
              <DisclosureTitle>Progresso por categoria</DisclosureTitle>
              <DisclosurePanel>
                <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 })}>
                  {[...byCategory].sort((a, b) => a[0].localeCompare(b[0])).map(([k, p]) => (
                    <Meter key={k} size="S" label={CATEGORY_LABEL[k] ?? k} value={p.done} minValue={0} maxValue={Math.max(p.total, 1)} valueLabel={`${p.done} de ${p.total}`} />
                  ))}
                </div>
              </DisclosurePanel>
            </Disclosure>
            <p lang="en">{cat.manifest.coverageNote}</p>
          </> },
        ]} />
      <ActiveFilters tags={tags} canClear={filtering} onClear={clearAll} />
      <div className={style({ display: 'flex', flexGrow: 1, minHeight: 0, gap: 8, paddingBottom: 8 })}>
        <ToggleList label="HOME Challenges" query={deferred} current={selected} hidden={hidden} done="Concluído" picking={picking} clear={clearAll} store={challenges.registry} missing={mode === 'missing'}
          selected={multi} select={setMulti} details={setSelected}
          groupArt={sectionArt}
          entries={list.map(c => ({ id:c.id, name:c.label, art:<ChallengePicture art={arts.get(c.id)!} sprites={data.sprites} />, aside:<ChallengeGames art={arts.get(c.id)!} />, group:SECTION_LABEL[c.section] ?? c.section,
            extra:lifecycleOf(c) === 'unverified' ? 'Unverified' : c.levels.map(l => l.target).filter(Boolean).join(' / '),
            keys:tiersOf(c).map(t => hcKey(c.id,t)), suggested:crossLinks.has(`hc:${c.id}`) }))} />
        {wide && current && (
          <aside aria-label="Detalhes do desafio selecionado" className={style({ width: 440, flexShrink: 0, minHeight: 0, overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg' })}>
            {controls}
            {panel}
          </aside>
        )}
      </div>
      <SelectionBar store={challenges.registry} items={fillItems} keys={selectedTiers} count={multi.size} done="concluídos" names={() => cat.challenges.filter((c) => multi.has(c.id)).map((c) => c.label)} onClear={() => setMulti(new Set())} />
      {!wide && (
        <DialogContainer onDismiss={() => setSelected(null)}>
          {current && <Dialog isDismissible size="L"><Heading>{current.label}</Heading><DialogContent>{controls}{panel}</DialogContent></Dialog>}
        </DialogContainer>
      )}
    </div>
  );
}
