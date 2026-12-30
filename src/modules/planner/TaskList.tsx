import { useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { TextArea } from '@react-spectrum/s2/TextArea';
import { TextField } from '@react-spectrum/s2/TextField';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Link } from '@react-spectrum/s2/Link';
import { Badge } from '@react-spectrum/s2/Badge';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { RouteTile } from '../../ui/Tile';
import type { FaceOf } from '../../ui/useFace';
import { EmptyState } from '../../ui/Collection';
import { placeNear } from '../../domain/reorder';
import { SortHandle, useSortable } from '../../ui/sortable';
import { undoToast } from '../../app/toasts';
import { newTaskId, type PlannerTask, type PlannerTasks } from '../../progress/planner-store';
import { normalize } from '../../domain/planner';
import { originTaskKey } from '../../planner/task-drafts';
import { originEntryHref, PLANNER_TASKS_HREF } from '../../app/routes';

const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });

function readOriginDraft() {
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const key = params.get('add');
  const title = params.get('title')?.trim().slice(0, 200);
  return key && /^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(key) && title ? { key, title } : null;
}

/** Lista pessoal de tarefas prioritárias: anotações e etapas próprias. Nunca altera o progresso dos módulos. */
export function TaskList({ face, tasks, update, hideDone, onHideDone }: { face: FaceOf; tasks: PlannerTasks; update: (f: (t: PlannerTasks) => PlannerTasks) => void; hideDone: boolean; onHideDone: (v: boolean) => void }) {
  const [draft, setDraft] = useState(readOriginDraft);
  const [newTitle, setNewTitle] = useState(draft?.title ?? '');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [stepText, setStepText] = useState<Record<string, string>>({});
  const stamp = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const patch = (id: string, f: (t: PlannerTask) => PlannerTask) => update((p) => ({ ...p, tasks: p.tasks.map((t) => (t.id === id ? { ...f(t), updatedAt: stamp() } : t)) }));
  const move = (id: string, d: -1 | 1) => update((p) => {
    const i = p.tasks.findIndex((t) => t.id === id), j = i + d;
    if (i < 0 || j < 0 || j >= p.tasks.length) return p;
    const next = [...p.tasks]; [next[i], next[j]] = [next[j]!, next[i]!];
    return { ...p, tasks: next };
  });
  const taskSort = useSortable('task', (id, to) => update((p) => {
    const task = p.tasks.find((t) => t.id === id);
    return task ? { ...p, tasks: placeNear(p.tasks, task, to) } : p;
  }));
  const stepSort = useSortable('task-step', (id, to) => patch(to.list, (t) => {
    const step = t.steps.find((s) => s.id === id);
    return step ? { ...t, steps: placeNear(t.steps, step, to) } : t;
  }));
  const addManual = () => {
    const title = newTitle.trim();
    if (!title) return;
    const date = stamp();
    update((p) => ({ ...p, tasks: [...p.tasks, {
      id: newTaskId(p.tasks), title, summary: [], species: draft?.key.split('/')[0] ?? null,
      objectiveIds: draft ? [`dex:${draft.key}`] : [], note: '', steps: [], done: false, createdAt: date, updatedAt: date,
    }] }));
    if (draft) cancelDraft();
    setNewTitle('');
  };
  const cancelDraft = () => {
    setDraft(null);
    setNewTitle('');
    window.history.replaceState(window.history.state, '', PLANNER_TASKS_HREF);
  };
  const q = normalize(query);
  const completed = tasks.tasks.filter((t) => t.done).length;
  const shown = tasks.tasks.filter((t) => (!hideDone || !t.done) && (!q || normalize([t.title, t.species ?? '', t.note, ...t.summary, ...t.steps.map((s) => s.text)].join(' ')).includes(q)));
  const toolbar = (
    <div className={row}>
      <TextField aria-label="Título de nova tarefa manual" placeholder="Nova tarefa (sessão personalizada)" value={newTitle} onChange={setNewTitle} autoFocus={!!draft} styles={style({ flexGrow: 1, maxWidth: 420 })} />
      <Button variant="secondary" isDisabled={!newTitle.trim()} onPress={addManual}>Adicionar tarefa</Button>
      {draft && <ActionButton isQuiet onPress={cancelDraft}>Cancelar rascunho</ActionButton>}
    </div>
  );
  if (!tasks.tasks.length) return <div className={col}>{toolbar}<EmptyState art={<RouteTile id="capture-planner" size="L" />} title="Sua lista está vazia">Crie uma tarefa acima ou adicione oportunidades pela aba “Oportunidades”. A ordem da lista é a sua prioridade.</EmptyState></div>;
  return (
    <div className={col}>
    {toolbar}
    <div role="search" aria-label="Buscar na lista pessoal" className={row}>
      <SearchField aria-label="Pesquisar tarefas" placeholder="Pokémon, tarefa ou anotação" value={query} onChange={setQuery} styles={style({ width: { default: 'full', sm: 280 }, maxWidth: 'full' })} />
      <ToggleButton isSelected={hideDone} onChange={onHideDone}>Ocultar concluídas</ToggleButton>
    </div>
    <p role="status" className={muted}>{shown.length} de {tasks.tasks.length} tarefas · {completed} concluídas</p>
    {!shown.length && <EmptyState title="Nenhuma tarefa" onClear={() => { setQuery(''); onHideDone(false); }}>{q ? 'Nada corresponde à busca e aos filtros.' : 'As tarefas concluídas estão ocultas.'}</EmptyState>}
    {taskSort.live}{stepSort.live}
    <ol aria-label="Lista pessoal de tarefas prioritárias" {...taskSort.list('tasks')} className={style({ margin: 0, padding: 0, listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: 8 })}>
      {shown.map((t) => {
        const i = tasks.tasks.indexOf(t);
        const done = t.steps.filter((s) => s.done).length;
        const originKey = originTaskKey(t.species, t.objectiveIds);
        return (
          <li key={t.id} {...taskSort.item(t.id)} className={style({ display: 'flex', alignItems: 'start', gap: 4 })}>
            {shown.length > 1 && <SortHandle sort={taskSort} label={t.title} />}
            <Disclosure isExpanded={open.has(t.id)} onExpandedChange={(b) => setOpen((s) => { const n = new Set(s); if (b) n.add(t.id); else n.delete(t.id); return n; })} styles={style({ flexGrow: 1, minWidth: 0 })}>
              <DisclosureTitle>
                <span className="planner-art">{face(t.species)}<span className={row}>
                  <span>{i + 1}.</span><strong>{t.title}</strong>
                  {t.done && <Badge variant="positive" fillStyle="subtle">Concluída</Badge>}
                  <span className={muted}>{t.steps.length ? `${done}/${t.steps.length} etapas` : 'sem etapas'}</span>
                </span></span>
              </DisclosureTitle>
              <DisclosurePanel>
                <div className={col}>
                  {originKey && <Link href={originEntryHref(originKey)}>Abrir na Origin Living Dex</Link>}
                  {t.summary.length > 0 && <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>{t.summary.map((s) => <li key={s}>{s}</li>)}</ul>}
                  <Checkbox isSelected={t.done} onChange={(v) => patch(t.id, (x) => ({ ...x, done: v }))}>Tarefa concluída (marca só esta lista; não altera os módulos)</Checkbox>
                  <div className={col} role="group" aria-label={`Etapas de ${t.title}`} {...stepSort.list(t.id)}>
                    {t.steps.map((s) => (
                      <div key={s.id} {...stepSort.item(s.id)} className={row}>
                        {t.steps.length > 1 && <SortHandle sort={stepSort} label={s.text} />}
                        <Checkbox isSelected={s.done} onChange={(v) => patch(t.id, (x) => ({ ...x, steps: x.steps.map((y) => (y.id === s.id ? { ...y, done: v } : y)) }))}>{s.text}</Checkbox>
                        <ActionButton isQuiet aria-label={`Remover etapa: ${s.text}`} onPress={() => patch(t.id, (x) => ({ ...x, steps: x.steps.filter((y) => y.id !== s.id) }))}>Remover</ActionButton>
                      </div>
                    ))}
                    <div className={row}>
                      <TextField aria-label="Nova etapa" placeholder="Nova etapa" value={stepText[t.id] ?? ''} onChange={(v) => setStepText((x) => ({ ...x, [t.id]: v }))} styles={style({ flexGrow: 1, maxWidth: 420 })} />
                      <Button variant="secondary" isDisabled={!(stepText[t.id] ?? '').trim()} onPress={() => { const text = (stepText[t.id] ?? '').trim(); patch(t.id, (x) => ({ ...x, steps: [...x.steps, { id: `s${Date.now().toString(36)}${x.steps.length}`, text, done: false }] })); setStepText((x) => ({ ...x, [t.id]: '' })); }}>Adicionar etapa</Button>
                    </div>
                  </div>
                  <TextArea label="Anotações" value={t.note} onChange={(v) => patch(t.id, (x) => ({ ...x, note: v }))} styles={style({ width: 'full', maxWidth: 640 })} />
                  <div className={row}>
                    <ActionButton isDisabled={i === 0} onPress={() => move(t.id, -1)}>Subir prioridade</ActionButton>
                    <ActionButton isDisabled={i === tasks.tasks.length - 1} onPress={() => move(t.id, 1)}>Descer prioridade</ActionButton>
                    <Button variant="negative" fillStyle="outline" onPress={() => {
                      update((p) => ({ ...p, tasks: p.tasks.filter((x) => x.id !== t.id) }));
                      undoToast(`“${t.title}” excluída.`, () => update((p) => (p.tasks.some((x) => x.id === t.id) ? p : { ...p, tasks: [...p.tasks.slice(0, i), t, ...p.tasks.slice(i)] })));
                    }}>Excluir tarefa</Button>
                  </div>
                </div>
              </DisclosurePanel>
            </Disclosure>
          </li>
        );
      })}
    </ol>
    </div>
  );
}
