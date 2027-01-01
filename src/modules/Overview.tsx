import { num, plural } from '../domain/text';
import { EditionIcon, editionItem } from '../ui/Edition';
import { Card, Icon } from './overview/Card';
import { useRotation } from './overview/rotate';
import { Welcome } from './overview/Welcome';
import { HallTeam, Partner, Today, Weather } from './overview/Extras';
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { LinkButton } from '@react-spectrum/s2/LinkButton';
import { Hero } from './overview/Hero';
import { RouteTile } from '../ui/Tile';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Picker } from '@react-spectrum/s2/Picker';
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import { Sprite } from './origin-dex/Sprite';
import { Meter } from '@react-spectrum/s2/Meter';
import { Badge } from '@react-spectrum/s2/Badge';
import { Link } from '@react-spectrum/s2/Link';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../app/context';
import { GUIDES, homeMessage } from '../domain/assistant';
import { BANK_DEADLINE } from '../domain/special';
import { AssistantButton, PageTitle } from '../ui/Assistant';
import { PLANNER_TASKS_HREF, ROUTES, hrefFor, originEntryHref, useMediaQuery } from '../app/routes';
import { menuName, readRecent } from '../app/quick-nav';
import { useBootstrap } from '../app/useCatalog';
import { useProgressVersion } from '../app/hooks';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import ChevronUp from '@react-spectrum/s2/icons/ChevronUp';
import ChevronDown from '@react-spectrum/s2/icons/ChevronDown';
import type { CSSProperties, ReactNode } from 'react';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { STATE_LABEL, GOAL_STATE_ORDER, isObtainedState } from '../data/origins-view';
import { Loading } from '../app/App';
import BankTimer from './BankTimer';
import { placeNear, type DropSpot } from '../domain/reorder';
import { SortHandle, useSortable } from '../ui/sortable';
import './overview.css';
import { PLANNER_TASKS_KEY, normalizeTasks, type PlannerTask } from '../progress/planner-store';
import { getLastBackup, getReminderDays, reminderDue } from '../progress/backup-reminder';
import { tally } from '../progress/tally';
import { useFace } from '../ui/useFace';

const NextGame = lazy(() => import('./overview/Hunt').then((m) => ({ default: m.NextGame })));
const HuntList = lazy(() => import('./overview/Hunt').then((m) => ({ default: m.HuntList })));

/** Iniciais de cada geração: o trio que ilustra o progresso. */
const STARTERS = [[1, 4, 7], [152, 155, 158], [252, 255, 258], [387, 390, 393], [495, 498, 501], [650, 653, 656], [722, 725, 728], [810, 813, 816], [906, 909, 912]];
/** "Hoje", "Ontem" ou a data curta, pelo calendário do aparelho. */
const dayLabel = (iso: string) => {
  const d = new Date(iso), now = new Date();
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  return days === 0 ? 'Hoje' : days === 1 ? 'Ontem' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
};

const row = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 });
const panel = style({ backgroundColor: 'layer-2', padding: 16, borderRadius: 'lg', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 });

function Planner() {
  const { db } = useApp();
  const [tasks, setTasks] = useState<PlannerTask[] | null>(null);
  const [failed, setFailed] = useState(false);
  const face = useFace(useBootstrap(!!tasks?.length).data);
  useEffect(() => { let alive = true; void db?.getSetting<unknown>(PLANNER_TASKS_KEY).then((v) => alive && setTasks(normalizeTasks(v).tasks.filter((t) => !t.done).slice(0, 3)), () => { if (alive) setFailed(true); }); return () => { alive = false; }; }, [db]);
  return (
    <Card id="ov-next" title="Missões" tone="green" foot={<LinkButton size="S" variant="secondary" href={PLANNER_TASKS_HREF}>Minha lista</LinkButton>}>
      {failed || !db ? <span>Não foi possível ler a lista neste dispositivo.</span>
        : !tasks ? <span role="status">Carregando lista…</span>
        : !tasks.length ? <div className="ov-empty"><RouteTile id="capture-planner" size="L" />Sem tarefas pendentes</div>
        : <ol className="ov-quests">{tasks.map((t) => <li key={t.id}>{face(t.species, null, 40)}<span><b>{t.title}</b>{t.steps.length > 0 && <em>{t.steps.filter((x) => x.done).length} de {plural(t.steps.length, 'etapa', 'etapas')}</em>}</span></li>)}</ol>}
    </Card>
  );
}

function Registries() {
  const { challenges, moveDex, abilityDex, special } = useApp();
  const { data } = useBootstrap(true);
  const spriteIds = useMemo(() => new Set(data?.sprites.defaultFront), [data]);
  const modules = [
    { id: 'home-challenges', title: 'HOME Challenges', mascot: 25, ...tally(challenges.registry) }, { id: 'move-dex', title: 'Move Dex', mascot: 235, ...tally(moveDex) },
    { id: 'ability-dex', title: 'Ability Dex', mascot: 282, ...tally(abilityDex) }, { id: 'special-pokemon', title: 'Special Pokémon', mascot: 151, ...tally(special) },
  ];
  return (
    <Card id="ov-reg" title="Cartão de Treinador" tone="blue">
      <ul className="overview-registers">
        {modules.map((m) => <li key={m.id}>
          {data && <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={m.mascot} size={56} />}
          <b>{num(m.reg)}</b>
          <Link href={`#/${m.id}`}>{m.title}</Link>
          <em>{num(m.pend)} pend.</em>
        </li>)}
      </ul>
    </Card>
  );
}

function useCollectionWidgets(enabled: WidgetId[]): Partial<Record<WidgetId, ReactNode>> {
  const needsCatalog = enabled.some(id => CATALOG_WIDGETS.includes(id));
  const captures = enabled.includes('captures');
  const recent = enabled.includes('recent');
  const { store } = useApp();
  const { data, error } = useBootstrap(needsCatalog);
  const spriteIds = useMemo(() => new Set(data?.sprites.defaultFront), [data]);
  const version = useProgressVersion();
  const [choice, setChoice] = useState(() => {
    try { return Number(sessionStorage.getItem('pbl-overview-generation')); }
    catch { return 0; }
  });
  const [page, setPage] = useState(0);
  const stats = useMemo(() => {
    if (!needsCatalog || !data) return null;
    const byState = Object.fromEntries(GOAL_STATE_ORDER.map((s) => [s, 0])) as Record<string, number>;
    const gens = new Map<number, { total: number; done: number; missing: typeof data.species }>();
    for (const s of data.species) {
      const st = store.stateOf(s.identifier);
      byState[st]!++;
      const g = gens.get(s.generationId) ?? { total: 0, done: 0, missing: [] };
      g.total++;
      if (isObtainedState(st)) g.done++;
      else if (captures) g.missing.push(s);
      gens.set(s.generationId, g);
    }
    for (const group of captures ? gens.values() : []) {
      group.missing.sort((a, b) => Number(store.stateOf(b.identifier) === 'planned')
        - Number(store.stateOf(a.identifier) === 'planned') || a.id - b.id);
    }
    const updates = recent ? data.species.flatMap(species => {
      const goal = store.get(species.identifier);
      return goal ? [{ species, goal }] : [];
    }).sort((a, b) => Date.parse(b.goal.updatedAt) - Date.parse(a.goal.updatedAt)).slice(0, 8) : [];
    return { byState, gens, updates };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, store, version, captures, recent, needsCatalog]);

  if (!needsCatalog) return {};
  if (!data || !stats) {
    const first = enabled.find(id => CATALOG_WIDGETS.includes(id))!;
    return { [first]: error ? <InlineAlert variant="negative"><Heading>Falha ao carregar os dados</Heading><Content>{error}</Content></InlineAlert> : <Loading /> };
  }
  const regionName = (genId: number) => {
    const rid = data.core.generations.find((g) => g.id === genId)?.regionId;
    return data.core.regions.find((r) => r.id === rid)?.name ?? '';
  };
  const generations = [...stats.gens.keys()].sort((a, b) => a - b);
  const gen = stats.gens.has(choice) ? choice : generations.find(id => stats.gens.get(id)!.missing.length) ?? generations[0]!;
  const group = stats.gens.get(gen)!;
  const lastPage = Math.max(0, Math.ceil(group.missing.length / 3) - 1);
  const currentPage = Math.min(page, lastPage);
  const start = currentPage * 3;
  const region = regionName(gen) || 'geração ' + gen;
  const done = stats.byState.obtained! + stats.byState.transferred! + stats.byState.registration_confirmed!;
  const next = enabled.includes('collection') ? data.species.filter(s => !isObtainedState(store.stateOf(s.identifier)))
    .sort((a, b) => Number(store.stateOf(b.identifier) === 'planned') - Number(store.stateOf(a.identifier) === 'planned') || a.id - b.id)[0] : undefined;
  const art = { sprites: data.sprites, ids: spriteIds };
  const percent = Math.floor(done * 100 / data.species.length);
  return {
        partner: enabled.includes('partner') && <Partner art={art} data={data} store={store} />,
    hall: enabled.includes('hall') && <HallTeam art={art} data={data} />,
    collection: enabled.includes('collection') && <Card id="ov-prog" title="Pokédex" tone="red" aside={<>{`${percent}%`}<span aria-hidden="true" className="ov-leds"><i /><i /><i /></span></>} foot={<>
      {next && <LinkButton size="S" variant="secondary" staticColor="white" href={originEntryHref(next.identifier)}>{`Falta: ${next.name}`}</LinkButton>}
      <LinkButton size="S" variant="secondary" fillStyle="outline" staticColor="white" href={done < data.species.length ? '#/origin-living-dex?missing=all' : '#/origin-living-dex'}>{done < data.species.length ? 'Ver faltantes' : 'Abrir coleção'}</LinkButton>
    </>}>
      <span className="ov-screen">
          {next && <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={next.id} size={72} />}
          <span><strong>{num(done)}</strong><small>{`de ${num(data.species.length)}`}</small></span>
        </span>
      <Meter aria-label="Progresso da coleção" staticColor="white" size="S" value={done} minValue={0} maxValue={data.species.length} styles={style({ width: 'full' })} />
    </Card>,
    captures: captures && <Captures turn={lastPage} onTurn={() => setPage(currentPage >= lastPage ? 0 : currentPage + 1)} aside={
      <Picker aria-label="Geração das próximas capturas" size="S" selectedKey={gen}
        styles={style({ width: 176, maxWidth: 'full' })} onSelectionChange={key => {
          setChoice(Number(key));
          setPage(0);
          try { sessionStorage.setItem('pbl-overview-generation', String(key)); }
          catch { /* A escolha continua válida nesta tela. */ }
        }}>
        {generations.map(id => editionItem({ id, region: regionName(id), name: 'Geração ' + id + ' · ' + regionName(id) }))}
      </Picker>}>
      {(rotationButton, live) => group.missing.length ? <>
        <ul className="ov-wild">
          {group.missing.slice(start, start + 3).map(species => <li key={species.identifier}>
            <Link isStandalone isQuiet variant="secondary" href={originEntryHref(species.identifier)} aria-label={'Abrir ' + species.name + (store.stateOf(species.identifier) === 'planned' ? ', planejado' : '')}>
              <span>
                <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={species.id} size={96} />
                <b>{store.stateOf(species.identifier) === 'planned' ? '★ ' : ''}{species.name}</b>
              </span>
            </Link>
          </li>)}
        </ul>
        <div className="ov-pager">
          <LinkButton size="S" variant="secondary" href={'#/origin-living-dex?generation=' + gen + '&missing=all'}>{`${group.done}/${group.total} em ${region}`}</LinkButton>
          {lastPage > 0 && <>
            <ActionButton size="S" isQuiet aria-label="Capturas anteriores" isDisabled={!currentPage} onPress={() => setPage(currentPage - 1)}><ChevronLeft /></ActionButton>
            <span role="status" aria-live={live}>{currentPage + 1}/{lastPage + 1}</span>
            {rotationButton}
            <ActionButton size="S" isQuiet aria-label="Próximas três capturas" isDisabled={currentPage === lastPage} onPress={() => setPage(currentPage + 1)}><ChevronRight /></ActionButton>
          </>}
        </div>
      </> : <div className={row}>
        <Badge variant="positive">Geração completa</Badge>
        <Link variant="secondary" href={'#/origin-living-dex?generation=' + gen}>{`Rever ${region}`}</Link>
      </div>}
    </Captures>,
    generations: enabled.includes('generations') && <Card id="ov-generations" title="Insígnias" tone="yellow" icon="star">
      <ul className="ov-regions">
        {generations.map(id => {
          const { done, total } = stats.gens.get(id)!;
          const name = regionName(id) || 'Geração ' + id;
          return <li key={id} data-complete={done === total || undefined}>
            <span className="ov-badge" style={{ '--p': `${done * 100 / total}%` } as CSSProperties}>
              <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={STARTERS[id - 1]?.[0] ?? 0} size={56} />
            </span>
            <Link variant="secondary" href={'#/origin-living-dex?generation=' + id} aria-label={`${name}: ${done} de ${total}`}>{name}</Link>
            <em>{done === total ? 'Completa' : `${done}/${total}`}</em>
          </li>;
        })}
      </ul>
    </Card>,
    recent: recent && <Card id="ov-recent" title="Caixa recente" tone="blue" icon="clock">
      {!stats.updates.length ? <><span className="ov-slots" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</span><span>As espécies que você editar aparecem aqui.</span></> : <ul className="ov-recent" tabIndex={0} aria-label="Últimas espécies editadas">
        {stats.updates.map(({ species, goal }) => <li key={species.identifier} data-obtained={isObtainedState(goal.state) || undefined}>
          <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={species.id} size={56} />
          <Link href={originEntryHref(species.identifier)}>{species.name}</Link>
          <time dateTime={goal.updatedAt}>{isObtainedState(goal.state) && <Icon name="ball" />}{dayLabel(goal.updatedAt)}</time>
          <span className="ov-sr">{STATE_LABEL[goal.state]}</span>
        </li>)}
      </ul>}
    </Card>,
  };
}

/** Grama alta: os próximos encontros, que passam sozinhos. */
function Captures({ aside, turn, onTurn, children }: { aside: ReactNode; turn: number; onTurn: () => void; children: (button: ReactNode, live: 'off' | 'polite') => ReactNode }) {
  const rotation = useRotation(() => { if (turn > 0) onTurn(); });
  return <div className="ov-fill" {...rotation.hold}><Card id="ov-next-captures" title="Encontros" tone="green" aside={aside}>{children(rotation.button, rotation.live)}</Card></div>;
}

const widgets = [
  ['bank', 'Encerramento do Pokémon Bank'],
  ['today', 'Hoje nos jogos'],
  ['weather', 'Clima nas regiões'],
  ['partner', 'Pokémon do dia'],
  ['hall', 'Último time no Hall'],
  ['planner', 'Capture Planner'],
  ['collection', 'Origin Living Dex'],
  ['games', 'Qual jogo abrir'],
  ['hunt', 'Minha caça'],
  ['captures', 'Próximas capturas'],
  ['generations', 'Progresso por geração'],
  ['recent', 'Atividade recente'],
  ['registries', 'Registros por módulo'],
] as const;

type WidgetId = typeof widgets[number][0];
const CATALOG_WIDGETS: WidgetId[] = ['partner', 'hall', 'collection', 'captures', 'generations', 'recent'];
const DEFAULT_WIDGETS: WidgetId[] = ['weather', 'bank', 'collection', 'games', 'hunt', 'today', 'captures', 'partner', 'planner', 'recent'];
const SMALL: WidgetId[] = ['bank', 'collection', 'partner', 'hall', 'planner'];
/** Cartões criados depois de o usuário poder salvar a escolha: entram uma vez na lista salva, sem mudar o que já havia. */
const ADDED: WidgetId[] = ['today', 'weather', 'partner', 'hall', 'recent', 'games', 'hunt'];

/** Recado da Brigette: o que é mais urgente agora e o atalho para resolver. */
function Greeting({ backupDue }: { backupDue: boolean }) {
  const { store, profiles } = useApp();
  const narrow = useMediaQuery('(max-width: 767px)');
  let obtained = 0;
  for (const [, goal] of store.entries()) if (isObtainedState(goal.state)) obtained++;
  const { title, text, actions } = homeMessage({ nickname: profiles.nickname, obtained, backupDue, left: Date.parse(BANK_DEADLINE) - Date.now() });
  return <Hero guide={GUIDES.brigette} title={title} actions={<>
    {actions.map((a, i) => <LinkButton key={a.href} variant={i ? 'secondary' : 'accent'} href={a.href}>{a.label}</LinkButton>)}
    {narrow && <AssistantButton route="overview" labelled />}
  </>}>{text}</Hero>;
}

/** Últimas telas abertas neste aparelho. */
function Resume() {
  const [ids] = useState(() => readRecent().filter((id) => id !== 'overview').slice(0, 3));
  return ids.length ? <nav className="ov-resume" aria-label="Continuar de onde parou">
    <strong aria-hidden="true">Continuar</strong>
    {ids.map((id) => { const r = ROUTES.find((x) => x.id === id)!; return <a key={id} href={hrefFor(r)}><RouteTile id={id} size="S" />{menuName(r)}</a>; })}
  </nav> : null;
}

export default function Overview() {
  const { prefs, setPref, store, challenges, moveDex, abilityDex, special } = useApp();
  useProgressVersion();
  const fresh = ADDED.filter(id => !prefs.widgetsSeen?.includes(id));
  const saved = Array.isArray(prefs.widgets) ? [...prefs.widgets, ...fresh] : DEFAULT_WIDGETS;
  const enabled = [...new Set(saved)].filter((id): id is WidgetId => widgets.some(([key]) => id === key));
  const cards = { ...useCollectionWidgets(enabled), today: <Today />, weather: <Weather />, bank: <BankTimer />, planner: <Planner />, games: <Suspense fallback={<Loading />}><NextGame /></Suspense>, hunt: <Suspense fallback={<Loading />}><HuntList /></Suspense>, registries: <Registries /> };
  const [notice, setNotice] = useState('');
  /* Como numa tela inicial: os pequenos andam em par; um pequeno sem vizinho ocupa a linha do par. */
  const wide = new Set<WidgetId>();
  for (let i = 0; i < enabled.length; i++) {
    if (!SMALL.includes(enabled[i]!)) continue;
    if (SMALL.includes(enabled[i + 1]!)) i++; else wide.add(enabled[i]!);
  }
  function choose(next: string[]) {
    setPref('widgets', next);
    setPref('widgetsSeen', ADDED);
  }
  const choices = [...widgets].sort(([a], [b]) => {
    const position = (id: WidgetId) => enabled.includes(id) ? enabled.indexOf(id) : widgets.length;
    return position(a) - position(b);
  });
  function move(index: number, delta: number, label: string) {
    const next = [...enabled];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    next.splice(target, 0, ...next.splice(index, 1));
    choose(next);
    setNotice(label + ', posição ' + (target + 1) + ' de ' + next.length);
  }
  function place(id: string, to: DropSpot) {
    choose(placeNear(enabled.map((key) => ({ id: key as string })), { id }, to).map((x) => x.id));
  }
  const labels = new Map<string, string>(widgets);
  const cardSort = useSortable('widget', place);
  const rowSort = useSortable('widget-row', place);
  const hasData = !store.entries().next().done || [challenges.registry, moveDex, abilityDex, special].some(r => !r.keys().next().done);
  const backupDue = reminderDue(getLastBackup(), getReminderDays(), new Date(), hasData);
  const welcome = !hasData && !prefs.welcomed;
  const guided = !welcome && prefs.assistant !== false;
  return (
    <div className={style({ padding: { default: 12, sm: 24 }, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 1160, width: 'full', boxSizing: 'border-box', marginX: 'auto' })}>
      <PageTitle tips={!welcome && !guided}>Visão geral</PageTitle>
      {welcome && <Welcome onDismiss={() => setPref('welcomed', true)} />}
      {guided && <Greeting backupDue={backupDue} />}
      {backupDue && !guided && <div className="overview-backup"><strong>Backup pendente</strong><Link href="#/settings?section=backup">Abrir backup</Link></div>}
      <Resume />
      {cardSort.live}{rowSort.live}
      <div className="overview-widgets" {...cardSort.list('cards')}>
        {enabled.map(id => cards[id] ? <div key={id} {...cardSort.item(id)} {...cardSort.grip(labels.get(id)!)} className="ov-slot" data-size={SMALL.includes(id) && !wide.has(id) ? 'small' : 'medium'}>{cards[id]}</div> : null)}
      </div>
      {!enabled.length && <div className={panel}>
        <strong>Quais cartões você quer acompanhar?</strong>
        <span>Escolha em Personalizar ou comece com a seleção inicial.</span>
        <Button variant="secondary" onPress={() => choose(DEFAULT_WIDGETS)}>Usar seleção inicial</Button>
      </div>}
      <Disclosure>
        <DisclosureTitle>{`Personalizar cartões (${enabled.length})`}</DisclosureTitle>
        <DisclosurePanel>
          <div role="group" aria-label="Widgets" {...rowSort.list('rows')} className={style({ maxWidth: 480 })}>
            {choices.map(([id, label], index) => {
              const active = enabled.includes(id);
              return (
                <div key={id} {...(active ? rowSort.item(id) : {})} className={style({ display: 'flex', alignItems: 'center', gap: 4, minHeight: 36 })}>
                  {active && enabled.length > 1 ? <SortHandle sort={rowSort} label={label} /> : <span className="sort-handle" style={{ visibility: 'hidden' }} />}
                  <Checkbox isSelected={active} onChange={on => choose(on ? [...enabled, id] : enabled.filter(key => key !== id))}
                    styles={style({ flexGrow: 1, minWidth: 0 })}>{label}</Checkbox>
                  {active && enabled.length > 1 && <>
                    <ActionButton isQuiet aria-label={'Subir ' + label} isDisabled={index === 0} onPress={() => move(index, -1, label)}><ChevronUp /></ActionButton>
                    <ActionButton isQuiet aria-label={'Descer ' + label} isDisabled={index === enabled.length - 1} onPress={() => move(index, 1, label)}><ChevronDown /></ActionButton>
                  </>}
                </div>
              );
            })}
            <span role="status" className="sort-live">{notice}</span>
          </div>
        </DisclosurePanel>
      </Disclosure>
    </div>
  );
}
