import './area.css';
import { Switch } from '@react-spectrum/s2/Switch';
import { useFamily, FamilyCount } from './family-context';
import { needNames, sexLabel, sexNeeds, type Member } from '../../domain/families';
import { AreaHelp } from './AreaHelp';
import type { AreaStop } from '../../domain/area-stops';
import { editionItem } from '../../ui/Edition';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { loadEncounters, loadLocations, type Bootstrap } from '../../data/catalog';
import { isObtainedState, isWildMethod, encounterLines, type EncounterLine } from '../../data/origins-view';
import type { BoxEntry } from '../../domain/boxes';
import { createPortal } from 'react-dom';
import { DialogTrigger } from '@react-spectrum/s2/Dialog';
import { Popover } from '@react-spectrum/s2/Popover';
import Search from '@react-spectrum/s2/icons/Search';
import Filter from '@react-spectrum/s2/icons/Filter';
import { useApp } from '../../app/context';
import { defaultTrainer } from '../../progress/trainer-profiles';
import { EntryCell } from './EntryCell';
import { times, methodName } from '../../domain/rank-spots';
import { areaStops, encounterPeriod } from '../../domain/area-stops';
import { areaId, areaMemory, rememberArea } from './area-memory';
import { mergeEncounters } from '../../domain/condition-text';
import { tallyOrigins } from '../../domain/dex-focus';
import { groupById } from '../../domain/origin-equivalence';
import { dexTarget } from '../../domain/dex-target';
import { plural } from '../../domain/text';
import { ToastQueue } from '../../app/toasts';
import { undoable } from './mobile';
import { EditionIcon } from '../../ui/Edition';
import { Chance, Method } from '../../ui/Encounter';

const stack = style({ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0, font: 'body-sm' });
const field = style({ width: 'full', minWidth: 0 });
const toolbar = 'area-toolbar';

/** O símbolo é lido como palavra por leitores de tela (o texto vai no nome do cartão). */
const SexMark = ({ sex }: { sex: 'male' | 'female' }) => <b className="sex-mark" aria-hidden="true">{sexLabel[sex]}</b>;
const sexWord = { male: 'macho', female: 'fêmea', any: '', none: '' };

const stopId = (stop: AreaStop) => areaId(stop.slug, stop.name);

function useLocalClock(enabled: boolean) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!enabled) return;
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const current = new Date();
      setNow(current);
      // Os intervalos menores do catálogo mudam aos minutos 00, 20 e 40.
      const delay = (20 - current.getMinutes() % 20) * 60000 - current.getSeconds() * 1000 - current.getMilliseconds();
      timer = window.setTimeout(refresh, delay + 50);
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [enabled]);
  return now;
}

export default function AreaPanel({ core, mobileControls, sprites, spriteIds, catalog, targets, onSelect, onResults, selectedKeys, lead, extra }: {
  /** Celular: seletor de visão e filtros da Dex, para haver uma única barra. */
  lead?: ReactNode;
  extra?: ReactNode;
  core: Bootstrap['core'];
  mobileControls: HTMLElement | null;
  sprites: Bootstrap['sprites'];
  spriteIds: ReadonlySet<number>;
  targets: readonly BoxEntry[];
  catalog: readonly BoxEntry[];
  selectedKeys: ReadonlySet<string>;
  onResults: (entries: BoxEntry[]) => void;
  onSelect: (key: string) => void;
}) {
  const families = useFamily();
  const [previous] = useState(areaMemory.now);
  const [region, setRegion] = useState(previous.region);
  const [details, setDetails] = useState(previous.details);
  const [method, setMethod] = useState(previous.method);
  const [order, setOrder] = useState(previous.order);
  const [grouped, setGrouped] = useState(previous.grouped);
  const panel = useRef<HTMLDivElement>(null);
  const restoreArea = useRef<string | null>(null);
  const [focus, setFocus] = useState(previous.focus);
  const [game, setGame] = useState(previous.game);
  const [query, setQuery] = useState(previous.query);
  const [limit, setLimit] = useState(8);
  const [lines, setLines] = useState<EncounterLine[] | 'error' | null>(null);
  const [timeFilter, setTimeFilter] = useState(previous.timeFilter);
  useEffect(() => {
    rememberArea({ region, details, method, order, grouped, focus, game, query, timeFilter });
  }, [region, details, method, order, grouped, focus, game, query, timeFilter]);
  const { profiles, store } = useApp();
  const edition = core.versions.find(v => v.id === game);
  const trainer = defaultTrainer(profiles, edition && 'game:' + edition.identifier);
  const group = edition?.versionGroupId;
  const generation = core.versionGroups.find(g => g.id === group)?.generationId;
  const periods = generation === 2 || generation === 4;
  const timed = periods || game === 25 || game === 26;
  const now = useLocalClock(timed && timeFilter === 'now');
  const current = periods ? encounterPeriod(now.getHours(), generation) : 'clock';
  const period = timeFilter === 'now' ? current : timeFilter;
  const targetKeys = useMemo(() => new Set(targets.map(target => target.key)), [targets]);
  /** Evoluções com sexo definido que faltam, por Pokémon que pode dar origem a elas. */
  const needs = useMemo(() => {
    const out = new Map<string, Member[]>();
    if (families) for (const entry of catalog) {
      const list = sexNeeds(families, entry.key, key => targetKeys.has(key));
      if (list.length) out.set(entry.key, list);
    }
    return out;
  }, [families, catalog, targetKeys]);
  /** Alvos e quem os filtros esconderiam (já obtido, por exemplo), mas ainda serve para uma evolução que falta. */
  const shown = useMemo(() => [...targets, ...catalog.filter(entry => needs.has(entry.key) && !targetKeys.has(entry.key))]
    .sort((a, b) => Number(a.kind === 'female') - Number(b.kind === 'female')), [targets, catalog, needs, targetKeys]);
  const byKey = useMemo(() => new Map(shown.map(entry => [entry.key, entry])), [shown]);
  const [retry, setRetry] = useState(0);
  const entries = useMemo(() => {
    const groups = new Map<number, Map<string, string>>();
    for (const target of shown) {
      const group = groups.get(target.pokemonId) ?? new Map<string, string>();
      group.set(target.key, target.label);
      groups.set(target.pokemonId, group);
    }
    return groups;
  }, [shown]);

  useEffect(() => {
    if (game === null) return;
    let active = true;
    async function load(versionId: number) {
      const version = core.versions.find(v => v.id === versionId);
      const generation = core.versionGroups.find(g => g.id === version?.versionGroupId)?.generationId;
      if (!generation) throw Error('Geração ausente');
      const ids = [...new Set(catalog.map(t => t.speciesId))];
      const [locations, rows] = await Promise.all([
        loadLocations(), Promise.all(ids.map(id => loadEncounters(id, generation)))
      ]);
      if (!active) return;
      const idsInScope = new Set(catalog.map(target => target.pokemonId));
      const matches = rows.flatMap(group => group.filter(row => row[1] === versionId && idsInScope.has(row[0])));
      setLines(encounterLines(matches, versionId, core, locations));
    }
    load(game).catch(() => { if (active) setLines('error'); });
    return () => { active = false; };
  }, [core, catalog, game, retry]);

  const regions = useMemo(() => Array.isArray(lines)
    ? [...new Set(lines.filter(line => isWildMethod(line.method)).flatMap(line => line.mapRegion ? [line.mapRegion] : []))]
        .sort((a,b) => a.localeCompare(b,'pt-BR'))
    : [], [lines]);
  const methods = useMemo(() => Array.isArray(lines)
    ? [...new Set(lines.map(line => line.method).filter(isWildMethod))]
        .sort((a, b) => (methodName[a] ?? a).localeCompare(methodName[b] ?? b, 'pt-BR'))
    : [], [lines]);
  /** Objetivos do recorte que ainda faltam nesta área. */
  const missingAt = (stop: AreaStop) => [...stop.targets.keys()].flatMap(id => [...(entries.get(id)?.keys() ?? [])]).filter(key => targetKeys.has(key) && !isObtainedState(store.stateOf(key)));
  const hunt = (stop: AreaStop) => {
    const keys = missingAt(stop).filter(key => store.stateOf(key) === 'pending');
    const failed = store.applyBulk({ kind: 'state', state: 'planned' }, keys, `Caça em ${stop.name} (${keys.length})`);
    if (failed.length) ToastQueue.negative(`Não foi possível salvar ${failed.length} de ${keys.length}.`);
    else undoable(store, `${plural(keys.length, 'Pokémon entrou', 'Pokémon entraram')} na sua caça.`);
  };
  const suggestions = useMemo(() => game !== null ? [] : tallyOrigins(targets, key => store.get(key)?.desiredOriginId ?? dexTarget(byKey.get(key)!), key => !isObtainedState(store.stateOf(key)))
    .filter(t => t.missing > 0).map(t => ({ ...t, versions: core.versions.filter(v => groupById(t.id)?.members.includes(v.identifier) || groupById(t.id)?.members.includes(v.identifier + ':vc')) }))
    .filter(t => t.versions.length).slice(0, 6), [game, targets, byKey, store, core]);
  const stops = useMemo(() => {
    if (!Array.isArray(lines)) return [];
    const labels = new Map([...entries].map(([id, names]) => [id, [...names].flatMap(([key, name]) => [name, ...(needs.get(key) ?? []).map(m => m.entry.label)])]));
    const found = areaStops(lines, query, labels, period, now, method, order === 'name' ? 'name' : 'count', { region, details });
    if (order !== 'missing') return found;
    // A ordem é calculada ao abrir ou filtrar: marcar um Pokémon não faz os cartões trocarem de lugar.
    const left = new Map(found.map(stop => [stop, missingAt(stop).length]));
    return found.sort((a, b) => left.get(b)! - left.get(a)!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, query, entries, needs, period, now, method, order, region, details]);
  const position = focus ? stops.findIndex(stop => stopId(stop) === focus) : -1;
  const filtered = useMemo(() => focus ? stops.filter(stop => stopId(stop) === focus) : stops, [focus, stops]);
  const sections = useMemo(() => filtered.map(stop => {
    const groups = new Map<string, { title: string; keys: string[]; done: number; total: number }>();
    for (const id of stop.targets.keys()) {
      for (const key of entries.get(id)!.keys()) {
        const family = families?.byKey.get(key);
        const groupId = grouped ? family?.id ?? key : 'all';
        const row = groups.get(groupId) ?? { title: family?.title ?? byKey.get(key)!.label, keys: [] as string[], done: 0, total: 0 };
        row.keys.push(key);
        groups.set(groupId, row);
        // Quem só entra para evoluir não muda a contagem dos objetivos filtrados.
        if (!targetKeys.has(key)) continue;
        row.total++;
        if (family?.members.some(member => member.entry.key === key && member.done)) row.done++;
      }
    }
    if (grouped) for (const row of groups.values()) {
      const family = families?.byKey.get(row.keys[0]!);
      if (family) {
        const order = new Map(family.members.map((m, i) => [m.entry.key, i]));
        row.keys.sort((a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity));
      }
    }
    const rows = [...groups.values()];
    return { stop, groups: rows, total: rows.reduce((n, row) => n + row.total, 0),
      done: rows.reduce((n, row) => n + row.done, 0) };
  }), [filtered, entries, grouped, families, byKey, targetKeys]);
  useEffect(() => {
    const results = new Set<BoxEntry>();
    for (const section of sections) for (const row of section.groups)
      for (const key of row.keys) if (targetKeys.has(key)) results.add(byKey.get(key)!);
    onResults([...results]);
  }, [sections, byKey, targetKeys, onResults]);
  const visible = sections.slice(0, limit);
  useLayoutEffect(() => {
    if (focus) {
      panel.current?.closest('[data-dex-entries]')?.scrollTo({ top: 0 });
    } else if (restoreArea.current) {
      const cards = panel.current?.querySelectorAll<HTMLElement>('[data-area-id]');
      const card = Array.from(cards ?? []).find(el => el.dataset.areaId === restoreArea.current);
      card?.scrollIntoView({ block: 'nearest' });
      card?.querySelector<HTMLButtonElement>('button[aria-label^="Focar em"]')?.focus({ preventScroll: true });
      restoreArea.current = null;
    }
  }, [focus]);
  const count = new Set(visible.flatMap(({ stop }) => [...stop.targets.keys()])).size;
  const areaSearch = <SearchField label="Área, região, Pokémon ou método" styles={field} value={query} autoFocus={!!mobileControls}
    onChange={value => { setQuery(value); setFocus(null); setLimit(8); }} />;
  const hint = (generation === 1 ? 'Os jogos da geração 1 não mostram o sexo. ' : '') + (details ? 'Chance e nível por método e condição. Confira forma, sexo e origem no guia.' : 'Confira forma, sexo e origem no guia.');
  const queryChip = query && <ActionButton aria-label={'Limpar busca por ' + query} onPress={() => { setQuery(''); setFocus(null); setLimit(8); }}>
    <span className={style({ truncate: true, maxWidth: 160 })}>{query} ×</span>
  </ActionButton>;
  const options = <>
      {(trainer.name || trainer.trainerId) && <span className={style({ font: 'body-sm' })}>
        {[trainer.source, trainer.name, trainer.trainerId && 'ID ' + trainer.trainerId].filter(Boolean).join(' · ')}
      </span>}
      <div className="area-options">
        {regions.length > 1 && <Picker label="Região" styles={field} selectedKey={region || 'all'} onSelectionChange={key => {
          setRegion(key === 'all' ? '' : String(key)); setFocus(null); setLimit(8);
        }}>
          {['all', ...regions].map(id => <PickerItem key={id} id={id}>{id === 'all' ? 'Todas as regiões' : id}</PickerItem>)}
        </Picker>}
        <Picker label="Método" styles={field} selectedKey={method || 'all'} onSelectionChange={key => {
          setMethod(key === 'all' ? '' : String(key)); setFocus(null); setLimit(8);
        }}>
          {['all', ...methods].map(id => <PickerItem key={id} id={id}>{id === 'all' ? 'Todos os métodos' : (methodName[id] ?? id)}</PickerItem>)}
        </Picker>
        <Picker label="Ordenar áreas" styles={field} selectedKey={order} onSelectionChange={key => {
          setOrder(String(key)); setLimit(8);
        }}>
          <PickerItem id="missing">Mais faltantes</PickerItem>
          <PickerItem id="count">Mais Pokémon</PickerItem>
          <PickerItem id="name">Nome e número</PickerItem>
        </Picker>
      </div>
      <div className="area-actions">
        <Switch isSelected={grouped} onChange={setGrouped}>Agrupar por família</Switch>
        <Switch isSelected={details} onChange={setDetails}>Mostrar níveis</Switch>
        {!mobileControls && queryChip}
        {(query || method || region || (timed && timeFilter !== 'all')) && <ActionButton onPress={() => {
          setQuery(''); setMethod(''); setRegion(''); setTimeFilter('all'); setFocus(null); setLimit(8);
        }}>Limpar filtros da área</ActionButton>}
      </div>
  </>;
  /** Tudo o que aparece no local neste horário, sem os filtros de alvo, busca ou método. */
  function spawnsAt(stop: AreaStop) {
    if (!Array.isArray(lines)) return [];
    const first = new Map<number, BoxEntry>();
    for (const e of catalog) if (!first.has(e.pokemonId)) first.set(e.pokemonId, e);
    const names = new Map([...first].map(([id, e]) => [id, [e.label]]));
    const full = areaStops(lines, '', names, period, now, '', 'name', { details: true }).find(s => stopId(s) === stopId(stop));
    return full ? [...full.targets].flatMap(([id, contexts]) => [...contexts].map(context => ({
      id: id + '|' + context, key: first.get(id)!.key, name: first.get(id)!.label, wanted: stop.targets.has(id),
      ...full.info.get(id + '|' + context)!,
    }))).sort((a, b) => (b.chance ?? -1) - (a.chance ?? -1) || a.name.localeCompare(b.name, 'pt-BR')) : [];
  }
  const timePicker = timed && <Picker aria-label="Horário" label="Horário" styles={field} selectedKey={timeFilter}
      onSelectionChange={key => { setFocus(null); setTimeFilter(String(key)); setLimit(8); }}>
      <PickerItem id="now">{periods ? (mobileControls ? times[current] : 'Agora · ' + times[current]) : mobileControls ? 'Agora' : 'Agora · hora local'}</PickerItem>
      <PickerItem id="all">Todos os horários</PickerItem>
      {periods && <PickerItem id="Time Morning">Manhã · 04h–10h</PickerItem>}
      {periods && <PickerItem id="Time Day">{generation === 2 ? 'Dia · 10h–18h' : 'Dia · 10h–20h'}</PickerItem>}
      {periods && <PickerItem id="Time Night">{generation === 2 ? 'Noite · 18h–04h' : 'Noite · 20h–04h'}</PickerItem>}
    </Picker>;
  const controls = (
    <div className={mobileControls ? style({ display: 'flex', alignItems: 'center', gap: 4, paddingY: 4 }) : toolbar}>
    {mobileControls && lead}
    <Picker aria-label="Jogo de captura" label={mobileControls ? undefined : 'Jogo de captura'} placeholder={mobileControls ? 'Escolher jogo' : 'Escolha uma edição'} styles={field}
      selectedKey={game} onSelectionChange={key => {
        if (key === game) return;
        setFocus(null);
        setTimeFilter('now');
        setMethod('');
        setRegion('');
        setGame(Number(key));
        setLines(null);
        setQuery('');
        setLimit(8);
      }}>
      {core.versions.filter(v => core.versionGroups.some(g => g.id === v.versionGroupId && g.generationId <= 8))
        .map(v => editionItem({ id: v.id, game: v.identifier, name: (v.name ?? v.identifier) + (core.versions.some(other => other.id !== v.id && other.name === v.name) ? ' (' + v.identifier + ')' : '') }))}
    </Picker>
    {!mobileControls && timePicker}
    {game !== null && (mobileControls ? <DialogTrigger>
      <ActionButton aria-label={query ? 'Buscar na área: ' + query : 'Buscar na área'}><Search /></ActionButton>
      <Popover placement="top end" size="S"><div className={style({ padding: 12 })}>{areaSearch}</div></Popover>
    </DialogTrigger> : areaSearch)}
    {mobileControls && <DialogTrigger>
      <ActionButton aria-label={method || region || grouped || details ? 'Opções da área (ativas)' : 'Opções da área'}><Filter /></ActionButton>
      <Popover placement="top end" size="M"><div data-area-options="" className={style({ display: 'flex', flexDirection: 'column', gap: 12, padding: 12, font: 'body-sm' })}>
        {Array.isArray(lines) && <>
          {timePicker}
          {options}
          <span className={style({ color: 'neutral-subdued' })}>{hint}</span>
        </>}
        {extra}
      </div></Popover>
    </DialogTrigger>}
    </div>
  );
  return <div ref={panel} data-area-panel="" className={stack}>
    {mobileControls ? createPortal(controls, mobileControls) : controls}
    {game === null && <div className="area-hint">
      <strong>Escolha um jogo para começar</strong>
      <span>Combine local, região, Pokémon ou método na busca. Experimente “Rota 1 Pidgey”.</span>
      {suggestions.length > 0 && <div className="area-suggest" role="group" aria-label="Jogos com mais faltantes">{suggestions.map(t => <div key={t.id}>
        <span><EditionIcon id={t.id} /><strong>{t.label}</strong> · {t.missing === 1 ? 'falta' : 'faltam'} {t.missing}{t.bank && ' · passa pelo Bank'}</span>
        <div>{t.versions.map(v => <ActionButton key={v.id} size="S" onPress={() => { setLines(null); setGame(v.id); }}>{v.name ?? v.identifier}</ActionButton>)}</div>
      </div>)}</div>}
    </div>}
    {game !== null && (lines === 'error' ? <>
      <span role="alert">Falha ao carregar os encontros.</span>
      <ActionButton onPress={() => { setLines(null); setRetry(retry + 1); }}>Tentar novamente</ActionButton>
    </> : !lines ? <span role="status">Carregando encontros…</span> : <>
      {mobileControls ? query && <div className="area-actions">{queryChip}</div> : options}
      {focus && <div className="area-actions">
        <ActionButton onPress={() => { restoreArea.current = focus; setLimit(Math.max(limit, position + 1)); setFocus(null); }}>Ver todas as áreas</ActionButton>
        {position >= 0 && stops.length > 1 && <>
          <ActionButton isDisabled={position === 0} onPress={() => setFocus(stopId(stops[position - 1]!))}>Anterior</ActionButton>
          <span aria-live="polite">Área {position + 1} de {stops.length} · {stops[position]!.name}</span>
          <ActionButton isDisabled={position === stops.length - 1} onPress={() => setFocus(stopId(stops[position + 1]!))}>Próxima</ActionButton>
        </>}
      </div>}
      <span role="status">{focus && visible.length ? count + ' Pokémon nesta área' : visible.length > 0
        ? count + (count === 1 ? ' Pokémon em ' : ' Pokémon distintos em ') + visible.length + ' de ' + stops.length + (stops.length === 1 ? ' área' : ' áreas')
        : !entries.size ? 'Nenhum objetivo corresponde aos filtros da Dex.'
        : focus ? 'Nenhum alvo restante nesta área para a busca atual.'
        : query || method || region ? 'Nenhum encontro para estes filtros. Experimente limpar os filtros da área.'
        : timed && timeFilter !== 'all' ? 'Sem encontros neste horário. Experimente Todos os horários.'
        : 'Sem encontros selvagens catalogados para estes objetivos nesta edição.'}{mobileControls && timed && visible.length > 0 && timeFilter !== 'all' ? ' · ' + (periods ? times[period] : 'agora') : ''}</span>
      {!mobileControls && <span className={style({ font: 'detail-sm', color: 'neutral-subdued' })}>{hint}</span>}
      {!visible.length && timed && timeFilter !== 'all' && entries.size > 0 &&
        <ActionButton onPress={() => { setTimeFilter('all'); setLimit(8); }}>Mostrar todos os horários</ActionButton>}
      {visible.map(({stop, groups, done, total}) => <section data-area-id={stopId(stop)} key={stopId(stop)} aria-label={stop.name}
        className="area-card">
        <header className={style({ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: 8, backgroundColor: 'layer-2' })}>
          <h3 className={style({ font: 'title-sm', margin: 0 })}>{stop.name}</h3>
          <AreaHelp stop={stop} game={edition?.identifier ?? ''} spawns={() => spawnsAt(stop)}
            when={!timed || timeFilter === 'all' ? '' : periods ? times[period] ?? '' : 'Agora'} onSelect={onSelect} />
          <span className="area-meta">{stop.region && stop.region + ' · '}{total > done ? <strong>{total - done === 1 ? 'Falta 1' : 'Faltam ' + (total - done)}</strong> : stop.targets.size + ' Pokémon'}</span>
          {total > 0 && <FamilyCount done={done} total={total} />}
          {(() => { const n = missingAt(stop).filter(key => store.stateOf(key) === 'pending').length; return n > 0 && <ActionButton size="S" aria-label={`Colocar na caça ${plural(n, 'faltante', 'faltantes')} de ${stop.name}`} onPress={() => hunt(stop)}>{n === 1 ? 'Caçar este' : `Caçar os ${n}`}</ActionButton>; })()}
          {!focus && stops.length > 1 && <ActionButton size="S" aria-label={'Focar em ' + stop.name}
            onPress={() => setFocus(stopId(stop))}>Só esta área</ActionButton>}
        </header>
        <div className={grouped ? 'area-groups' : undefined}>
        {groups.map(row => <div key={row.keys[0]} className="area-family"
          style={grouped ? { flexBasis: 280 } : undefined}>
          {grouped && <div style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'baseline',paddingTop:8}}>
            <strong>{row.title}</strong>
            {row.total > 0 && <FamilyCount done={row.done} total={row.total}/>}
          </div>}
          <div role="list" aria-label={grouped ? row.title : stop.name} className="area-list">
            {row.keys.map(key => {
              const entry = byKey.get(key)!;
              const sex = families?.byKey.get(key)?.members.find(member => member.entry.key === key)?.sex ?? 'any';
              const evolve = needNames(needs.get(key) ?? []);
              return <div role="listitem" key={key} className={style({ minWidth: 0 })}>
                <EntryCell entry={entry} sprites={sprites} spriteIds={spriteIds} spriteSize={56}
                  selected={selectedKeys.has(key)} dim={false} compact={false} active onSelect={onSelect}
                  detail={{ sex: (sex === 'male' || sex === 'female') && <SexMark sex={sex} />,
                    text: [sexWord[sex], evolve.length && 'Para evoluir: ' + evolve.map(e => e.name + ' ' + e.sexes.map(s => sexWord[s]).join(' e ')).join(', '), [...stop.targets.get(entry.pokemonId)!].join('; ')].filter(Boolean).join('. '),
                    node: <>{evolve.length > 0 && <span className="row-evolve">Para evoluir: {evolve.map((e, i) => <span key={e.name}>{e.name}{e.sexes.map(s => (s === 'male' || s === 'female') && <SexMark key={s} sex={s} />)}{i < evolve.length - 1 && ','}</span>)}</span>}{(() => {
                    const rows = [...stop.targets.get(entry.pokemonId)!].map(context => stop.info.get(entry.pokemonId + '|' + context)!);
                    // Com os níveis à mostra cada linha é única; sem eles, condições equivalentes viram uma linha só.
                    return (details ? rows : mergeEncounters(rows)).map((info, i) => <span className="row-line" key={i}><Method method={info.method} />{info.method !== 'Fixo' && <Chance value={info.chance} />}{info.rest && <span>{info.rest}</span>}</span>);
                  })()}</> }} />
              </div>;
            })}
          </div>
        </div>)}
        </div>
      </section>)}
      {!focus && limit < stops.length && <ActionButton onPress={() => setLimit(limit + 8)}>Mostrar mais áreas</ActionButton>}
    </>)}
  </div>;
}
