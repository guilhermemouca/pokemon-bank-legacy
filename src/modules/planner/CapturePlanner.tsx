import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@react-spectrum/s2/Badge';
import { Button } from '@react-spectrum/s2/Button';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { CheckboxGroup } from '@react-spectrum/s2/CheckboxGroup';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { Link } from '@react-spectrum/s2/Link';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Switch } from '@react-spectrum/s2/Switch';
import { Tabs, TabList, Tab, TabPanel } from '@react-spectrum/s2/Tabs';
import { ToastQueue } from '@react-spectrum/s2/Toast';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { useBootstrap } from '../../app/useCatalog';
import { Loading } from '../../app/App';
import { CATEGORY_LABEL } from '../../domain/guide';
import { prettify } from '../../data/origins-view';
import {
  ASSESSMENT_LABEL, BANK_DEP_LABEL, GROUP_LABEL, METHOD_STATUS_LABEL, MODULE_LABEL, MODULE_PATH, NO_PLANNER_FILTERS, PLANNER_MODULES, SORT_LABEL, effectiveBank,
  filterOpportunities, groupOpportunities, needLines, sortOpportunities,
  type Assessment, type BankDep, type MethodStatus, type Objective, type Opportunity, type PlannerFilters, type PlannerGroup, type PlannerModule, type PlannerSort,
} from '../../domain/planner';
import {
  DEFAULT_PLANNER_PREFS, EMPTY_TASKS, PLANNER_PREFS_KEY, PLANNER_TASKS_KEY, makeSteps, newTaskId, normalizePlannerPrefs, normalizeTasks,
  type PlannerPrefs, type PlannerTask, type PlannerTasks,
} from '../../progress/planner-store';
import { loadEncounterInfo } from '../../planner/route';
import { runPlan, type PlanResult } from '../../planner/run';
import { OpportunityCard, bankBadge } from './OpportunityCard';
import { TaskList } from './TaskList';
import { CandidateList, titleMap } from './OpenCandidates';

const col = style({ display: 'flex', flexDirection: 'column', gap: 12 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const list = style({ margin: 0, padding: 0, listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: 8 });
const PAGE = 20;

type Opt = { id: string; name: string };
const all = (label: string, opts: Opt[]): Opt[] => [{ id: 'all', name: label }, ...opts];
const pick = (id: string | number | null) => (id === 'all' || id === null ? null : String(id));

function Filter({ label, value, items, onChange }: { label: string; value: string | null; items: Opt[]; width?: number; onChange: (v: string | null) => void }) {
  return (
    <Picker aria-label={label} selectedKey={value ?? 'all'} onSelectionChange={(k) => onChange(pick(k))} items={items} styles={style({ width: 240, flexShrink: 0 })}>
      {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
  );
}

const taskKey = (ids: readonly string[]) => [...ids].sort().join('|');

/** Capture Planner: cruza as pendências dos cinco módulos, só sob demanda. Recomendações nunca alteram o progresso dos módulos. */
export default function CapturePlanner() {
  const app = useApp();
  const { db } = app;
  const { data, error: dataError } = useBootstrap();
  const [prefs, setPrefs] = useState<PlannerPrefs | null>(null);
  const [tasks, setTasks] = useState<PlannerTasks | null>(null);
  const [result, setResult] = useState<PlanResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState<PlannerFilters>(NO_PLANNER_FILTERS);
  const [tab, setTab] = useState('opps');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState<Record<string, number>>({});
  const [tick, setTick] = useState(0);
  const [encLoading, setEncLoading] = useState<Set<string>>(new Set());
  const abort = useRef({ aborted: false });
  const started = useRef(false);
  const now = result?.generatedAt ?? new Date().toISOString();
  const openTitles = useMemo(() => titleMap(result?.open ?? []), [result]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const [p, t] = db ? await Promise.all([db.getSetting<unknown>(PLANNER_PREFS_KEY), db.getSetting<unknown>(PLANNER_TASKS_KEY)]) : [undefined, undefined];
        if (!alive) return;
        setPrefs(normalizePlannerPrefs(p)); setTasks(normalizeTasks(t));
      } catch (e) {
        if (!alive) return;
        setPrefs(DEFAULT_PLANNER_PREFS); setTasks(EMPTY_TASKS);
        setError(`Não foi possível ler a lista pessoal salva: ${e instanceof Error ? e.message : String(e)}`);
      }
    })();
    return () => { alive = false; abort.current.aborted = true; };
  }, [db]);

  const savePrefs = useCallback((next: PlannerPrefs) => {
    setPrefs(next);
    db?.setSetting(PLANNER_PREFS_KEY, next).catch((e: Error) => ToastQueue.negative(`Não foi possível salvar as preferências do planejador: ${e.message}`));
  }, [db]);
  const updateTasks = useCallback((fn: (t: PlannerTasks) => PlannerTasks) => {
    setTasks((cur) => {
      const next = fn(cur ?? EMPTY_TASKS);
      db?.setSetting(PLANNER_TASKS_KEY, next).catch((e: Error) => ToastQueue.negative(`Não foi possível salvar a lista pessoal: ${e.message}`));
      return next;
    });
  }, [db]);

  const analyzeMore = useCallback(async () => {
    if (!result?.analyzer) return;
    const token = { aborted: false };
    abort.current = token;
    setBusy('Analisando o próximo lote…');
    try {
      const sug = await result.analyzer.next((m) => { if (!token.aborted) setBusy(m); }, token);
      if (!token.aborted) setResult((r) => (r ? { ...r, suggestions: sug } : r));
    } catch (e) {
      if (!token.aborted) setError(`Falha ao analisar o próximo lote: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (!token.aborted) setBusy(null);
    }
  }, [result]);

  const generate = useCallback(async (p: PlannerPrefs) => {
    if (!data) return;
    abort.current.aborted = true;
    const token = { aborted: false };
    abort.current = token;
    setBusy('Preparando…'); setError(null); setExpanded(new Set()); setLimit({});
    try {
      const r = await runPlan(app, data, { modules: p.modules, includeNotAssessed: p.includeNotAssessed }, (m) => { if (!token.aborted) setBusy(m); }, token);
      if (!token.aborted) setResult(r);
    } catch (e) {
      if (!token.aborted) setError(`Falha ao calcular o plano: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (!token.aborted) setBusy(null);
    }
  }, [app, data]);

  // cálculo único ao abrir (sem repetição automática); alterações de módulos exigem “Atualizar plano”
  useEffect(() => {
    if (started.current || !prefs || !data || prefs.includeNotAssessed) return;
    started.current = true;
    void generate(prefs);
  }, [prefs, data, generate]);

  const loadEncounter = useCallback(async (o: Opportunity) => {
    if (!result || o.encounter) return;
    setEncLoading((s) => new Set(s).add(o.id));
    try { o.encounter = await loadEncounterInfo(o, result.entries.get(o.id) ?? null, result.env); }
    catch (e) { o.encounter = { status: 'none', lines: [], bestChance: null, note: `Falha ao ler encontros: ${e instanceof Error ? e.message : String(e)}` }; }
    setEncLoading((s) => { const n = new Set(s); n.delete(o.id); return n; });
    setTick((x) => x + 1);
  }, [result]);

  // chance/local precisam de encontros: carregados a pedido, em sequência, apenas quando o usuário escolhe esses critérios
  const needsEnc = prefs?.sort === 'chance' || prefs?.group === 'location';
  useEffect(() => {
    if (!needsEnc || !result) return;
    let alive = true;
    void (async () => {
      const todo = result.opportunities.filter((o) => !o.encounter && o.route?.status === 'resolved');
      for (let i = 0; i < todo.length && alive; i++) {
        setBusy(`Lendo encontros ${i + 1}/${todo.length}…`);
        await loadEncounter(todo[i]!);
      }
      if (alive) setBusy(null);
    })();
    return () => { alive = false; };
  }, [needsEnc, result, loadEncounter]);

  const vgLabel = useCallback((vg: number) => {
    if (!data) return String(vg);
    const names = data.core.versions.filter((v) => v.versionGroupId === vg).map((v) => v.name ?? prettify(v.identifier));
    return names.join(' / ') || `grupo de versões ${vg}`;
  }, [data]);

  const opps = result?.opportunities;
  const view = useMemo(() => {
    if (!opps || !prefs) return null;
    const filtered = filterOpportunities(opps, { ...f });
    const sorted = sortOpportunities(filtered, prefs.sort, now);
    return { filtered: sorted, buckets: groupOpportunities(sorted, prefs.group, now, (g) => result?.env.label(g) ?? g) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opps, f, prefs, now, result, tick]);

  if (dataError) return <div className={style({ padding: 16 })}><InlineAlert variant="negative"><Heading>Falha ao carregar os dados</Heading><Content>{dataError}</Content></InlineAlert></div>;
  if (!data || !prefs || !tasks) return <Loading />;

  const patch = (p: Partial<PlannerFilters>) => setF((x) => ({ ...x, ...p }));
  const toggleModule = (m: PlannerModule, on: boolean) => savePrefs({ ...prefs, modules: PLANNER_MODULES.filter((x) => (x === m ? on : prefs.modules.includes(x))) });
  const games = opps ? [...new Set(opps.flatMap((o) => (o.route?.status === 'resolved' ? [o.route.start!] : [])))].map((g) => ({ id: g, name: result!.env.label(g) })).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const gens = opps ? [...new Set(opps.flatMap((o) => (o.route?.status === 'resolved' && o.route.generation ? [o.route.generation] : [])))].sort((a, b) => a - b) : [];
  const methods = opps ? [...new Set(opps.flatMap((o) => (o.route?.status === 'resolved' && o.route.category ? [o.route.category] : [])))] : [];
  const filtering = JSON.stringify({ ...f, query: '' }) !== JSON.stringify({ ...NO_PLANNER_FILTERS, query: '' }) || f.query !== '';

  const addTask = (o: Opportunity) => {
    const r = o.route;
    const steps: string[] = [];
    if (r?.status === 'resolved') {
      steps.push(`Obter ${o.speciesName} em ${r.startLabel}${r.methods.length ? ` (${r.methods.join(' → ')})` : ''}`);
      r.hopLabels.forEach((h) => steps.push(`Transferir: ${h}`));
    } else steps.push(`Determinar a rota de obtenção de ${o.speciesName} (lacuna de dados)`);
    needLines(o.need).forEach((l) => steps.push(`Garantir: ${l}`));
    steps.push('Conferir origem e OT do exemplar');
    [...new Set(o.objectives.map((x) => x.module))].forEach((m) => steps.push(`Confirmar manualmente no módulo ${MODULE_LABEL[m]}`));
    const summary = [...o.objectives.map((x) => `${MODULE_LABEL[x.module]}: ${x.title}`), `Bank: ${BANK_DEP_LABEL[effectiveBank(o)]}`, ...(r?.status === 'resolved' ? [`Rota: ${r.startLabel} · ${r.steps} etapa(s)`] : [])];
    const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const t: PlannerTask = { id: newTaskId(tasks.tasks), title: `${o.speciesName}: ${o.objectives.length} objetivo(s)`, summary, species: o.species, objectiveIds: o.objectives.map((x) => x.id), note: '', steps: makeSteps(steps), done: false, createdAt: stamp, updatedAt: stamp };
    updateTasks((p) => ({ ...p, tasks: [...p.tasks, t] }));
    ToastQueue.positive('Adicionado à lista pessoal. O progresso dos módulos não foi alterado.');
  };
  const addOpen = (o: Objective) => {
    const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const t: PlannerTask = { id: newTaskId(tasks.tasks), title: o.title, summary: [`${MODULE_LABEL[o.module]} · ${ASSESSMENT_LABEL[o.assessment]}`, `Bank: ${BANK_DEP_LABEL[o.bank]}`], species: null, objectiveIds: [o.id], note: '', steps: makeSteps([o.action ?? 'Escolher a espécie/forma adequada no módulo', `Confirmar manualmente no módulo ${MODULE_LABEL[o.module]}`]), done: false, createdAt: stamp, updatedAt: stamp };
    updateTasks((p) => ({ ...p, tasks: [...p.tasks, t] }));
    ToastQueue.positive('Adicionado à lista pessoal.');
  };
  const inList = (ids: readonly string[]) => tasks.tasks.some((t) => taskKey(t.objectiveIds) === taskKey(ids));

  const counts = result?.counts;
  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 })}>
      <h1 className={style({ font: 'heading-lg', margin: 0 })}>Capture Planner</h1>
      <p className={muted}>
        Cruza as pendências dos módulos escolhidos e aponta onde um mesmo Pokémon pode satisfazer vários objetivos. As recomendações são <strong>sugestões</strong>: nenhuma altera o progresso dos módulos;
        confirme sempre em cada módulo. Dados ausentes aparecem como lacunas, nunca preenchidos.
      </p>
      {error && <InlineAlert variant="negative"><Heading>Não foi possível concluir</Heading><Content>{error}</Content></InlineAlert>}
      {result?.notes.map((n) => <InlineAlert key={n} variant="notice"><Heading>Dados incompletos</Heading><Content>{n}</Content></InlineAlert>)}

      <Tabs aria-label="Seções do planejador" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))}>
        <TabList aria-label="Seções">
          <Tab id="opps">Oportunidades{view ? ` (${view.filtered.length})` : ''}</Tab>
          <Tab id="list">Minha lista ({tasks.tasks.length})</Tab>
        </TabList>
        <TabPanel id="opps">
          <div className={col}>
            <section aria-labelledby="pl-mods" className={col}>
              <h2 id="pl-mods" className={style({ font: 'heading', margin: 0 })}>Módulos no planejamento</h2>
              <CheckboxGroup aria-label="Módulos que participam do planejamento" orientation="horizontal" value={prefs.modules} onChange={(v) => savePrefs({ ...prefs, modules: PLANNER_MODULES.filter((m) => v.includes(m)) })}>
                {PLANNER_MODULES.map((m) => <Checkbox key={m} value={m}>{MODULE_LABEL[m]}{counts ? ` (${counts[m].confirmed}${counts[m].notAssessed ? ` + ${counts[m].notAssessed}` : ''})` : ''}</Checkbox>)}
              </CheckboxGroup>
              <Switch isSelected={prefs.includeNotAssessed} onChange={(v) => savePrefs({ ...prefs, includeNotAssessed: v })}>Incluir objetivos ainda não avaliados (padrão: só pendências confirmadas; mais lento)</Switch>
              <div className={row}>
                <Button variant="accent" isDisabled={!!busy || prefs.modules.length === 0} onPress={() => void generate(prefs)}>{result ? 'Atualizar plano' : 'Gerar plano'}</Button>
                {busy && <span className={row} role="status"><ProgressCircle isIndeterminate size="S" aria-label="Calculando" /><span className={muted}>{busy}</span></span>}
                {result && !busy && <span className={muted}>{result.total} objetivo(s) lidos · {result.opportunities.length} oportunidade(s) · calculado às {new Date(result.generatedAt).toLocaleTimeString('pt-BR')}. Contagens: confirmadas + não avaliadas.</span>}
              </div>
              <p className={muted}>Alterar módulos ou “não avaliados” só vale após <strong>Atualizar plano</strong>. Nada é recalculado em segundo plano.</p>
            </section>

            {result && view && (<>
              <section aria-labelledby="pl-view" className={col}>
                <h2 id="pl-view" className={style({ font: 'heading', margin: 0 })}>Ordenação, agrupamento e filtros</h2>
                <div className={row}>
                  <Filter label="Ordenar por" value={prefs.sort} width={330} items={(Object.keys(SORT_LABEL) as PlannerSort[]).map((s) => ({ id: s, name: `Ordenar: ${SORT_LABEL[s]}` }))} onChange={(v) => savePrefs({ ...prefs, sort: (v ?? 'urgency') as PlannerSort })} />
                  <Filter label="Agrupar por" value={prefs.group} width={240} items={(Object.keys(GROUP_LABEL) as PlannerGroup[]).map((g) => ({ id: g, name: `Agrupar: ${GROUP_LABEL[g]}` }))} onChange={(v) => savePrefs({ ...prefs, group: (v ?? 'urgency') as PlannerGroup })} />
                  <SearchField aria-label="Pesquisar por Pokémon ou objetivo" placeholder="Pokémon ou objetivo" value={f.query} onChange={(v) => patch({ query: v })} styles={style({ width: 240, flexGrow: 1, maxWidth: 340 })} />
                </div>
                <Disclosure styles={style({ width: 'full' })}>
                  <DisclosureTitle>Filtros{filtering ? ' (ativos)' : ''}</DisclosureTitle>
                  <DisclosurePanel>
                    <div className={row}>
                      <Filter label="Filtrar por jogo de início" value={f.game} width={240} items={all('Jogo: todos', games)} onChange={(v) => patch({ game: v })} />
                      <Filter label="Filtrar por geração" value={f.generation === null ? null : String(f.generation)} width={170} items={all('Geração: todas', gens.map((g) => ({ id: String(g), name: `Geração ${g}` })))} onChange={(v) => patch({ generation: v === null ? null : Number(v) })} />
                      <Filter label="Filtrar por método" value={f.method} width={260} items={all('Método: todos', methods.map((m) => ({ id: m, name: CATEGORY_LABEL[m as keyof typeof CATEGORY_LABEL] ?? m })))} onChange={(v) => patch({ method: v })} />
                      <Filter label="Filtrar por disponibilidade" value={f.availability} width={250} items={all('Disponibilidade: todas', (Object.keys(METHOD_STATUS_LABEL) as MethodStatus[]).map((s) => ({ id: s, name: METHOD_STATUS_LABEL[s] })))} onChange={(v) => patch({ availability: v as MethodStatus | null })} />
                      <Filter label="Filtrar por evidência" value={f.grade} width={210} items={all('Evidência: todas', [{ id: 'official', name: 'Oficial' }, { id: 'corroborated', name: 'Corroborado' }, { id: 'documented', name: 'Documentado' }, { id: 'inferred', name: 'Hipótese' }, { id: 'unverified', name: 'Não verificado' }, { id: 'conflicting', name: 'Conflitante' }])} onChange={(v) => patch({ grade: v as PlannerFilters['grade'] })} />
                      <Filter label="Filtrar por dependência do Bank" value={f.bank} width={300} items={all('Bank: todas as situações', (Object.keys(BANK_DEP_LABEL) as BankDep[]).map((b) => ({ id: b, name: BANK_DEP_LABEL[b] })))} onChange={(v) => patch({ bank: v as BankDep | null })} />
                      <Filter label="Filtrar por avaliação" value={f.assessment} width={260} items={all('Avaliação: todas', (Object.keys(ASSESSMENT_LABEL) as Assessment[]).map((a) => ({ id: a, name: ASSESSMENT_LABEL[a] })))} onChange={(v) => patch({ assessment: v as Assessment | null })} />
                      <Filter label="Filtrar por módulo" value={f.module} width={230} items={all('Módulo: todos', PLANNER_MODULES.map((m) => ({ id: m, name: MODULE_LABEL[m] })))} onChange={(v) => patch({ module: v as PlannerModule | null })} />
                      {filtering && <Button variant="secondary" onPress={() => setF(NO_PLANNER_FILTERS)}>Limpar filtros</Button>}
                    </div>
                    <p className={muted}>Filtros de jogo, geração, método e disponibilidade usam a rota calculada; oportunidades sem rota determinada saem destes filtros.</p>
                  </DisclosurePanel>
                </Disclosure>
              </section>

              {view.filtered.length === 0 && <InlineAlert variant="informative"><Heading>Nenhuma oportunidade{filtering ? ' com estes filtros' : ''}</Heading><Content>{opps!.length === 0 ? 'Não há pendências com espécie definida nos módulos escolhidos. Marque pendências confirmadas nos módulos ou inclua os objetivos não avaliados.' : 'Ajuste ou limpe os filtros.'}</Content></InlineAlert>}

              {view.buckets.map((b) => {
                const shown = limit[b.key] ?? PAGE;
                return (
                  <section key={b.key} aria-label={`${GROUP_LABEL[prefs.group]}: ${b.label}`} className={col}>
                    <h3 className={style({ font: 'heading-sm', margin: 0 })}>{b.label} <span className={muted}>({b.items.length})</span></h3>
                    <ul className={list}>
                      {b.items.slice(0, shown).map((o) => (
                        <li key={o.id}>
                          <OpportunityCard
                            o={o} now={now} vgLabel={vgLabel} label={result.env.label} expanded={expanded.has(o.id)} encounterLoading={encLoading.has(o.id)} inList={inList(o.objectives.map((x) => x.id))} onAdd={() => addTask(o)}
                            onExpanded={(e) => { setExpanded((s) => { const n = new Set(s); if (e) n.add(o.id); else n.delete(o.id); return n; }); if (e) void loadEncounter(o); }}
                          />
                        </li>
                      ))}
                    </ul>
                    {b.items.length > shown && <div><Button variant="secondary" onPress={() => setLimit((l) => ({ ...l, [b.key]: shown + PAGE }))}>Mostrar mais ({b.items.length - shown})</Button></div>}
                  </section>
                );
              })}

              {result.open.length > 0 && (
                <section aria-labelledby="pl-open" className={col}>
                  <h2 id="pl-open" className={style({ font: 'heading', margin: 0 })}>Objetivos sem Pokémon definido ({result.open.length})</h2>
                  <p className={muted}>Movimentos e habilidades cujos Pokémon compatíveis não estão entre seus objetivos ou possuídos, ações pessoais e requisitos não verificados. O planejador sugere candidatos, mas não escolhe espécie por você.</p>
                  {result.suggestions && result.suggestions.combined.length > 0 && (
                    <Disclosure styles={style({ width: 'full' })}>
                      <DisclosureTitle>Pokémon que satisfazem vários objetivos abertos ({result.suggestions.combined.length}{result.suggestions.combinedTotal > result.suggestions.combined.length ? ` de ${result.suggestions.combinedTotal}` : ''})</DisclosureTitle>
                      <DisclosurePanel>
                        <p className={muted}>Espécies obteníveis nos dados, ordenadas por objetivos satisfeitos e urgentes (dependência do Bank), posse e rota. Compatibilidade preliminar, não garantia: leia as ressalvas.</p>
                        <CandidateList candidates={result.suggestions.combined} titleOf={(id) => openTitles.get(id) ?? id} />
                      </DisclosurePanel>
                    </Disclosure>
                  )}
                  {result.suggestions && (
                    <div className={col}>
                      <p className={muted} role="status">
                        Cobertura da busca de candidatos: {result.suggestions.analyzed} de {result.suggestions.total} movimento(s) aberto(s) analisado(s) (lotes de {result.suggestions.batchSize}, mais urgentes primeiro; habilidades sempre incluídas) em {(result.suggestions.elapsedMs / 1000).toFixed(1)} s.
                        {result.suggestions.failed.length > 0 ? ` ${result.suggestions.failed.length} sem dados de aprendizado (arquivo indisponível).` : ''}
                        {result.suggestions.pending.length > 0 ? ` Pendentes de análise: ${result.suggestions.pending.slice(0, 5).map((o) => openTitles.get(o.id) ?? o.title).join(', ')}${result.suggestions.pending.length > 5 ? '…' : ''}.` : ''}
                      </p>
                      {result.suggestions.pending.length > 0 && result.analyzer && <div><Button variant="secondary" size="S" isDisabled={!!busy} onPress={() => void analyzeMore()}>{`Analisar mais ${Math.min(result.suggestions.batchSize, result.suggestions.pending.length)} (restam ${result.suggestions.pending.length})`}</Button></div>}
                    </div>
                  )}
                  <Disclosure styles={style({ width: 'full' })}>
                    <DisclosureTitle>Mostrar lista</DisclosureTitle>
                    <DisclosurePanel>
                      <ul className={list}>
                        {result.open.slice(0, 200).map((o) => (
                          <li key={o.id} className={style({ display: 'flex', flexDirection: 'column', gap: 4 })}>
                            <span className={row}>
                              <Link href={MODULE_PATH[o.module]}>{o.title}</Link>
                              <Badge variant="neutral" fillStyle="subtle">{BANK_DEP_LABEL[o.bank]}</Badge>
                              <Badge variant={o.assessment === 'confirmed' ? 'informative' : 'neutral'} fillStyle="subtle">{ASSESSMENT_LABEL[o.assessment]}</Badge>
                              <Button variant="secondary" size="S" isDisabled={inList([o.id])} onPress={() => addOpen(o)}>{inList([o.id]) ? 'Na lista' : 'Adicionar à lista'}</Button>
                            </span>
                            <span className={muted}>
                              {o.move ? `${o.learnersTotal ?? 0} Pokémon aprendem este movimento nos dados; nenhum está entre os seus objetivos ou possuídos.` : o.ability ? `${o.holdersTotal ?? 0} espécie(s) armazenável(is) possuem esta habilidade; nenhuma está entre os seus objetivos ou possuídos.` : o.action ?? ''}
                              {o.gaps.length ? ` Lacunas: ${o.gaps.join(' ')}` : ''}
                            </span>
                            {result.suggestions?.byObjective.has(o.id) && (
                              <details>
                                <summary>Candidatos compatíveis ({result.suggestions.byObjective.get(o.id)!.length})</summary>
                                <CandidateList candidates={result.suggestions.byObjective.get(o.id)!} titleOf={(id) => openTitles.get(id) ?? id} />
                              </details>
                            )}
                          </li>
                        ))}
                      </ul>
                      {result.open.length > 200 && <p className={muted}>Mostrando 200 de {result.open.length}.</p>}
                    </DisclosurePanel>
                  </Disclosure>
                </section>
              )}
              <p className={muted}>{view.filtered.length > 0 && bankBadge(view.filtered[0]!, now)} Alternativas futuras ou anunciadas nunca eliminam a urgência de uma oportunidade que hoje depende do Bank.</p>
            </>)}
          </div>
        </TabPanel>
        <TabPanel id="list">
          <div className={col}>
            <p className={muted}>Sua lista pessoal de prioridades, com anotações e etapas. Fica salva neste navegador e entra nos backups. Marcar etapas aqui <strong>não</strong> altera os módulos.</p>
            <TaskList tasks={tasks} update={updateTasks} hideDone={prefs.hideDone} onHideDone={(v) => savePrefs({ ...prefs, hideDone: v })} />
          </div>
        </TabPanel>
      </Tabs>
    </div>
  );
}
