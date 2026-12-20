import { useEffect, useMemo, useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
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
import { CheckboxGroup, Checkbox } from '@react-spectrum/s2/CheckboxGroup';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { STATE_LABEL, GOAL_STATE_ORDER, isObtainedState } from '../data/origins-view';
import { Loading } from '../app/App';
import { BANK_DEADLINE } from '../domain/special';
import { PLANNER_TASKS_KEY, normalizeTasks, type PlannerTask } from '../progress/planner-store';
import { getLastBackup, getReminderDays, reminderDue } from '../progress/backup-reminder';
import type { RegistryStore } from '../progress/registry-store';

/** Contagens declaradas de um módulo: só o que o usuário marcou (o total do catálogo é parcial, então não há percentual). */
const tally = (r: RegistryStore) => { let reg = 0, pend = 0; for (const k of r.keys()) { const st = r.statusOf(k); if (st === 'registered') reg++; else if (st === 'pending') pend++; } return { reg, pend }; };

const row = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 });
const heading = style({ font: 'heading', margin: 0 });
const panel = style({ backgroundColor: 'layer-1', padding: 16, borderRadius: 'lg', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 });

function BankTimer() {
  const deadline = Date.parse(BANK_DEADLINE);
  const [minutes, setMinutes] = useState(() => Math.ceil((deadline - Date.now()) / 60000));
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const remaining = deadline - Date.now();
      setMinutes(Math.ceil(remaining / 60000));
      if (remaining > 0) timer = window.setTimeout(refresh, remaining % 60000 + 1);
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [deadline]);
  const days = Math.floor(minutes / 1440);
  return (
    <section aria-labelledby="ov-bank" className={style({ display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: 'layer-1', padding: 16, gap: 8, borderRadius: 'lg', textAlign: 'center' })}>
      <h2 id="ov-bank" className={heading}>Encerramento do Pokémon Bank</h2>
      {minutes > 0 ? (
        <div role="timer" className={style({ display: 'flex', gap: { default: 20, sm: 40 }, justifyContent: 'center', paddingY: 16 })}>
          {[[days, days === 1 ? 'dia' : 'dias'], [Math.floor(minutes / 60) % 24, 'h'], [minutes % 60, 'min']].map(([value, unit]) => (
            <div key={unit} className={style({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 })}>
              <strong className={style({ font: 'heading-xl' })}>{String(value).padStart(2, '0')}</strong>
              <span className={style({ font: 'body-sm', color: 'neutral-subdued' })}>{unit}</span>
            </div>
          ))}
        </div>
      ) : <strong>Encerrado</strong>}
      <div className={row}>
        <time dateTime={BANK_DEADLINE}>{new Date(deadline).toLocaleDateString('pt-BR')}</time>
        <Link href="#/capture-planner">{minutes > 0 ? 'Ver oportunidades' : 'Ver alternativas'}</Link>
      </div>
    </section>
  );
}

function Planner() {
  const { db } = useApp();
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  useEffect(() => { let alive = true; void db?.getSetting<unknown>(PLANNER_TASKS_KEY).then((v) => alive && setTasks(normalizeTasks(v).tasks.filter((t) => !t.done).slice(0, 5)), () => undefined); return () => { alive = false; }; }, [db]);
  return (
      <section aria-labelledby="ov-next" className={panel}>
        <h2 id="ov-next" className={style({ font: 'heading', margin: 0 })}>Capture Planner</h2>
        {tasks.length > 0 && (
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
        <ul className={style({ display: 'grid', gridTemplateColumns: { default: ['minmax(0, 1fr)'], sm: 'repeat(auto-fill, minmax(220px, 1fr))' }, gap: 8, margin: 0, padding: 0, listStyleType: 'none' })}>
          {modules.map((m) => <li key={m.id} className={panel}><Link href={`#/${m.id}`}>{m.title}</Link>{m.reg} registrados · {m.pend} pendentes</li>)}
        </ul>
      </section>
  );
}

function Collection() {
  const { store } = useApp();
  const { data, error } = useBootstrap();
  const spriteIds = useMemo(() => new Set(data?.sprites.defaultFront), [data]);
  const version = useProgressVersion();
  const [choice, setChoice] = useState(() => {
    try { return Number(sessionStorage.getItem('pbl-overview-generation')); }
    catch { return 0; }
  });
  const [page, setPage] = useState(0);
  const stats = useMemo(() => {
    if (!data) return null;
    const byState = Object.fromEntries(GOAL_STATE_ORDER.map((s) => [s, 0])) as Record<string, number>;
    const gens = new Map<number, { total: number; done: number; missing: typeof data.species }>();
    for (const s of data.species) {
      const st = store.stateOf(s.identifier);
      byState[st]!++;
      const g = gens.get(s.generationId) ?? { total: 0, done: 0, missing: [] };
      g.total++;
      if (isObtainedState(st)) g.done++;
      else g.missing.push(s);
      gens.set(s.generationId, g);
    }
    for (const group of gens.values()) {
      group.missing.sort((a, b) => Number(store.stateOf(b.identifier) === 'planned')
        - Number(store.stateOf(a.identifier) === 'planned') || a.id - b.id);
    }
    return { byState, gens };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, store, version]);

  if (error) return <div className={style({ padding: 16 })}><InlineAlert variant="negative"><Heading>Falha ao carregar os dados</Heading><Content>{error}</Content></InlineAlert></div>;
  if (!data || !stats) return <Loading />;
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
  return (
      <section aria-labelledby="ov-prog" className={style({ display: 'grid', gridTemplateColumns: { default: ['minmax(0, 1fr)'], sm: ['minmax(0, 1fr)', 'minmax(0, 1fr)'] }, alignItems: 'center', backgroundColor: 'informative-subtle', borderRadius: 'lg', padding: { default: 16, sm: 24 }, gap: 12 })}>
        <div className={style({ display: 'flex', flexDirection: 'column', alignItems: 'start', gap: 12 })}>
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
        </div>
        <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 })}>
          <div className={row}>
            <h3 id="ov-next-captures" className={style({ font: 'title', margin: 0, flexGrow: 1 })}>Próximas capturas</h3>
            <Picker aria-label="Geração das próximas capturas" size="S" selectedKey={gen}
              styles={style({ width: 172, maxWidth: 'full' })} onSelectionChange={key => {
                setChoice(Number(key));
                setPage(0);
                try { sessionStorage.setItem('pbl-overview-generation', String(key)); }
                catch { /* A escolha continua válida nesta tela. */ }
              }}>
              {generations.map(id => <PickerItem key={id} id={id}>{'Geração ' + id + ' · ' + regionName(id)}</PickerItem>)}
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
              <Link href={'#/origin-living-dex?generation=' + gen + '&missing=all'} variant="secondary">Faltantes de {region}</Link>
              {lastPage > 0 && <div className={style({ display: 'flex', alignItems: 'center', gap: 8, marginStart: 'auto' })}>
                <ActionButton size="S" aria-label="Capturas anteriores" isDisabled={!currentPage} onPress={() => setPage(currentPage - 1)}><ChevronLeft /></ActionButton>
                <span role="status">{currentPage + 1} / {lastPage + 1}</span>
                <ActionButton size="S" aria-label="Próximas três capturas" isDisabled={currentPage === lastPage} onPress={() => setPage(currentPage + 1)}><ChevronRight /></ActionButton>
              </div>}
            </div>
          </> : <div className={row}>
            <Badge variant="positive">Geração completa</Badge>
            <Link variant="secondary" href={'#/origin-living-dex?generation=' + gen}>Rever {region}</Link>
          </div>}
        </div>
        <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, gridColumn: '1 / -1' })}>
          {GOAL_STATE_ORDER.filter(s => stats.byState[s]).map(s => <Badge key={s} variant="neutral" fillStyle="subtle">{STATE_LABEL[s]} · {stats.byState[s]}</Badge>)}
        </div>
      </section>
  );
}

const widgets = [
  ['bank', 'Encerramento do Pokémon Bank'],
  ['planner', 'Capture Planner'],
  ['collection', 'Origin Living Dex'],
  ['registries', 'Registros por módulo'],
] as const;

export default function Overview() {
  const { prefs, setPref, store, challenges, moveDex, abilityDex, special } = useApp();
  useProgressVersion();
  const enabled = Array.isArray(prefs.widgets) ? prefs.widgets : ['bank'];
  const hasData = !store.entries().next().done || [challenges.registry, moveDex, abilityDex, special].some(r => !r.keys().next().done);
  const backupDue = reminderDue(getLastBackup(), getReminderDays(), new Date(), hasData);
  return (
    <div className={style({ padding: { default: 12, sm: 24 }, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 1160, width: 'full', boxSizing: 'border-box', marginX: 'auto' })}>
      <h1 className={style({ font: 'heading-lg', margin: 0 })}>Visão geral</h1>
      <Disclosure>
        <DisclosureTitle>Personalizar</DisclosureTitle>
        <DisclosurePanel>
          <CheckboxGroup aria-label="Widgets" value={enabled} onChange={ids => setPref('widgets', ids)}>
            {widgets.map(([id, label]) => <Checkbox key={id} value={id}>{label}</Checkbox>)}
          </CheckboxGroup>
        </DisclosurePanel>
      </Disclosure>
      {backupDue && <Link href="#/settings">Backup pendente</Link>}
      {(enabled.includes('bank') || enabled.includes('planner')) && (
        <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 12 })}>
          {enabled.includes('bank') && <BankTimer />}
          {enabled.includes('planner') && <Planner />}
        </div>
      )}
      {enabled.includes('collection') && <Collection />}
      {enabled.includes('registries') && <Registries />}
      {!widgets.some(([id]) => enabled.includes(id)) && <p>Selecione um widget em Personalizar.</p>}
    </div>
  );
}
