import { useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { TextArea } from '@react-spectrum/s2/TextArea';
import { TextField } from '@react-spectrum/s2/TextField';
import { Badge } from '@react-spectrum/s2/Badge';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import type { PlannerTask, PlannerTasks } from '../../progress/planner-store';

const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });

/** Lista pessoal de tarefas prioritárias: anotações e etapas próprias. Nunca altera o progresso dos módulos. */
export function TaskList({ tasks, update }: { tasks: PlannerTasks; update: (f: (t: PlannerTasks) => PlannerTasks) => void }) {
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
  if (!tasks.tasks.length) return <p className={muted}>Sua lista está vazia. Adicione oportunidades pela aba “Oportunidades”. A ordem da lista é a sua prioridade.</p>;
  return (
    <ol aria-label="Lista pessoal de tarefas prioritárias" className={style({ margin: 0, padding: 0, listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: 8 })}>
      {tasks.tasks.map((t, i) => {
        const done = t.steps.filter((s) => s.done).length;
        return (
          <li key={t.id}>
            <Disclosure isExpanded={open.has(t.id)} onExpandedChange={(b) => setOpen((s) => { const n = new Set(s); if (b) n.add(t.id); else n.delete(t.id); return n; })} styles={style({ width: 'full' })}>
              <DisclosureTitle>
                <span className={row}>
                  <span>{i + 1}.</span><strong>{t.title}</strong>
                  {t.done && <Badge variant="positive" fillStyle="subtle">Concluída</Badge>}
                  <span className={muted}>{t.steps.length ? `${done}/${t.steps.length} etapas` : 'sem etapas'}</span>
                </span>
              </DisclosureTitle>
              <DisclosurePanel>
                <div className={col}>
                  {t.summary.length > 0 && <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>{t.summary.map((s) => <li key={s}>{s}</li>)}</ul>}
                  <Checkbox isSelected={t.done} onChange={(v) => patch(t.id, (x) => ({ ...x, done: v }))}>Tarefa concluída (marca só esta lista; não altera os módulos)</Checkbox>
                  <div className={col} role="group" aria-label={`Etapas de ${t.title}`}>
                    {t.steps.map((s) => (
                      <div key={s.id} className={row}>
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
                    <Button variant="negative" fillStyle="outline" onPress={() => update((p) => ({ ...p, tasks: p.tasks.filter((x) => x.id !== t.id) }))}>Excluir tarefa</Button>
                  </div>
                </div>
              </DisclosurePanel>
            </Disclosure>
          </li>
        );
      })}
    </ol>
  );
}
