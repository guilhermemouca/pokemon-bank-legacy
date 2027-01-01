import { num, plural } from '../../domain/text';
import { editionItem } from '../../ui/Edition';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@react-spectrum/s2/Badge';
import { Button } from '@react-spectrum/s2/Button';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { CheckboxGroup } from '@react-spectrum/s2/CheckboxGroup';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { Link } from '@react-spectrum/s2/Link';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { ProgressBar } from '@react-spectrum/s2/ProgressBar';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { SearchField } from '@react-spectrum/s2/SearchField';
import type { TextFieldRef } from '@react-spectrum/s2/TextField';
import { Switch } from '@react-spectrum/s2/Switch';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { ActiveFilters, EmptyState, filtersLabel, type FilterTag } from '../../ui/Collection';
import { searchHint, useCollectionShortcuts } from '../../ui/shortcuts';
import { Tabs, TabList, Tab, TabPanel, Text } from '@react-spectrum/s2/Tabs';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { useBootstrap } from '../../app/useCatalog';
import { PLANNER_TASKS_HREF, useMediaQuery } from '../../app/routes';
import { GUIDES } from '../../domain/assistant';
import { GuideCard, PageTitle } from '../../ui/Assistant';
import { Toolbox } from '../../ui/Toolbox';
import { MissingFaces } from '../../ui/MissingFaces';
import { RouteTile } from '../../ui/Tile';
import { useFace } from '../../ui/useFace';
import Discover from '@react-spectrum/s2/icons/Discover';
import ListNumbered from '@react-spectrum/s2/icons/ListNumbered';
import './planner.css';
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
import type { Candidate } from '../../domain/planner-candidates';
import { candidateDraft, taskEncounterSummary, taskSelectionKey } from '../../planner/task-drafts';
import { OpportunityCard } from './OpportunityCard';
import { TaskList } from './TaskList';
import { CandidateList, titleMap } from './OpenCandidates';

const col = style({ display: 'flex', flexDirection: 'column', gap: 12 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const GRADES = [{ id: 'official', name: 'Oficial' }, { id: 'corroborated', name: 'Corroborado' }, { id: 'documented', name: 'Documentado' }, { id: 'inferred', name: 'Hipótese' }, { id: 'unverified', name: 'Não verificado' }, { id: 'conflicting', name: 'Conflitante' }];
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const list = style({ margin: 0, padding: 0, listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: 8 });
const PAGE = 20;

type Opt = { id: string; name: string };
const all = (label: string, opts: Opt[]): Opt[] => [{ id: 'all', name: label }, ...opts];
const pick = (id: string | number | null) => (id === 'all' || id === null ? null : String(id));

function Filter({ game, label, value, items, onChange }: { game?: boolean; label: string; value: string | null; items: Opt[]; onChange: (v: string | null) => void }) {
  return (
    <Picker aria-label={label} selectedKey={value ?? 'all'} onSelectionChange={(k) => onChange(pick(k))} items={items} styles={style({ width: { default: 'full', sm: 240 }, maxWidth: 'full' })}>
      {game ? editionItem : (i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
  );
}

const taskKey = (ids: readonly string[]) => [...ids].sort().join('|');
const inputsKey = (p: PlannerPrefs) => JSON.stringify([p.modules, p.includeNotAssessed]);
const activeTab = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('tab') === 'list' ? 'list' : 'opps';

/** Etapa em andamento: barra com a contagem quando ela existe ("Calculando rotas 40/360…"). */
function Working({ text, onCancel }: { text: string; onCancel: () => void }) {
  const count = /^(.*?) (\d+)\/(\d+)…$/.exec(text);
  return <span className={style({ display: 'flex', alignItems: 'end', gap: 12, flexGrow: 1, minWidth: 0, maxWidth: 480 })}>
    {count ? <ProgressBar size="S" label={count[1]!} value={Number(count[2])} maxValue={Number(count[3])} valueLabel={`${num(Number(count[2]))} de ${num(Number(count[3]))}`} styles={style({ flexGrow: 1, width: 'full', minWidth: 0 })} />
      : <ProgressBar size="S" label={text.replace('…', '')} isIndeterminate styles={style({ flexGrow: 1, width: 'full', minWidth: 0 })} />}
    <ActionButton size="S" styles={style({ flexShrink: 0 })} onPress={onCancel}>Cancelar</ActionButton>
  </span>;
}

/** Capture Planner: cruza as pendências dos cinco módulos, só sob demanda. Recomendações nunca alteram o progresso dos módulos. */
export default function CapturePlanner() {
  const phone = useMediaQuery('(max-width: 599px)');
  const app = useApp();
  const { db } = app;
  const [tab, setTab] = useState(activeTab);
  const [prefs, setPrefs] = useState<PlannerPrefs | null>(null);
  const [tasks, setTasks] = useState<PlannerTasks | null>(null);
  const { data, error: dataError, retry: retryData } = useBootstrap(tab === 'opps' || !!tasks?.tasks.some((t) => t.species));
  const face = useFace(data);
  const [result, setResult] = useState<PlanResult | null>(null);
  const [generatedFor, setGeneratedFor] = useState<string | null>(null);
  /** Fechado por padrão: o plano é gerado ao abrir. Sem módulos escolhidos, começa aberto. */
  const [configOpen, setConfigOpen] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState<PlannerFilters>(NO_PLANNER_FILTERS);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState<Record<string, number>>({});
  const [tick, setTick] = useState(0);
  const [encLoading, setEncLoading] = useState<Set<string>>(new Set());
  const abort = useRef({ aborted: false });
  const started = useRef(false);
  const searchField = useRef<TextFieldRef>(null);
  const now = result?.generatedAt ?? new Date().toISOString();
  const openTitles = useMemo(() => titleMap(result?.open ?? []), [result]);
  const candidateTasks = useMemo(() => new Set(tasks?.tasks.map((task) => taskSelectionKey(task.species, task.objectiveIds))), [tasks]);
  useEffect(() => {
    const syncTab = () => setTab(activeTab());
    window.addEventListener('hashchange', syncTab);
    return () => window.removeEventListener('hashchange', syncTab);
  }, []);
  /** Para a conta em andamento; o plano anterior, se houver, continua na tela. */
  const cancel = () => { abort.current.aborted = true; setBusy(null); };
  const selectTab = (key: string) => {
    setTab(key === 'list' ? 'list' : 'opps');
    window.history.replaceState(window.history.state, '', key === 'list' ? PLANNER_TASKS_HREF : '#/capture-planner');
  };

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
      if (!token.aborted) { setResult(r); setGeneratedFor(inputsKey(p)); setConfigOpen(false); }
    } catch (e) {
      if (!token.aborted) setError(`Falha ao calcular o plano: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (!token.aborted) setBusy(null);
    }
  }, [app, data]);

  // cálculo único ao abrir (sem repetição automática); alterações de módulos exigem “Atualizar plano”
  useEffect(() => {
    if (started.current || tab !== 'opps' || !prefs?.modules.length || !data || prefs.includeNotAssessed) return;
    started.current = true;
    void generate(prefs);
  }, [tab, prefs, data, generate]);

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
    const token = { aborted: false };
    abort.current = token;
    void (async () => {
      const todo = result.opportunities.filter((o) => !o.encounter && o.route?.status === 'resolved');
      for (let i = 0; i < todo.length && alive && !token.aborted; i++) {
        setBusy(`Lendo encontros ${i + 1}/${todo.length}…`);
        await loadEncounter(todo[i]!);
      }
      if (alive && !token.aborted) setBusy(null);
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

  useCollectionShortcuts({ search: () => searchField.current?.focus() });

  if (!prefs || !tasks) return <Loading />;

  const patch = (p: Partial<PlannerFilters>) => setF((x) => ({ ...x, ...p }));
  const games = opps ? [...new Set(opps.flatMap((o) => (o.route?.status === 'resolved' ? [o.route.start!] : [])))].map((g) => ({ id: g, name: result!.env.label(g) })).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const gens = opps ? [...new Set(opps.flatMap((o) => (o.route?.status === 'resolved' && o.route.generation ? [o.route.generation] : [])))].sort((a, b) => a - b) : [];
  const methods = opps ? [...new Set(opps.flatMap((o) => (o.route?.status === 'resolved' && o.route.category ? [o.route.category] : [])))] : [];
  const tags: FilterTag[] = [
    f.game !== null && { label: `Jogo: ${games.find((g) => g.id === f.game)?.name ?? f.game}`, clear: () => patch({ game: null }) },
    f.generation !== null && { label: `Geração ${f.generation}`, clear: () => patch({ generation: null }) },
    f.method !== null && { label: `Método: ${CATEGORY_LABEL[f.method as keyof typeof CATEGORY_LABEL] ?? f.method}`, clear: () => patch({ method: null }) },
    f.availability !== null && { label: `Disponibilidade: ${METHOD_STATUS_LABEL[f.availability]}`, clear: () => patch({ availability: null }) },
    f.grade !== null && { label: `Evidência: ${GRADES.find((g) => g.id === f.grade)?.name ?? f.grade}`, clear: () => patch({ grade: null }) },
    f.bank !== null && { label: `Bank: ${BANK_DEP_LABEL[f.bank]}`, clear: () => patch({ bank: null }) },
    f.assessment !== null && { label: `Avaliação: ${ASSESSMENT_LABEL[f.assessment]}`, clear: () => patch({ assessment: null }) },
    phone && f.ownedGameOnly && { label: 'Só jogos que possuo', clear: () => patch({ ownedGameOnly: false }) },
    phone && f.ownedOriginOnly && { label: 'Só com exemplar compatível', clear: () => patch({ ownedOriginOnly: false }) },
    f.module !== null && { label: `Módulo: ${MODULE_LABEL[f.module]}`, clear: () => patch({ module: null }) },
  ].flatMap((x) => (x ? [x] : []));
  const filtering = tags.length > 0 || f.ownedGameOnly || f.ownedOriginOnly || f.query !== '';
  const clearFilters = () => { setF(NO_PLANNER_FILTERS); searchField.current?.focus(); };
  const stalePlan = result && generatedFor !== inputsKey(prefs);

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
    const summary = [...o.objectives.map((x) => `${MODULE_LABEL[x.module]}: ${x.title}`), `Bank: ${BANK_DEP_LABEL[effectiveBank(o)]}`, ...(r?.status === 'resolved' ? [`Rota: ${r.startLabel} · ${plural(r.steps, 'etapa', 'etapas')}`] : []), ...taskEncounterSummary(r, o.encounter)];
    const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const objectiveIds = o.objectives.map((x) => x.id);
    const key = taskKey(objectiveIds);
    updateTasks((p) => {
      if (p.tasks.some((task) => taskKey(task.objectiveIds) === key)) return p;
      const t: PlannerTask = { id: newTaskId(p.tasks), title: `${o.speciesName}: ${plural(objectiveIds.length, 'objetivo', 'objetivos')}`, summary, species: o.species, objectiveIds, note: '', steps: makeSteps(steps), done: false, createdAt: stamp, updatedAt: stamp };
      return { ...p, tasks: [...p.tasks, t] };
    });
    ToastQueue.positive('Adicionado à lista pessoal.');
  };
  const addOpen = (o: Objective) => {
    const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    updateTasks((p) => {
      if (p.tasks.some((task) => taskKey(task.objectiveIds) === o.id)) return p;
      const t: PlannerTask = { id: newTaskId(p.tasks), title: o.title, summary: [`${MODULE_LABEL[o.module]} · ${ASSESSMENT_LABEL[o.assessment]}`, `Bank: ${BANK_DEP_LABEL[o.bank]}`], species: null, objectiveIds: [o.id], note: '', steps: makeSteps([o.action ?? 'Escolher a espécie/forma adequada no módulo', `Confirmar manualmente no módulo ${MODULE_LABEL[o.module]}`]), done: false, createdAt: stamp, updatedAt: stamp };
      return { ...p, tasks: [...p.tasks, t] };
    });
    ToastQueue.positive('Adicionado à lista pessoal.');
  };
  const inList = (ids: readonly string[]) => tasks.tasks.some((t) => taskKey(t.objectiveIds) === taskKey(ids));
  const titleOf = (id: string) => openTitles.get(id) ?? id;
  const savedCandidate = (c: Candidate) => candidateTasks.has(taskSelectionKey(c.species, c.objectiveIds));
  const saveCandidate = (c: Candidate) => {
    if (savedCandidate(c)) return;
    const draft = candidateDraft(c, titleOf);
    const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const key = taskSelectionKey(draft.species, draft.objectiveIds);
    updateTasks((p) => p.tasks.some((t) => taskSelectionKey(t.species, t.objectiveIds) === key) ? p : ({ ...p, tasks: [...p.tasks, {
      ...draft, id: newTaskId(p.tasks), note: '', done: false, createdAt: stamp, updatedAt: stamp,
    }] }));
    ToastQueue.positive(`${c.name} foi adicionado à sua lista.`);
  };

  const counts = result?.counts;
  const ownedToggles = <>
    <ToggleButton isSelected={f.ownedGameOnly} onChange={(v) => patch({ ownedGameOnly: v })}>Só jogos que possuo</ToggleButton>
    <ToggleButton isSelected={f.ownedOriginOnly} onChange={(v) => patch({ ownedOriginOnly: v })}>Só com exemplar compatível</ToggleButton>
  </>;
  const config = <>
    <CheckboxGroup aria-label="Módulos que participam do planejamento" value={prefs.modules} onChange={(v) => savePrefs({ ...prefs, modules: PLANNER_MODULES.filter((m) => v.includes(m)) })}>
      {PLANNER_MODULES.map((m) => <Checkbox key={m} value={m}><span className="planner-module"><RouteTile id={m} size="S" />{`${MODULE_LABEL[m]}${counts ? ` (${counts[m].confirmed}${counts[m].notAssessed ? ` + ${counts[m].notAssessed}` : ''})` : ''}`}</span></Checkbox>)}
    </CheckboxGroup>
    <Switch isSelected={prefs.includeNotAssessed} onChange={(v) => savePrefs({ ...prefs, includeNotAssessed: v })}>Incluir objetivos ainda não avaliados</Switch>
  </>;
  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0, maxWidth: 1080, width: 'full', marginX: 'auto', boxSizing: 'border-box' })}>
      <PageTitle>Capture Planner</PageTitle>
      {error && <InlineAlert variant="negative"><Heading>Não foi possível concluir</Heading><Content>{error}</Content></InlineAlert>}

      <Tabs aria-label="Seções do planejador" selectedKey={tab} onSelectionChange={(k) => selectTab(String(k))}>
        <TabList aria-label="Seções">
          <Tab id="opps"><Discover /><Text>{`Oportunidades${view ? ` (${view.filtered.length})` : ''}`}</Text></Tab>
          <Tab id="list"><ListNumbered /><Text>{`Minha lista (${tasks.tasks.length})`}</Text></Tab>
        </TabList>
        <TabPanel id="opps">
          <div className={col} style={{ paddingTop: 12 }}>
            {dataError && <InlineAlert variant="negative"><Heading>Falha ao carregar o catálogo</Heading><Content>{dataError} <Button variant="secondary" onPress={retryData}>Tentar novamente</Button></Content></InlineAlert>}
            {result?.notes.map((n) => <InlineAlert key={n} variant="notice"><Heading>Dados incompletos</Heading><Content>{n}</Content></InlineAlert>)}
            <section aria-label="Plano de captura" className={col}>
              <div className={row}>
                <Button variant="accent" isDisabled={!data || !!busy || prefs.modules.length === 0} onPress={() => void generate(prefs)}>{result ? 'Atualizar plano' : 'Gerar plano'}</Button>
                {!data && !dataError && <ProgressCircle isIndeterminate size="S" aria-label="Carregando catálogo" />}
                {busy && <Working text={busy} onCancel={cancel} />}
                {result && !busy && <span className={muted}>Atualizado às {new Date(result.generatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · {result.total} {result.total === 1 ? 'objetivo' : 'objetivos'} no plano</span>}
              </div>
              {!result && <Disclosure isExpanded={configOpen ?? prefs.modules.length === 0} onExpandedChange={setConfigOpen}>
                <DisclosureTitle>Configurar plano</DisclosureTitle>
                <DisclosurePanel>{config}</DisclosurePanel>
              </Disclosure>}
              {prefs.modules.length === 0 ? <p role="status" className={muted}>Selecione um módulo para gerar o plano.</p> : stalePlan && <p role="status" className={muted}>Atualize o plano para aplicar as mudanças.</p>}
            </section>

            {!result && busy && <div className="planner-wait" aria-hidden="true">{Array.from({ length: 4 }, (_, i) => <i key={i} />)}</div>}
            {!result && !busy && prefs.modules.length > 0 && <GuideCard guide={GUIDES.brigette} title="Vamos montar o seu plano?">
              Eu junto o que você marcou como pendente nas coleções e mostro primeiro o que depende do Pokémon Bank. Use “Gerar plano” para começar.
            </GuideCard>}

            {result && view && (<>
              <section aria-label="Encontrar oportunidades" className={col}>
                <Toolbox label="Buscar oportunidades" result={`Ver ${plural(view.filtered.length, 'oportunidade', 'oportunidades')}`}
                  search={<SearchField ref={searchField} aria-label="Pesquisar por Pokémon ou objetivo" placeholder={searchHint('Pokémon ou objetivo')} value={f.query} onChange={(v) => patch({ query: v })} styles={style({ width: { default: 'full', sm: 180 }, flexGrow: 1, maxWidth: { default: 'full', sm: 320 } })} />}
                  toggles={!phone && ownedToggles}
                  tools={[
                    { id: 'filters', label: filtersLabel(tags.length), content: () => <>
                      {phone && <div className={row} style={{ marginBottom: 12 }}>{ownedToggles}</div>}
                    <div role="group" aria-label="Filtros" className={row}>
                      <Filter label="Ordenar por" value={prefs.sort} items={(Object.keys(SORT_LABEL) as PlannerSort[]).map((s) => ({ id: s, name: `Ordem: ${SORT_LABEL[s]}` }))} onChange={(v) => savePrefs({ ...prefs, sort: (v ?? 'urgency') as PlannerSort })} />
                      <Filter label="Agrupar por" value={prefs.group} items={(Object.keys(GROUP_LABEL) as PlannerGroup[]).map((g) => ({ id: g, name: `Grupo: ${GROUP_LABEL[g]}` }))} onChange={(v) => savePrefs({ ...prefs, group: (v ?? 'urgency') as PlannerGroup })} />
                      <Filter game label="Filtrar por jogo de início" value={f.game} items={all('Jogo: todos', games)} onChange={(v) => patch({ game: v })} />
                      <Filter label="Filtrar por geração" value={f.generation === null ? null : String(f.generation)} items={all('Geração: todas', gens.map((g) => ({ id: String(g), name: `Geração ${g}` })))} onChange={(v) => patch({ generation: v === null ? null : Number(v) })} />
                      <Filter label="Filtrar por método" value={f.method} items={all('Método: todos', methods.map((m) => ({ id: m, name: CATEGORY_LABEL[m as keyof typeof CATEGORY_LABEL] ?? m })))} onChange={(v) => patch({ method: v })} />
                      <Filter label="Filtrar por disponibilidade" value={f.availability} items={all('Disponibilidade: todas', (Object.keys(METHOD_STATUS_LABEL) as MethodStatus[]).map((s) => ({ id: s, name: METHOD_STATUS_LABEL[s] })))} onChange={(v) => patch({ availability: v as MethodStatus | null })} />
                      <Filter label="Filtrar por evidência" value={f.grade} items={all('Evidência: todas', GRADES)} onChange={(v) => patch({ grade: v as PlannerFilters['grade'] })} />
                      <Filter label="Filtrar por dependência do Bank" value={f.bank} items={all('Bank: todas as situações', (Object.keys(BANK_DEP_LABEL) as BankDep[]).map((b) => ({ id: b, name: BANK_DEP_LABEL[b] })))} onChange={(v) => patch({ bank: v as BankDep | null })} />
                      <Filter label="Filtrar por avaliação" value={f.assessment} items={all('Avaliação: todas', (Object.keys(ASSESSMENT_LABEL) as Assessment[]).map((a) => ({ id: a, name: ASSESSMENT_LABEL[a] })))} onChange={(v) => patch({ assessment: v as Assessment | null })} />
                      <Filter label="Filtrar por módulo" value={f.module} items={all('Módulo: todos', PLANNER_MODULES.map((m) => ({ id: m, name: MODULE_LABEL[m] })))} onChange={(v) => patch({ module: v as PlannerModule | null })} />
                    </div>
                    <p className={muted}>Filtros de jogo, geração, método e disponibilidade excluem oportunidades sem rota.</p>
                    </> },
                    { id: 'config', label: 'Configurar plano', content: () => config },
                  ]} />
                <ActiveFilters tags={tags} canClear={filtering} onClear={clearFilters} />
              </section>

              {view.filtered.length === 0 && <EmptyState art={!filtering && data && <MissingFaces data={data} />} title="Nenhuma oportunidade" onClear={filtering ? clearFilters : undefined} action={!filtering && <>
                  <Button variant="accent" onPress={() => { window.location.hash = '#/origin-living-dex?missing=all'; }}>Ver faltantes na Origin Dex</Button>
                  {!prefs.includeNotAssessed && <Button variant="secondary" isDisabled={!data || !!busy || !prefs.modules.length} onPress={() => { const next = { ...prefs, includeNotAssessed: true }; savePrefs(next); void generate(next); }}>Incluir não avaliados</Button>}
              </>}>{opps!.length === 0 ? 'Não há pendências com espécie definida nos módulos escolhidos. Marque pendências confirmadas nos módulos ou inclua os objetivos não avaliados.' : 'Ajuste ou limpe os filtros.'}</EmptyState>}

              {view.buckets.map((b) => {
                const shown = limit[b.key] ?? PAGE;
                return (
                  <section key={b.key} aria-label={`${GROUP_LABEL[prefs.group]}: ${b.label}`} className={col}>
                    <h3 className={style({ font: 'heading-sm', margin: 0 })}>{b.label} <span className={muted}>({b.items.length})</span></h3>
                    <ul className={list + ' planner-cards'}>
                      {b.items.slice(0, shown).map((o) => (
                        <li key={o.id}>
                          <OpportunityCard
                            face={face(o.species, o.form, 56)} o={o} now={now} vgLabel={vgLabel} label={result.env.label} expanded={expanded.has(o.id)} encounterLoading={encLoading.has(o.id)} inList={inList(o.objectives.map((x) => x.id))} onAdd={() => addTask(o)}
                            onExpanded={(e) => { setExpanded((s) => { const n = new Set(s); if (e) n.add(o.id); else n.delete(o.id); return n; }); if (e) void loadEncounter(o); }}
                          />
                        </li>
                      ))}
                    </ul>
                    {b.items.length > shown && <div><Button variant="secondary" onPress={() => setLimit((l) => ({ ...l, [b.key]: shown + PAGE }))}>{`Mostrar mais (${b.items.length - shown})`}</Button></div>}
                  </section>
                );
              })}

              {result.open.length > 0 && (
                <section aria-labelledby="pl-open" className={col}>
                  <h2 id="pl-open" className={style({ font: 'heading', margin: 0 })}>Objetivos sem Pokémon definido ({result.open.length})</h2>
                  <p className={muted}>Movimentos e habilidades cujos Pokémon compatíveis não estão entre seus objetivos ou possuídos, ações pessoais e requisitos não verificados. O planejador sugere candidatos, mas não escolhe espécie por você.</p>
                  {result.suggestions && result.suggestions.combined.length > 0 && (
                    <Disclosure styles={style({ width: 'full' })}>
                      <DisclosureTitle>{`Pokémon que satisfazem vários objetivos abertos (${result.suggestions.combined.length}${result.suggestions.combinedTotal > result.suggestions.combined.length ? ` de ${result.suggestions.combinedTotal}` : ''})`}</DisclosureTitle>
                      <DisclosurePanel>
                        <p className={muted}>Prioridade por objetivos, urgência do Bank, posse e rota. Confira a compatibilidade antes de capturar.</p>
                        <CandidateList candidates={result.suggestions.combined} titleOf={titleOf} face={face} isSaved={savedCandidate} onSave={saveCandidate} />
                      </DisclosurePanel>
                    </Disclosure>
                  )}
                  {result.suggestions && (
                    <div className={col}>
                      <p className={muted} role="status">
                        Cobertura da busca de candidatos: {result.suggestions.analyzed} de {plural(result.suggestions.total, 'movimento aberto analisado', 'movimentos abertos analisados')} (lotes de {result.suggestions.batchSize}, mais urgentes primeiro; habilidades sempre incluídas) em {(result.suggestions.elapsedMs / 1000).toFixed(1)} s.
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
                              <RouteTile id={o.module} size="S" /><Link href={MODULE_PATH[o.module]}>{o.title}</Link>
                              <Badge variant="neutral" fillStyle="subtle">{BANK_DEP_LABEL[o.bank]}</Badge>
                              <Badge variant={o.assessment === 'confirmed' ? 'informative' : 'neutral'} fillStyle="subtle">{ASSESSMENT_LABEL[o.assessment]}</Badge>
                              <Button variant="secondary" size="S" isDisabled={inList([o.id])} onPress={() => addOpen(o)}>{inList([o.id]) ? 'Na lista' : 'Adicionar à lista'}</Button>
                            </span>
                            <span className={muted}>
                              {o.move ? `${o.learnersTotal ?? 0} Pokémon aprendem este movimento nos dados; nenhum está entre os seus objetivos ou possuídos.` : o.ability ? `${plural(o.holdersTotal ?? 0, 'espécie armazenável possui', 'espécies armazenáveis possuem')} esta habilidade; nenhuma está entre os seus objetivos ou possuídos.` : o.action ?? ''}
                              {o.gaps.length ? ` Lacunas: ${o.gaps.join(' ')}` : ''}
                            </span>
                            {result.suggestions?.byObjective.has(o.id) && (
                              <details>
                                <summary>Candidatos compatíveis ({result.suggestions.byObjective.get(o.id)!.length})</summary>
                                <CandidateList candidates={result.suggestions.byObjective.get(o.id)!} titleOf={titleOf} face={face} isSaved={savedCandidate} onSave={saveCandidate} />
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
            </>)}
          </div>
        </TabPanel>
        <TabPanel id="list">
          <div className={col}>
            <p className={muted}>Sua lista pessoal de prioridades, com anotações e etapas. Fica salva neste navegador e entra nos backups. Marcar etapas aqui <strong>não</strong> altera os módulos.</p>
            <TaskList face={face} tasks={tasks} update={updateTasks} hideDone={prefs.hideDone} onHideDone={(v) => savePrefs({ ...prefs, hideDone: v })} />
          </div>
        </TabPanel>
      </Tabs>
    </div>
  );
}
