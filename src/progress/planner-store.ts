import type { PlannerModule, PlannerSort, PlannerGroup } from '../domain/planner';
import { PLANNER_MODULES } from '../domain/planner';

/**
 * Lista pessoal do Capture Planner (Tarefa 013): `settings['planner-tasks']` e preferências em `settings['planner-prefs']`.
 * Classe A (entram nos backups pelo `snapshot`/`replaceAll` existentes, sem novo object store). As tarefas guardam um RESUMO textual da
 * oportunidade: o plano é recalculado a cada execução, mas a lista pessoal persiste. Nunca alteram o progresso dos módulos.
 */
export const PLANNER_TASKS_KEY = 'planner-tasks';
export const PLANNER_PREFS_KEY = 'planner-prefs';

export interface TaskStep { id: string; text: string; done: boolean }
export interface PlannerTask {
  id: string;
  title: string;
  /** Resumo estável da oportunidade no momento da inclusão (texto; sem dados de catálogo copiados em massa). */
  summary: string[];
  species: string | null;
  objectiveIds: string[];
  note: string;
  steps: TaskStep[];
  done: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface PlannerTasks { version: 1; tasks: PlannerTask[] }
export const EMPTY_TASKS: PlannerTasks = { version: 1, tasks: [] };

export interface PlannerPrefs {
  version: 1;
  modules: PlannerModule[];
  /** Incluir objetivos ainda não avaliados (por padrão só pendências confirmadas). */
  includeNotAssessed: boolean;
  sort: PlannerSort;
  group: PlannerGroup;
  /** Oculta tarefas concluídas na lista pessoal. */
  hideDone: boolean;
}
export const DEFAULT_PLANNER_PREFS: PlannerPrefs = { version: 1, modules: [...PLANNER_MODULES], includeNotAssessed: false, sort: 'urgency', group: 'urgency', hideDone: false };

const SORTS = ['urgency', 'objectives', 'specimens', 'chance', 'steps', 'resources'];
const GROUPS = ['game', 'location', 'species', 'objective', 'urgency'];
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);

/** Normaliza o valor lido (backup/IndexedDB antigos ou corrompidos nunca quebram a interface). */
export function normalizePlannerPrefs(raw: unknown): PlannerPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const mods = Array.isArray(r.modules) ? PLANNER_MODULES.filter((m) => (r.modules as unknown[]).includes(m)) : [...PLANNER_MODULES];
  return {
    version: 1, modules: mods, includeNotAssessed: r.includeNotAssessed === true, hideDone: r.hideDone === true,
    sort: SORTS.includes(r.sort as string) ? (r.sort as PlannerSort) : 'urgency', group: GROUPS.includes(r.group as string) ? (r.group as PlannerGroup) : 'urgency',
  };
}

export function normalizeTasks(raw: unknown): PlannerTasks {
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { tasks?: unknown }).tasks) ? (raw as { tasks: unknown[] }).tasks : [];
  const tasks: PlannerTask[] = [];
  const seen = new Set<string>();
  for (const t of list) {
    if (!t || typeof t !== 'object') continue;
    const o = t as Record<string, unknown>;
    const id = str(o.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const steps = Array.isArray(o.steps) ? o.steps.flatMap((s): TaskStep[] => {
      const x = s as Record<string, unknown> | null;
      return x && typeof x.text === 'string' ? [{ id: str(x.id, `s${Math.random().toString(36).slice(2, 8)}`), text: x.text, done: x.done === true }] : [];
    }) : [];
    tasks.push({
      id, title: str(o.title, 'Tarefa'), summary: Array.isArray(o.summary) ? o.summary.filter((x): x is string => typeof x === 'string') : [],
      species: typeof o.species === 'string' ? o.species : null, objectiveIds: Array.isArray(o.objectiveIds) ? o.objectiveIds.filter((x): x is string => typeof x === 'string') : [],
      note: str(o.note), steps, done: o.done === true, createdAt: str(o.createdAt), updatedAt: str(o.updatedAt),
    });
  }
  return { version: 1, tasks };
}

export const newTaskId = (existing: readonly PlannerTask[]) => {
  let n = existing.length + 1;
  while (existing.some((t) => t.id === `task-${n}`)) n++;
  return `task-${n}`;
};
export const makeSteps = (texts: readonly string[]): TaskStep[] => texts.map((text, i) => ({ id: `s${i + 1}`, text, done: false }));
