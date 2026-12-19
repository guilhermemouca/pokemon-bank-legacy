import { useEffect, useMemo, useState } from 'react';
import { Meter } from '@react-spectrum/s2/Meter';
import { Badge } from '@react-spectrum/s2/Badge';
import { Link } from '@react-spectrum/s2/Link';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../app/context';
import { PLANNER_TASKS_HREF } from '../app/routes';
import { useBootstrap } from '../app/useCatalog';
import { useProgressVersion } from '../app/hooks';
import { loadCoverage } from '../data/catalog';
import { STATE_LABEL, GOAL_STATE_ORDER, isObtainedState } from '../data/origins-view';
import { Loading } from '../app/App';
import { BANK_DEADLINE, daysToBankEnd } from '../domain/special';
import { PLANNER_TASKS_KEY, normalizeTasks, type PlannerTask } from '../progress/planner-store';
import { getLastBackup, getReminderDays, reminderDue } from '../progress/backup-reminder';
import type { RegistryStore } from '../progress/registry-store';

/** Contagens declaradas de um módulo: só o que o usuário marcou (o total do catálogo é parcial, então não há percentual). */
const tally = (r: RegistryStore) => { let reg = 0, pend = 0; for (const k of r.keys()) { const st = r.statusOf(k); if (st === 'registered') reg++; else if (st === 'pending') pend++; } return { reg, pend }; };

export default function Overview() {
  const { store, challenges, moveDex, abilityDex, special, db } = useApp();
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  useEffect(() => { let alive = true; void db?.getSetting<unknown>(PLANNER_TASKS_KEY).then((v) => alive && setTasks(normalizeTasks(v).tasks.filter((t) => !t.done).slice(0, 5)), () => undefined); return () => { alive = false; }; }, [db]);
  const { data, error } = useBootstrap();
  const version = useProgressVersion();
  const [partial, setPartial] = useState<boolean | null>(null);
  useEffect(() => { loadCoverage().then((c) => setPartial(c.completeness !== 'complete'), () => setPartial(null)); }, []);

  const stats = useMemo(() => {
    if (!data) return null;
    const byState = Object.fromEntries(GOAL_STATE_ORDER.map((s) => [s, 0])) as Record<string, number>;
    const gens = new Map<number, { total: number; done: number }>();
    for (const s of data.species) {
      const st = store.stateOf(s.identifier);
      byState[st]!++;
      const g = gens.get(s.generationId) ?? { total: 0, done: 0 };
      g.total++;
      if (isObtainedState(st)) g.done++;
      gens.set(s.generationId, g);
    }
    return { byState, gens, modules: [
      { id: 'home-challenges', title: 'HOME Challenges', ...tally(challenges.registry) }, { id: 'move-dex', title: 'Move Dex', ...tally(moveDex) },
      { id: 'ability-dex', title: 'Ability Dex', ...tally(abilityDex) }, { id: 'special-pokemon', title: 'Special Pokémon', ...tally(special) },
    ] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, store, version]);

  if (error) return <div className={style({ padding: 16 })}><InlineAlert variant="negative"><Heading>Falha ao carregar os dados</Heading><Content>{error}</Content></InlineAlert></div>;
  if (!data || !stats) return <Loading />;
  const regionName = (genId: number) => {
    const rid = data.core.generations.find((g) => g.id === genId)?.regionId;
    return data.core.regions.find((r) => r.id === rid)?.name ?? '';
  };
  const days = daysToBankEnd(new Date().toISOString());
  const hasData = stats.byState.pending! < data.species.length || stats.modules.some((m) => m.reg + m.pend > 0);
  const backupDue = reminderDue(getLastBackup(), getReminderDays(), new Date(), hasData);
  const done = stats.byState.obtained! + stats.byState.transferred! + stats.byState.registration_confirmed!;
  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 960 })}>
      <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, justifyContent: 'space-between' })}>
        <h1 className={style({ font: 'heading-lg', margin: 0 })}>Visão geral</h1>
        <Link href="#/changelog">Novidades da v{__APP_VERSION__}</Link>
      </div>
      {backupDue && <p role="note" className={style({ font: 'body-sm', margin: 0 })}>Backup pendente. <Link href="#/settings">Abrir opções de backup</Link></p>}
      <section aria-labelledby="ov-bank" className={style({ display: 'flex', flexDirection: 'column', gap: 4 })}>
        <h2 id="ov-bank" className={style({ font: 'heading', margin: 0 })}>Encerramento do Pokémon Bank</h2>
        {days > 0 ? (
          <p className={style({ margin: 0 })}><strong>{days} {days === 1 ? 'dia' : 'dias'}</strong> até {new Date(BANK_DEADLINE).toLocaleDateString('pt-BR')}. <Link href="#/capture-planner">Ver oportunidades no Capture Planner</Link></p>
        ) : (
          <p className={style({ margin: 0 })}>Encerrado em {new Date(BANK_DEADLINE).toLocaleDateString('pt-BR')}. <Link href="#/capture-planner">Ver alternativas no Capture Planner</Link></p>
        )}
      </section>
      <section aria-labelledby="ov-next" className={style({ display: 'flex', flexDirection: 'column', gap: 4 })}>
        <h2 id="ov-next" className={style({ font: 'heading', margin: 0 })}>Minha lista do Capture Planner</h2>
        {tasks.length > 0 && (
          <ol className={style({ margin: 0, paddingStart: 20 })}>{tasks.map((t) => <li key={t.id}>{t.title}</li>)}</ol>
        )}
        <Link href={PLANNER_TASKS_HREF}>Abrir minha lista</Link>
      </section>
      <section aria-labelledby="ov-prog" className={style({ display: 'flex', flexDirection: 'column', gap: 12 })}>
        <h2 id="ov-prog" className={style({ font: 'heading', margin: 0 })}><Link href="#/origin-living-dex">Origin Living Dex</Link></h2>
        <Meter label="Espécies com obtenção declarada" value={done} minValue={0} maxValue={data.species.length} valueLabel={`${done} de ${data.species.length}`} />
        <ul className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, margin: 0, padding: 0, listStyleType: 'none' })}>
          {GOAL_STATE_ORDER.map((s) => <li key={s}><Badge variant={s === 'pending' ? 'neutral' : 'informative'} fillStyle="subtle">{STATE_LABEL[s]}: {stats.byState[s]}</Badge></li>)}
        </ul>
        <div className={style({ display: 'grid', gridTemplateColumns: { default: ['minmax(0, 1fr)'], sm: 'repeat(auto-fill, minmax(240px, 1fr))' }, gap: 12 })}>
          {[...stats.gens].sort((a, b) => a[0] - b[0]).map(([gen, g]) => (
            <Meter key={gen} size="S" label={`Geração ${gen} · ${regionName(gen)}`} value={g.done} minValue={0} maxValue={g.total} valueLabel={`${g.done} de ${g.total}`} />
          ))}
        </div>
      </section>
      <section aria-labelledby="ov-reg" className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
        <h2 id="ov-reg" className={style({ font: 'heading', margin: 0 })}>Registros declarados por módulo</h2>
        <ul className={style({ display: 'grid', gridTemplateColumns: { default: ['minmax(0, 1fr)'], sm: 'repeat(auto-fill, minmax(220px, 1fr))' }, gap: 8, margin: 0, padding: 0, listStyleType: 'none' })}>
          {stats.modules.map((m) => <li key={m.id}><Link href={`#/${m.id}`}>{m.title}</Link><br />{m.reg} registrados · {m.pend} pendentes</li>)}
        </ul>
      </section>
      <Link href="#/go-living-dex">Abrir Pokémon GO Living Dex</Link>
      {partial && <p role="note" className={style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' })}>Cobertura parcial de encontros na PokéAPI, incluindo lacunas em Scarlet/Violet e Legends: Z-A.</p>}
    </div>
  );
}
