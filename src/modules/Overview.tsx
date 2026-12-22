import { num } from '../domain/text';
import { EditionIcon, editionItem } from '../ui/Edition';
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

const row = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 });
const heading = style({ font: 'heading', margin: 0 });
const panel = style({ backgroundColor: 'layer-1', padding: 16, borderRadius: 'lg', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 });

function Planner() {
  const { db } = useApp();
  const [tasks, setTasks] = useState<PlannerTask[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let alive = true; void db?.getSetting<unknown>(PLANNER_TASKS_KEY).then((v) => alive && setTasks(normalizeTasks(v).tasks.filter((t) => !t.done).slice(0, 5)), () => { if (alive) setFailed(true); }); return () => { alive = false; }; }, [db]);
  return (
      <section aria-labelledby="ov-next" className={panel}>
        <h2 id="ov-next" className={style({ font: 'heading', margin: 0 })}>Capture Planner</h2>
        {failed || !db ? <span>Não foi possível ler a lista neste dispositivo.</span>
          : !tasks ? <span role="status">Carregando lista…</span>
          : !tasks.length ? <span>Sem tarefas pendentes. Adicione uma captura ao seu plano para acompanhá-la aqui.</span> : (
          <ol className={style({ margin: 0, paddingStart: 20 })}>{tasks.map((t) => <li key={t.id}>{t.title}</li>)}</ol>
        )}
        <Link href={PLANNER_TASKS_HREF}>Abrir minha lista</Link>
      </section>
  );
}

function Registries() {
  const { challenges, moveDex, abilityDex, special } = useApp();
  const modules = [
      { id: 'home-challenges', title: 'HOME Challenges', ...tally(challenges.registry) }, { id: 'move-dex', title: 'Move Dex', ...tally(moveDex) },
      { id: 'ability-dex', title: 'Ability Dex', ...tally(abilityDex) }, { id: 'special-pokemon', title: 'Special Pokémon', ...tally(special) },
  ];
  return (
      <section aria-labelledby="ov-reg" className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
        <h2 id="ov-reg" className={style({ font: 'heading', margin: 0 })}>Registros por módulo</h2>
        <ul className="overview-registers">
          {modules.map((m) => <li key={m.id} className={panel}><Link href={`#/${m.id}`}>{m.title}</Link>{m.reg} registrados · {m.pend} pendentes</li>)}
        </ul>
      </section>
  );
}

function useCollectionWidgets(enabled: WidgetId[]): Partial<Record<WidgetId, ReactNode>> {
  const needsCatalog = enabled.some(id => ['collection', 'captures', 'generations', 'recent'].includes(id));
  const captures = enabled.includes('captures');
  const recent = enabled.includes('recent');
  const { store } = useApp();
  const { data, error } = useBootstrap(needsCatalog);
  const spriteIds = useMemo(() => new Set(captures || recent ? data?.sprites.defaultFront : []), [data, captures, recent]);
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
    }).sort((a, b) => Date.parse(b.goal.updatedAt) - Date.parse(a.goal.updatedAt)).slice(0, 5) : [];
    return { byState, gens, updates };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, store, version, captures, recent, needsCatalog]);

  if (!needsCatalog) return {};
  if (!data || !stats) {
    const first = enabled.find(id => ['collection', 'captures', 'generations', 'recent'].includes(id))!;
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
  return {
    collection: enabled.includes('collection') && <section aria-labelledby="ov-prog" className={panel}>
          <h2 id="ov-prog" className={heading}>Origin Living Dex</h2>
          <div className={row}>
            <strong className={style({ font: 'heading-xl' })}>{done.toLocaleString('pt-BR')}</strong>
            <span>de {data.species.length.toLocaleString('pt-BR')} espécies obtidas</span>
          </div>
          <Meter aria-label="Progresso da coleção" value={done} minValue={0} maxValue={data.species.length} styles={style({ width: 'full' })} />
          <div className={row}>
            <Button variant="accent" onPress={() => { window.location.hash = '#/origin-living-dex'; }}>Abrir coleção</Button>
            {done < data.species.length && <Link href="#/origin-living-dex?missing=all">Ver faltantes</Link>}
          </div>
          {next && <Link href={originEntryHref(next.identifier)}>{`Próximo faltante: #${next.id} ${next.name}`}</Link>}
        <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8 })}>
          {GOAL_STATE_ORDER.filter(s => stats.byState[s]).map(s => <Badge key={s} variant="neutral" fillStyle="subtle">{`${STATE_LABEL[s]} · ${num(stats.byState[s]!)}`}</Badge>)}
        </div>
      </section>,
    captures: captures && <section aria-labelledby="ov-next-captures" className={panel}>
          <div className={row}>
            <h2 id="ov-next-captures" className={style({ font: 'heading', margin: 0, flexGrow: 1 })}>Próximas capturas</h2>
            <Picker aria-label="Geração das próximas capturas" size="S" selectedKey={gen}
              styles={style({ width: 196, maxWidth: 'full' })} onSelectionChange={key => {
                setChoice(Number(key));
                setPage(0);
                try { sessionStorage.setItem('pbl-overview-generation', String(key)); }
                catch { /* A escolha continua válida nesta tela. */ }
              }}>
              {generations.map(id => editionItem({ id, region: regionName(id), name: 'Geração ' + id + ' · ' + regionName(id) }))}
            </Picker>
          </div>
          <Meter size="S" label={'Obtidas em ' + region} value={group.done} maxValue={group.total}
            valueLabel={group.done + ' de ' + group.total} styles={style({ width: 'full' })} />
          {group.missing.length ? <>
            <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 })}>
              {group.missing.slice(start, start + 3).map(species => (
                <Link key={species.identifier} isStandalone isQuiet variant="secondary" href={originEntryHref(species.identifier)} aria-label={'Abrir ' + species.name}>
                  <span className={style({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: 'full', minWidth: 0, font: 'body-sm', textAlign: 'center' })}>
                    <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={species.id} size={72} />
                    <span className={style({ maxWidth: 'full', truncate: true })}>{species.name}</span>
                    {store.stateOf(species.identifier) === 'planned' && <Badge variant="informative" fillStyle="subtle">Planejado</Badge>}
                  </span>
                </Link>
              ))}
            </div>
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
      </section>,
    generations: enabled.includes('generations') && <section aria-labelledby="ov-generations" className={panel}>
        <h2 id="ov-generations" className={heading}>Progresso por geração</h2>
        {generations.map(id => {
          const { done, total } = stats.gens.get(id)!;
          return <Meter key={id} size="S" label={regionName(id) ? <><EditionIcon id={regionName(id)} region />{regionName(id)}</> : 'Geração ' + id}
            value={done} maxValue={total} valueLabel={done + ' / ' + total} styles={style({ width: 'full' })} />;
        })}
      </section>,
    recent: recent && <section aria-labelledby="ov-recent" className={panel}>
        <h2 id="ov-recent" className={heading}>Atividade recente</h2>
        {!stats.updates.length && <span>Nenhuma espécie editada.</span>}
        {stats.updates.map(({ species, goal }) => (
          <div key={species.identifier} className={style({ display: 'flex', alignItems: 'center', gap: 8 })}>
            <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={species.id} size={40} />
            <div className={style({ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 })}>
              <Link href={originEntryHref(species.identifier)}>{species.name}</Link>
              <span className={style({ font: 'body-sm', color: 'neutral-subdued' })}>
                {STATE_LABEL[goal.state]} · <time dateTime={goal.updatedAt}>{new Date(goal.updatedAt).toLocaleDateString('pt-BR')}</time>
              </span>
            </div>
          </div>
        ))}
      </section>,
  };
}

const widgets = [
  ['bank', 'Encerramento do Pokémon Bank'],
  ['planner', 'Capture Planner'],
  ['collection', 'Origin Living Dex'],
  ['captures', 'Próximas capturas'],
  ['generations', 'Progresso por geração'],
  ['recent', 'Atividade recente'],
  ['registries', 'Registros por módulo'],
] as const;

type WidgetId = typeof widgets[number][0];

export default function Overview() {
  const { prefs, setPref, store, challenges, moveDex, abilityDex, special } = useApp();
  useProgressVersion();
  const saved = Array.isArray(prefs.widgets) ? prefs.widgets : ['bank', 'captures', 'collection', 'planner'];
  const enabled = [...new Set(saved)].filter((id): id is WidgetId => widgets.some(([key]) => id === key));
  const cards = { ...useCollectionWidgets(enabled), bank: <BankTimer />, planner: <Planner />, registries: <Registries /> };
  const [notice, setNotice] = useState('');
  const choices = [...widgets].sort(([a], [b]) => {
    const position = (id: WidgetId) => enabled.includes(id) ? enabled.indexOf(id) : widgets.length;
    return position(a) - position(b);
  });
  function move(index: number, delta: number, label: string) {
    const next = [...enabled];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    next.splice(target, 0, ...next.splice(index, 1));
    setPref('widgets', next);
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
                  <Checkbox isSelected={active} onChange={on => setPref('widgets', on ? [...enabled, id] : enabled.filter(key => key !== id))}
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
        <span>Escolha em Personalizar ou comece com a contagem, as capturas, a coleção e o plano.</span>
        <Button variant="secondary" onPress={() => setPref('widgets', ['bank', 'captures', 'collection', 'planner'])}>Usar seleção inicial</Button>
      </div>}
    </div>
  );
}
