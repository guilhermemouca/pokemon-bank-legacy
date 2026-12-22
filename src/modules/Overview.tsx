import { num } from '../domain/text';
import { EditionIcon, editionItem } from '../ui/Edition';
import { Card, Icon } from './overview/Card';
import { HallTeam, Partner, Today, Weather } from './overview/Extras';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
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
import { PLANNER_TASKS_HREF, originEntryHref } from '../app/routes';
import { useBootstrap } from '../app/useCatalog';
import { useProgressVersion } from '../app/hooks';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import ChevronUp from '@react-spectrum/s2/icons/ChevronUp';
import ChevronDown from '@react-spectrum/s2/icons/ChevronDown';
import { Fragment, type ReactNode } from 'react';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { STATE_LABEL, GOAL_STATE_ORDER, isObtainedState } from '../data/origins-view';
import { Loading } from '../app/App';
import BankTimer from './BankTimer';
import './overview.css';
import { PLANNER_TASKS_KEY, normalizeTasks, type PlannerTask } from '../progress/planner-store';
import { getLastBackup, getReminderDays, reminderDue } from '../progress/backup-reminder';
import type { RegistryStore } from '../progress/registry-store';

/** Contagens declaradas de um módulo: só o que o usuário marcou (o total do catálogo é parcial, então não há percentual). */
const tally = (r: RegistryStore) => { let reg = 0, pend = 0; for (const k of r.keys()) { const st = r.statusOf(k); if (st === 'registered') reg++; else if (st === 'pending') pend++; } return { reg, pend }; };

/** Iniciais de cada geração: o trio que ilustra o progresso. */
const STARTERS = [[1, 4, 7], [152, 155, 158], [252, 255, 258], [387, 390, 393], [495, 498, 501], [650, 653, 656], [722, 725, 728], [810, 813, 816], [906, 909, 912]];
/** "Hoje", "Ontem" ou a data curta, pelo calendário do aparelho. */
const dayLabel = (iso: string) => {
  const d = new Date(iso), now = new Date();
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  return days === 0 ? 'Hoje' : days === 1 ? 'Ontem' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
};

const row = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 });
const panel = style({ backgroundColor: 'layer-1', padding: 16, borderRadius: 'lg', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 });

function Planner() {
  const { db } = useApp();
  const [tasks, setTasks] = useState<PlannerTask[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let alive = true; void db?.getSetting<unknown>(PLANNER_TASKS_KEY).then((v) => alive && setTasks(normalizeTasks(v).tasks.filter((t) => !t.done).slice(0, 5)), () => { if (alive) setFailed(true); }); return () => { alive = false; }; }, [db]);
  return (
    <Card id="ov-next" title="Capture Planner" tone="green">
      {failed || !db ? <span>Não foi possível ler a lista neste dispositivo.</span>
        : !tasks ? <span role="status">Carregando lista…</span>
        : !tasks.length ? <span>Sem tarefas pendentes. Adicione uma captura ao seu plano para acompanhá-la aqui.</span>
        : <ol className="ov-quests">{tasks.map((t) => <li key={t.id}>{t.title}</li>)}</ol>}
      <Link href={PLANNER_TASKS_HREF}>Abrir minha lista</Link>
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
    <Card id="ov-reg" title="Registros por módulo" tone="blue">
      <ul className="overview-registers">
        {modules.map((m) => <li key={m.id}>
          {data && <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={m.mascot} size={56} />}
          <div>
            <Link href={`#/${m.id}`}>{m.title}</Link>
            <span><b>{num(m.reg)}</b> registrados</span>
            <span>{num(m.pend)} pendentes</span>
          </div>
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
    today: enabled.includes('today') && <Today art={art} />,
    weather: enabled.includes('weather') && <Weather art={art} />,
    partner: enabled.includes('partner') && <Partner art={art} data={data} store={store} />,
    hall: enabled.includes('hall') && <HallTeam art={art} data={data} />,
    collection: enabled.includes('collection') && <Card id="ov-prog" title="Origin Living Dex" tone="red" aside={`${percent}%`}>
      <div className="ov-trainer">
        {next && <Link isStandalone isQuiet href={originEntryHref(next.identifier)} aria-label={`Próximo faltante: ${next.name}`}>
          <span className="ov-stage"><Sprite sprites={data.sprites} ids={spriteIds} pokemonId={next.id} size={96} /></span>
        </Link>}
        <div>
          <strong>{num(done)}</strong>
          <span>de {num(data.species.length)} espécies obtidas</span>
          {next && <em>{`Próximo: #${next.id} ${next.name}`}</em>}
        </div>
      </div>
      <Meter aria-label="Progresso da coleção" value={done} minValue={0} maxValue={data.species.length} styles={style({ width: 'full' })} />
      <ul className="ov-states">
        {GOAL_STATE_ORDER.filter(st => stats.byState[st]).map(st => <li key={st}><b>{num(stats.byState[st]!)}</b><span>{STATE_LABEL[st]}</span></li>)}
      </ul>
      <div className={row}>
        <Button variant="accent" onPress={() => { window.location.hash = '#/origin-living-dex'; }}>Abrir coleção</Button>
        {done < data.species.length && <Link href="#/origin-living-dex?missing=all">Ver faltantes</Link>}
      </div>
    </Card>,
    captures: captures && <Card id="ov-next-captures" title="Próximas capturas" tone="green" aside={
      <Picker aria-label="Geração das próximas capturas" size="S" selectedKey={gen}
        styles={style({ width: 176, maxWidth: 'full' })} onSelectionChange={key => {
          setChoice(Number(key));
          setPage(0);
          try { sessionStorage.setItem('pbl-overview-generation', String(key)); }
          catch { /* A escolha continua válida nesta tela. */ }
        }}>
        {generations.map(id => editionItem({ id, region: regionName(id), name: 'Geração ' + id + ' · ' + regionName(id) }))}
      </Picker>}>
      <Meter size="S" label={'Obtidas em ' + region} value={group.done} maxValue={group.total}
        valueLabel={group.done + ' de ' + group.total} styles={style({ width: 'full' })} />
      {group.missing.length ? <>
        <ul className="ov-wild">
          {group.missing.slice(start, start + 3).map(species => <li key={species.identifier}>
            <Link isStandalone isQuiet variant="secondary" href={originEntryHref(species.identifier)} aria-label={'Abrir ' + species.name}>
              <span>
                <span className="ov-stage"><Sprite sprites={data.sprites} ids={spriteIds} pokemonId={species.id} size={72} /></span>
                <small>{`#${String(species.id).padStart(4, '0')}`}</small>
                <b>{species.name}</b>
                {store.stateOf(species.identifier) === 'planned' && <Badge variant="informative" fillStyle="subtle">Planejado</Badge>}
              </span>
            </Link>
          </li>)}
        </ul>
        <div className={row}>
          <Link href={'#/origin-living-dex?generation=' + gen + '&missing=all'} variant="secondary">{`Faltantes de ${region}`}</Link>
          {lastPage > 0 && <div className={style({ display: 'flex', alignItems: 'center', gap: 8, marginStart: 'auto' })}>
            <ActionButton size="S" aria-label="Capturas anteriores" isDisabled={!currentPage} onPress={() => setPage(currentPage - 1)}><ChevronLeft /></ActionButton>
            <span role="status">{currentPage + 1} / {lastPage + 1}</span>
            <ActionButton size="S" aria-label="Próximas três capturas" isDisabled={currentPage === lastPage} onPress={() => setPage(currentPage + 1)}><ChevronRight /></ActionButton>
          </div>}
        </div>
      </> : <div className={row}>
        <Badge variant="positive">Geração completa</Badge>
        <Link variant="secondary" href={'#/origin-living-dex?generation=' + gen}>{`Rever ${region}`}</Link>
      </div>}
    </Card>,
    generations: enabled.includes('generations') && <Card id="ov-generations" title="Progresso por geração" tone="yellow" icon="star">
      <ul className="ov-regions">
        {generations.map(id => {
          const { done, total } = stats.gens.get(id)!;
          const name = regionName(id) || 'Geração ' + id;
          return <li key={id} data-complete={done === total || undefined}>
            <span className="ov-trio">{(STARTERS[id - 1] ?? []).map(n => <Sprite key={n} sprites={data.sprites} ids={spriteIds} pokemonId={n} size={40} />)}</span>
            <Link variant="secondary" href={'#/origin-living-dex?generation=' + id}><EditionIcon id={regionName(id)} region />{name}</Link>
            <Meter size="S" aria-label={'Progresso em ' + name} value={done} maxValue={total} styles={style({ width: 'full' })} />
            <small>{done === total ? 'Completa' : `${done} / ${total}`}</small>
          </li>;
        })}
      </ul>
    </Card>,
    recent: recent && <Card id="ov-recent" title="Atividade recente" tone="blue" icon="clock">
      {!stats.updates.length && <span>Nenhuma espécie editada.</span>}
      <div className="ov-days">{[...new Set(stats.updates.map(u => dayLabel(u.goal.updatedAt)))].map(label => <div key={label} className="ov-day">
        <h3>{label}</h3>
        <ul>
          {stats.updates.filter(u => dayLabel(u.goal.updatedAt) === label).map(({ species, goal }) => <li key={species.identifier} data-obtained={isObtainedState(goal.state) || undefined}>
            <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={species.id} size={56} />
            <Link href={originEntryHref(species.identifier)}>{species.name}</Link>
            <span>{isObtainedState(goal.state) && <Icon name="ball" />}{STATE_LABEL[goal.state]}</span>
            <time dateTime={goal.updatedAt}>{new Date(goal.updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
          </li>)}
        </ul>
      </div>)}</div>
    </Card>,
  };
}

const widgets = [
  ['bank', 'Encerramento do Pokémon Bank'],
  ['today', 'Hoje nos jogos'],
  ['weather', 'Clima nas regiões'],
  ['partner', 'Pokémon do dia'],
  ['hall', 'Último time no Hall'],
  ['planner', 'Capture Planner'],
  ['collection', 'Origin Living Dex'],
  ['captures', 'Próximas capturas'],
  ['generations', 'Progresso por geração'],
  ['recent', 'Atividade recente'],
  ['registries', 'Registros por módulo'],
] as const;

type WidgetId = typeof widgets[number][0];
const CATALOG_WIDGETS: WidgetId[] = ['today', 'weather', 'partner', 'hall', 'collection', 'captures', 'generations', 'recent'];
const DEFAULT_WIDGETS: WidgetId[] = ['bank', 'today', 'collection', 'captures', 'weather', 'partner', 'planner', 'recent'];
/** Cartões criados depois de o usuário poder salvar a escolha: entram uma vez na lista salva, sem mudar o que já havia. */
const ADDED: WidgetId[] = ['today', 'weather', 'partner', 'hall', 'recent'];

export default function Overview() {
  const { prefs, setPref, store, challenges, moveDex, abilityDex, special } = useApp();
  useProgressVersion();
  const fresh = ADDED.filter(id => !prefs.widgetsSeen?.includes(id));
  const saved = Array.isArray(prefs.widgets) ? [...prefs.widgets, ...fresh] : DEFAULT_WIDGETS;
  const enabled = [...new Set(saved)].filter((id): id is WidgetId => widgets.some(([key]) => id === key));
  const cards = { ...useCollectionWidgets(enabled), bank: <BankTimer />, planner: <Planner />, registries: <Registries /> };
  const [notice, setNotice] = useState('');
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
  const hasData = !store.entries().next().done || [challenges.registry, moveDex, abilityDex, special].some(r => !r.keys().next().done);
  const backupDue = reminderDue(getLastBackup(), getReminderDays(), new Date(), hasData);
  return (
    <div className={style({ padding: { default: 12, sm: 24 }, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 1160, width: 'full', boxSizing: 'border-box', marginX: 'auto' })}>
      <h1 className={style({ font: 'heading-lg', margin: 0 })}>Visão geral</h1>
      <Disclosure>
        <DisclosureTitle>{`Personalizar cartões (${enabled.length})`}</DisclosureTitle>
        <DisclosurePanel>
          <div role="group" aria-label="Widgets" className={style({ maxWidth: 480 })}>
            {choices.map(([id, label], index) => {
              const active = enabled.includes(id);
              return (
                <div key={id} className={style({ display: 'flex', alignItems: 'center', gap: 4, minHeight: 36 })}>
                  <Checkbox isSelected={active} onChange={on => choose(on ? [...enabled, id] : enabled.filter(key => key !== id))}
                    styles={style({ flexGrow: 1, minWidth: 0 })}>{label}</Checkbox>
                  {active && enabled.length > 1 && <>
                    <ActionButton isQuiet aria-label={'Subir ' + label} isDisabled={index === 0} onPress={() => move(index, -1, label)}><ChevronUp /></ActionButton>
                    <ActionButton isQuiet aria-label={'Descer ' + label} isDisabled={index === enabled.length - 1} onPress={() => move(index, 1, label)}><ChevronDown /></ActionButton>
                  </>}
                </div>
              );
            })}
            <span role="status" className={style({ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' })}>{notice}</span>
          </div>
        </DisclosurePanel>
      </Disclosure>
      {backupDue && <div className="overview-backup"><strong>Backup pendente</strong><Link href="#/settings?section=backup">Abrir backup</Link></div>}
      <div className="overview-widgets">
        {enabled.map(id => <Fragment key={id}>{cards[id]}</Fragment>)}
      </div>
      {!enabled.length && <div className={panel}>
        <strong>Quais cartões você quer acompanhar?</strong>
        <span>Escolha em Personalizar ou comece com a seleção inicial.</span>
        <Button variant="secondary" onPress={() => choose(DEFAULT_WIDGETS)}>Usar seleção inicial</Button>
      </div>}
    </div>
  );
}
