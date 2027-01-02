import { num, plural } from '../../domain/text';
import { useDetailLayout } from '../../app/useDetailLayout';
import { editionItem } from '../../ui/Edition';
import { Suspense, lazy, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import type { TextFieldRef } from '@react-spectrum/s2/TextField';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Meter } from '@react-spectrum/s2/Meter';
import { Button } from '@react-spectrum/s2/Button';
import { Badge } from '@react-spectrum/s2/Badge';
import { SegmentedControl, SegmentedControlItem, Text } from '@react-spectrum/s2/SegmentedControl';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { DialogContainer, Dialog, Heading, Content as DialogContent } from '@react-spectrum/s2/Dialog';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { ToastQueue } from '../../app/toasts';
import { undoable } from '../../ui/undoable';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { contextActions } from '../../ui/context-menu';
import { GameGrid, type GameRow } from '../../ui/GameProgress';
import { GuideBar } from '../../ui/GuideBar';
import { Faces, type Face } from '../../ui/Faces';
import Apps from '@react-spectrum/s2/icons/Apps';
import Shapes from '@react-spectrum/s2/icons/Shapes';
import { useApp } from '../../app/context';
import { useBootstrap } from '../../app/useCatalog';
import { Loading } from '../../app/App';
import { loadForms } from '../../data/catalog';
import type { FormsIndex } from '../../domain/boxes';
import { Sprite } from '../origin-dex/Sprite';
import { loadSpCatalog, type SpCatalog, type SpCategory, type SpEntry } from '../../catalog/sp';
import { controlChecked, controlLabel, fillProgress, nextStatus } from '../../domain/fill';
import {
  ACQUISITION_LABEL, BANK_LABEL, GROUP_LABEL, KIND_LABEL, NO_SP_FILTERS, STATUS_LABEL_SP, availabilityAt, enabledCategories, fillItemsOf, filterEntries, groupOf, isEligible, isMarkable,
  progressByCategory, toggleCategory, type SpFilters, type SpGroup, type SpSort,
} from '../../domain/special';
import { CrossLinkPrompts } from '../../ui/CrossLink';
import { FillControls } from '../../ui/FillControls';
import { SelectionBar } from '../../ui/SelectionBar';
import { Toolbox } from '../../ui/Toolbox';
import { ActiveFilters, BankToggle, CollectionHeader, EmptyState, MissingToggle, SelectToggle, filtersLabel, historyOf, replay, useBankTag, type FilterTag } from '../../ui/Collection';
import { searchHint, useCollectionShortcuts } from '../../ui/shortcuts';
import { setModuleFill } from '../../progress/fill-prefs';
import { CATEGORY_ORDER, STATUS_BADGE, STATUS_LABEL } from './labels';

const SpecialPanel = lazy(() => import('./SpecialPanel'));
type Opt = { id: string; name: string };
const all = (label: string, opts: Opt[]): Opt[] => [{ id: 'all', name: label }, ...opts];
const pick = (id: string | number | null) => (id === 'all' || id === null ? null : String(id));

/** Special Pokémon: checklist de objetivos especiais, com preenchimento reutilizado (RegistryStore + FillControls) e associação explícita de exemplares. */
export default function SpecialPokemon() {
  const { special, specialLinks, crossLinks, specialPrefs, setSpecialPrefs, fillPrefs, setFillPrefs } = useApp();
  const { data, error: dataError } = useBootstrap();
  const version = useSyncExternalStore(special.subscribe, special.getVersion);
  useSyncExternalStore(specialLinks.subscribe, specialLinks.getVersion);
  useSyncExternalStore(crossLinks.subscribe, crossLinks.getVersion);
  const awaiting = crossLinks.all().length;
  const [cat, setCat] = useState<SpCatalog | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [forms, setForms] = useState<FormsIndex | null>(null);
  const [f, setF] = useState<SpFilters>(() => { try { return { ...NO_SP_FILTERS, game: sessionStorage.getItem('pbl-sp-game') || null }; } catch { return NO_SP_FILTERS; } });
  useEffect(() => { try { sessionStorage.setItem('pbl-sp-game', f.game ?? ''); } catch { /* vale só nesta tela */ } }, [f.game]);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set(['species-forms']));
  const deferred = useDeferredValue(f.query);
  const [byGame, setByGame] = useState(() => { try { return sessionStorage.getItem('pbl-sp-view') !== 'category'; } catch { return true; } });
  const [picking, setPicking] = useState(false);
  const searchField = useRef<TextFieldRef>(null);
  const wide = useDetailLayout(500);
  const prefs = fillPrefs.modules['special-pokemon'];
  const now = useMemo(() => new Date().toISOString().replace(/\.\d+Z$/, 'Z'), []);

  useEffect(() => {
    let alive = true;
    loadSpCatalog().then((c) => alive && setCat(c), (e: Error) => alive && setLoadError(e.message));
    loadForms().then((f) => alive && setForms(f), () => undefined); // só refina o sprite de formas; sem ele vale o sprite da espécie
    return () => { alive = false; };
  }, []);

  const enabled = useMemo(() => (cat ? enabledCategories(cat, specialPrefs) : new Set<string>()), [cat, specialPrefs]);
  const speciesName = useMemo(() => { const m = new Map((data?.species ?? []).map((s) => [s.id, s.name])); return (dex: number) => m.get(dex); }, [data]);
  const spriteIds = useMemo(() => new Set(data?.sprites.defaultFront ?? []), [data]);
  /** Id PokéAPI do sprite: forma conhecida do índice, senão a espécie (o `Sprite` cai no sprite da espécie se não houver imagem própria). */
  const spriteIdOf = (e: SpEntry) => (e.dex === undefined ? 0 : (e.form ? forms?.species[e.dex]?.f.find(([k]) => k === e.form)?.[1] : undefined) ?? e.dex);
  const statusOf = special.statusOf;
  const entries = cat?.entries ?? [];
  const items = useMemo(() => fillItemsOf(entries, statusOf, enabled),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, enabled, version]);
  const list = useMemo(() => filterEntries(entries, { ...f, query: deferred }, { now, statusOf, enabled, onlyMissing: prefs.onlyMissing, speciesName }).filter((e) => !prefs.onlyBank || e.bank === 'required'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, f, deferred, enabled, prefs.onlyMissing, prefs.onlyBank, version, now, speciesName]);
  const progress = useMemo(() => fillProgress(items), [items]);
  const cats = useMemo(() => (cat ? CATEGORY_ORDER.filter((c) => cat.categories.some((x) => x.id === c)) : []), [cat]);
  const byCat = useMemo(() => progressByCategory(entries, statusOf, cats.filter((c) => enabled.has(c))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, cats, enabled, version]);

  const gameRows = useMemo(() => {
    const rows = new Map<string, GameRow & { picks: Map<number, Face> }>();
    for (const e of entries) {
      if (!enabled.has(e.category)) continue;
      for (const game of e.games) {
        const row = rows.get(game) ?? { id: game, name: game, done: 0, total: 0, picks: new Map<number, Face>() };
        if (e.dex !== undefined && isEligible(e) && !row.picks.has(e.dex)) row.picks.set(e.dex, { id: spriteIdOf(e), species: e.dex, ...(e.form ? { formKey: e.form } : {}) });
        if (isEligible(e)) { row.total++; if (statusOf(e.id) === 'registered') row.done++; }
        rows.set(game, row);
      }
    }
    return [...rows.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, enabled, version, forms]);

  const patch = (p: Partial<SpFilters>) => setF((x) => ({ ...x, ...p }));
  const setMissing = (onlyMissing: boolean) => setFillPrefs((p) => setModuleFill(p, 'special-pokemon', { onlyMissing }));
  const setBank = (onlyBank: boolean) => setFillPrefs((p) => setModuleFill(p, 'special-pokemon', { onlyBank }));
  const bankTag = useBankTag(prefs.onlyBank === true, () => setBank(false));
  /** Limpa busca e filtros; a ordem escolhida continua. */
  const clearAll = () => { setF((x) => ({ ...NO_SP_FILTERS, sort: x.sort })); setFillPrefs((p) => setModuleFill(p, 'special-pokemon', { onlyMissing: false, onlyBank: false })); };
  const tags: FilterTag[] = [
    f.dex !== null && { label: `Espécie: ${speciesName(f.dex) ?? f.dex}`, clear: () => patch({ dex: null }) },
    f.game !== null && { label: `Jogo: ${f.game}`, clear: () => patch({ game: null }) },
    f.generation !== null && { label: `Geração ${f.generation}`, clear: () => patch({ generation: null }) },
    f.category !== null && { label: `Categoria: ${cat?.categories.find((c) => c.id === f.category)?.label ?? f.category}`, clear: () => patch({ category: null }) },
    f.availability !== null && { label: `Disponibilidade: ${STATUS_LABEL_SP[f.availability]}`, clear: () => patch({ availability: null }) },
    f.bank !== null && { label: `Bank: ${BANK_LABEL[f.bank]}`, clear: () => patch({ bank: null }) },
    f.group !== null && { label: `Grupo: ${GROUP_LABEL[f.group]}`, clear: () => patch({ group: null }) },
    f.status !== null && { label: `Registro: ${STATUS_LABEL[f.status]}`, clear: () => patch({ status: null }) },
    ...bankTag,
  ].flatMap((x) => (x ? [x] : []));
  const filtering = tags.length > 0 || f.query.trim() !== '' || prefs.onlyMissing || prefs.onlyBank === true;
  /** Ordem do guia: a mesma das categorias na tela. */
  const guideIds = cats.filter((c) => enabled.has(c)).flatMap((c) => list.filter((e) => e.category === c).map((e) => e.id));
  const step = (by: number) => { const i = open ? guideIds.indexOf(open) : -1; const next = i < 0 ? undefined : guideIds[i + by]; if (next) setOpen(next); };
  useCollectionShortcuts({
    search: () => searchField.current?.focus(),
    undo: () => replay(special, 'undo'), redo: () => replay(special, 'redo'),
    selectAll: () => setSelected(new Set(list.map((e) => e.id))),
    escape: () => {
      if (selected.size) setSelected(new Set()); else if (picking) setPicking(false); else if (open) setOpen(null); else return false;
      return true;
    },
    previous: () => step(-1), next: () => step(1),
  });

  if (loadError || dataError) {
    return <div className={style({ padding: 16 })}><InlineAlert variant="negative"><AlertHeading>Falha ao carregar os dados</AlertHeading><AlertContent>{loadError ?? dataError} <Button variant="secondary" onPress={() => window.location.reload()}>Tentar novamente</Button></AlertContent></InlineAlert></div>;
  }
  if (!cat || !data) return <Loading />;

  const current = open ? entries.find((e) => e.id === open) ?? null : null;
  const mode = prefs.mode;
  const keys = list.map((e) => e.id);
  const gens = [...new Set(entries.map((e) => e.generation).filter((g): g is number => g !== undefined))].sort((a, b) => a - b);
  const games = [...new Set(entries.flatMap((e) => e.games))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const speciesOpts = [...new Set(entries.map((e) => e.dex).filter((d): d is number => d !== undefined))].sort((a, b) => a - b)
    .map((d) => ({ id: String(d), name: `#${d} ${speciesName(d) ?? ''}`.trim() }));
  const toggle = (e: SpEntry) => { const r = special.set(e.id, nextStatus(statusOf(e.id), mode)); if (!r.ok) ToastQueue.negative(r.error); else undoable(special, `${e.name}: marcação atualizada.`); };
  /** Busca ou filtro além do jogo escolhido na vista “Por jogo”. */
  const filteringText = f.query.trim() !== '' || prefs.onlyMissing || prefs.onlyBank === true || tags.some((t) => !byGame || !t.label.startsWith('Jogo: '));
  const enabledCount = entries.filter((e) => enabled.has(e.category)).length;

  const note = (
    <p className={style({ font: 'body-sm', color: 'neutral-subdued', margin: 0 })} role="note">
      Catálogo parcial ({cat.manifest.catalogVersion}). Contam {progress.eligible} objetivos verificados, obrigatórios e armazenáveis. Associe o exemplar especial manualmente. {cat.manifest.coverageNote}
    </p>
  );

  const searchBar = (
    <div role="group" aria-label="Filtros" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' })}>
      <BankToggle place="filters" value={prefs.onlyBank === true} onChange={setBank} />
      <Picker aria-label="Filtrar por espécie" selectedKey={f.dex === null ? 'all' : String(f.dex)} onSelectionChange={(k) => patch({ dex: pick(k) === null ? null : Number(k) })} styles={style({ width: 200 })}
        items={all('Espécie: todas', speciesOpts)}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por jogo" selectedKey={f.game ?? 'all'} onSelectionChange={(k) => patch({ game: pick(k) })} styles={style({ width: 230 })}
        items={all('Jogo: todos', games.map((g) => ({ id: g, name: g })))}>{editionItem}</Picker>
      <Picker aria-label="Filtrar por geração" selectedKey={f.generation === null ? 'all' : String(f.generation)} onSelectionChange={(k) => patch({ generation: pick(k) === null ? null : Number(k) })} styles={style({ width: 150 })}
        items={all('Geração: todas', gens.map((g) => ({ id: String(g), name: `Geração ${g}` })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por categoria" selectedKey={f.category ?? 'all'} onSelectionChange={(k) => patch({ category: pick(k) as SpCategory | null })} styles={style({ width: 280 })}
        items={all('Categoria: todas', cat.categories.map((c) => ({ id: c.id, name: c.label })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por disponibilidade" selectedKey={f.availability ?? 'all'} onSelectionChange={(k) => patch({ availability: pick(k) as SpFilters['availability'] })} styles={style({ width: 220 })}
        items={all('Disponibilidade: todas', Object.entries(STATUS_LABEL_SP).map(([id, name]) => ({ id, name })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por dependência do Bank" selectedKey={f.bank ?? 'all'} onSelectionChange={(k) => patch({ bank: pick(k) as SpFilters['bank'] })} styles={style({ width: 220 })}
        items={all('Bank: todos', Object.entries(BANK_LABEL).map(([id, name]) => ({ id, name })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por grupo" selectedKey={f.group ?? 'all'} onSelectionChange={(k) => patch({ group: pick(k) as SpGroup | null })} styles={style({ width: 270 })}
        items={all('Grupo: todos', Object.entries(GROUP_LABEL).map(([id, name]) => ({ id, name })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Filtrar por situação de registro" selectedKey={f.status ?? 'all'} onSelectionChange={(k) => patch({ status: pick(k) as SpFilters['status'] })} styles={style({ width: 200 })}
        items={all('Registro: todos', Object.entries(STATUS_LABEL).map(([id, name]) => ({ id, name })))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
      <Picker aria-label="Ordenar por" selectedKey={f.sort} onSelectionChange={(k) => patch({ sort: String(k) as SpSort })} styles={style({ width: 190 })}
        items={[{ id: 'urgency', name: 'Ordem: urgência' }, { id: 'name', name: 'Ordem: nome' }, { id: 'generation', name: 'Ordem: geração' }]}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
    </div>
  );

  const fillBar = <FillControls moduleId="special-pokemon" store={special} items={items} filteredKeys={keys} selected={selected} onSelect={setSelected} noun="objetivos" />;
  const controls = current && <GuideBar ids={guideIds} current={current.id} pending={(id) => items.some((i) => i.key === id && i.eligible && i.status !== 'registered')}
    title={current.name} visit={setOpen} close={wide ? () => setOpen(null) : undefined} art={current.dex !== undefined && <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={spriteIdOf(current)} fallbackId={current.dex} size={56} formKey={current.form} />} />;
  const panel = current && (
    <Suspense fallback={<Loading />}>
      <SpecialPanel key={current.id} entry={current} bootstrap={data} now={now} mode={mode} onClose={() => setOpen(null)} />
    </Suspense>
  );
  const tile = (e: SpEntry) => {
    const av = availabilityAt(e, now);
    const st = statusOf(e.id);
    return (
      <li key={e.id} data-done={st === 'registered' || undefined} {...contextActions(e.name, () => [
        { id: 'open', label: 'Abrir guia', run: () => setOpen(e.id) },
        ...(isMarkable(e) ? [{ id: 'mark', label: controlChecked(st, mode) ? `Desmarcar: ${controlLabel(mode)}` : `Marcar: ${controlLabel(mode)}`, run: () => toggle(e) }] : []),
        ...e.games.map((game, i) => ({ id: 'game' + i, label: `Ver só ${game}`, run: () => { setByGame(true); patch({ game }); } })),
      ])}>
        {(picking || selected.size > 0) && <span className="sp-select"><Checkbox aria-label={`Selecionar ${e.name}`} isSelected={selected.has(e.id)} onChange={(on) => setSelected((s) => { const n = new Set(s); if (on) n.add(e.id); else n.delete(e.id); return n; })} /></span>}
        <button type="button" className="sp-open" onClick={() => setOpen(e.id)} aria-label={`Abrir guia de ${e.name}`}>
          <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={spriteIdOf(e)} fallbackId={e.dex} size={72} formKey={e.form} />
          <span className="sp-name">{e.name}</span>
        </button>
        <span className={style({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 4 })}>
          {e.bank === 'required' && av.status === 'available'
            ? <Badge size="S" variant="negative" fillStyle="subtle">Só até o Bank fechar</Badge>
            : <Badge size="S" variant={STATUS_BADGE[av.status]} fillStyle="subtle">{STATUS_LABEL_SP[av.status]}</Badge>}
          {crossLinks.has(`sp:${e.id}`) && <Badge size="S" variant="notice">A confirmar</Badge>}
          {st === 'pending' && <Badge size="S" variant="informative" fillStyle="subtle">{STATUS_LABEL[st]}</Badge>}
        </span>
        <Checkbox aria-label={`${controlLabel(mode)}: ${e.name}`} isDisabled={!isMarkable(e)} isSelected={controlChecked(st, mode)} onChange={() => toggle(e)}>{controlLabel(mode)}</Checkbox>
      </li>
    );
  };
  const showGames = byGame && !filteringText && !f.game;
  const chooseView = (next: boolean) => {
    setByGame(next); patch({ game: null });
    try { sessionStorage.setItem('pbl-sp-view', next ? 'game' : 'category'); } catch { /* vale só nesta tela */ }
  };
  const isOpen = (c: string) => filteringText || expanded.has(c);

  return (
    <div data-collection-layout="" className={style({ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0, overflow: 'auto' })}>
      <CollectionHeader title="Special Pokémon" label="Registrados no HOME" done={progress.registered} total={progress.eligible} history={historyOf(special)}
        brief={list.length !== enabledCount && `${num(list.length)} de ${plural(enabledCount, 'objetivo', 'objetivos')}`}
        status={`${list.length === enabledCount ? plural(enabledCount, 'objetivo', 'objetivos') : `${num(list.length)} de ${plural(enabledCount, 'objetivo', 'objetivos')}`} · ${num(progress.eligible - progress.registered)} faltantes`} />
      <Toolbox label="Buscar objetivos especiais" result={`Ver ${plural(list.length, 'objetivo', 'objetivos')}`}
        search={<SearchField ref={searchField} aria-label="Pesquisar objetivo, espécie ou jogo" placeholder={searchHint('Objetivo, espécie ou jogo')} value={f.query} onChange={(v) => patch({ query: v })} styles={style({ width: { default: 'full', sm: 180 }, flexGrow: 1, maxWidth: { default: 'full', sm: 320 } })} />}
        toggles={<>
          <MissingToggle value={prefs.onlyMissing} onChange={setMissing} />
          <BankToggle value={prefs.onlyBank === true} onChange={setBank} />
          <SelectToggle value={picking} count={selected.size} onChange={setPicking} />
          {mode === 'missing' && <strong>Marcando pendentes</strong>}
        </>}
        tools={[
          { id: 'filters', label: filtersLabel(tags.length), content: () => searchBar },
          { id: 'categories', label: 'Categorias', content: () => <>
          <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 8 })}>
            {cats.map((c) => {
              const def = cat.categories.find((x) => x.id === c)!;
              const p = byCat.find((x) => x.category === c);
              return (
                <div key={c} className={style({ display: 'flex', flexDirection: 'column', gap: 4 })}>
                  <Checkbox isSelected={enabled.has(c)} onChange={(on) => setSpecialPrefs((s) => toggleCategory(s, c, on))}>{`${def.label} (${entries.filter((e) => e.category === c).length})`}</Checkbox>
                  {p && p.eligible > 0 && <Meter size="S" label="Registrados" value={p.registered} minValue={0} maxValue={p.eligible} valueLabel={`${p.registered} de ${p.eligible} (${p.pending} pendentes${p.optionalRegistered ? `; ${p.optionalRegistered} extras` : ''})`} />}
                  {p && p.eligible === 0 && enabled.has(c) && <span className={style({ font: 'body-sm', color: 'neutral-subdued' })}>Sem objetivos elegíveis (só opcionais, não verificados ou registros exclusivos).</span>}
                </div>
              );
            })}
          </div>
          </> },
          { id: 'bulk', label: 'Em massa', content: () => fillBar },
          { id: 'coverage', label: 'Cobertura', content: () => note },
        ]} />
      <ActiveFilters tags={tags} canClear={filtering} onClear={clearAll} />
      {awaiting > 0 && <Disclosure><DisclosureTitle>{`A confirmar (${awaiting})`}</DisclosureTitle><DisclosurePanel><CrossLinkPrompts /></DisclosurePanel></Disclosure>}
      <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingY: 8 })}>
        <SegmentedControl aria-label="Acompanhar" selectedKey={byGame ? 'game' : 'category'} onSelectionChange={(k) => chooseView(k === 'game')}>
          <SegmentedControlItem id="game"><Apps /><Text>Por jogo</Text></SegmentedControlItem>
          <SegmentedControlItem id="category"><Shapes /><Text>Por categoria</Text></SegmentedControlItem>
        </SegmentedControl>
        {f.game && <ActionButton onPress={() => patch({ game: null })}>{`Voltar a todos os jogos`}</ActionButton>}
      </div>
      <div className={style({ display: 'flex', flexGrow: 1, gap: 8, paddingBottom: 8, alignItems: 'start' })} style={byGame && !f.game ? { flexGrow: 0 } : undefined}>
        <section aria-label="Checklist de objetivos especiais" className={style({ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 })}>
          {showGames && <GameGrid rows={gameRows.map((r) => ({ ...r, faces: r.picks.size > 0 && <Faces sprites={data.sprites} faces={[...r.picks.values()].slice(0, 3)} /> }))} selected={f.game} onSelect={(game) => patch({ game })} />}
          {!showGames && byGame && f.game && <ul aria-label={f.game} className="sp-tiles">{list.map(tile)}</ul>}
          {!showGames && !(byGame && f.game) && cats.filter((c) => enabled.has(c)).map((c) => {
            const def = cat.categories.find((x) => x.id === c)!;
            const rows = list.filter((e) => e.category === c);
            if (rows.length === 0 && filteringText) return null;
            return (
              <Disclosure key={c} isExpanded={isOpen(c)} onExpandedChange={(v) => setExpanded((s) => { const n = new Set(s); if (v) n.add(c); else n.delete(c); return n; })}>
                <DisclosureTitle>{`${def.label} (${num(rows.length)})`}</DisclosureTitle>
                <DisclosurePanel>
                  <p className={style({ font: 'body-sm', color: 'neutral-subdued', margin: 0, paddingBottom: 4 })}>{def.description}</p>
                  <ul aria-label={def.label} className="sp-tiles">{rows.map(tile)}</ul>
                </DisclosurePanel>
              </Disclosure>
            );
          })}
          {!showGames && list.length === 0 && <EmptyState title="Nenhum objetivo" onClear={filtering ? clearAll : undefined}>{filtering ? 'Nada corresponde à busca e aos filtros.' : 'Ative uma categoria em “Categorias”.'}</EmptyState>}
        </section>
        {wide && current && (
          <aside aria-label="Guia de obtenção do objetivo" className={style({ width: 500, flexShrink: 0, maxHeight: 'screen', overflow: 'auto', backgroundColor: 'layer-1', borderRadius: 'lg' })}>
            {controls}
            {panel}
          </aside>
        )}
      </div>
      <SelectionBar store={special} items={items} keys={selected} count={selected.size} done="registrados" names={() => entries.filter((e) => selected.has(e.id)).map((e) => e.name)} onClear={() => setSelected(new Set())} />
      {!wide && (
        <DialogContainer onDismiss={() => setOpen(null)}>
          {current && <Dialog isDismissible size="L"><Heading>{current.name}</Heading><DialogContent>{controls}{panel}</DialogContent></Dialog>}
        </DialogContainer>
      )}
    </div>
  );
}
