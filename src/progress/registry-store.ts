import { localDay } from '../domain/local-date';
import { validate } from '../schema/core';
import { goalSchema, type Goal } from './schema';
import type { GoalKind } from '../catalog/schema';
import type { ProgressDb } from './db';
import type { FillChange, FillStatus } from '../domain/fill';

/**
 * Store genérico de registros confirmados por item (Tarefa 009), reutilizado por Move Dex, HOME Challenges (por nível) e Ability Dex.
 * Persiste nos stores EXISTENTES: `goals` (estado `registration_confirmed` = registrado; `pending` = falta confirmada; ausente = não avaliado).
 * Não há novo object store ⇒ backups e restaurações já o cobrem. Desfazer/refazer reutiliza o padrão do ProgressStore (diferenças por item).
 */
export interface RegistryConfig {
  module: Goal['module'];
  kind: GoalKind;
  /** Módulos com mais de um tipo de objetivo (ex.: Special Pokémon): tipo por chave; o padrão é `kind`. */
  kindOf?(key: string): GoalKind;
  /** `key` → id do goal persistido. */
  goalId(key: string): string;
  subjectOf(key: string): string;
  tierOf?(key: string): number | undefined;
  /** Goal persistido → chave (null = não pertence a este registro). */
  keyOf(goal: Goal): string | null;
}
type Listener = () => void;
interface Change { key: string; before: Goal | undefined; after: Goal | undefined }
interface Action { label: string; changes: Change[] }
export type RegistryResult = { ok: true } | { ok: false; error: string };

export class RegistryStore {
  private items = new Map<string, Goal>();
  private listeners = new Set<Listener>();
  private queue: Promise<void> = Promise.resolve();
  private version = 0;
  private undoStack: Action[] = [];
  private redoStack: Action[] = [];
  private recording: Change[] | null = null;
  static readonly HISTORY_LIMIT = 100;
  lastError: string | null = null;

  constructor(private cfg: RegistryConfig, private db: ProgressDb | null, private now: () => string = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z')) {}

  async load(): Promise<void> {
    this.items.clear();
    if (this.db) {
      for (const g of await this.db.getAll<Goal>('goals')) {
        if (g.module !== this.cfg.module || (this.cfg.kindOf ? false : g.kind !== this.cfg.kind) || !validate(goalSchema, g).ok) continue;
        const k = this.cfg.keyOf(g);
        if (k !== null && (g.state === 'registration_confirmed' || g.state === 'pending')) this.items.set(k, g);
      }
    }
    this.undoStack = []; this.redoStack = [];
    this.bump();
  }
  reload = () => this.load();
  flush = () => this.queue;

  subscribe = (fn: Listener) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  private bump() { this.version++; this.listeners.forEach((f) => f()); }
  private enqueue(job: () => Promise<void>) {
    this.queue = this.queue.then(job).then(
      () => { if (this.lastError) { this.lastError = null; this.bump(); } },
      (e: unknown) => { this.lastError = e instanceof Error ? e.message : String(e); this.bump(); },
    );
  }

  // ---- leitura
  statusOf = (key: string): FillStatus => {
    const g = this.items.get(key);
    return !g ? 'unassessed' : g.state === 'registration_confirmed' ? 'registered' : 'pending';
  };
  dateOf(key: string) { return this.items.get(key)?.obtainedDate; }
  keys(): IterableIterator<string> { return this.items.keys(); }

  // ---- escrita (cada chamada isolada é uma ação reversível; `batch` agrupa várias)
  canUndo = () => this.undoStack.length > 0;
  canRedo = () => this.redoStack.length > 0;
  /** Rótulos da próxima ação a desfazer/refazer (para a interface). */
  nextUndo = () => this.undoStack[this.undoStack.length - 1]?.label;
  nextRedo = () => this.redoStack[this.redoStack.length - 1]?.label;

  batch<T>(label: string, fn: () => T): T {
    if (this.recording) return fn();
    this.recording = [];
    try { return fn(); } finally {
      const changes = this.recording; this.recording = null;
      if (changes.length) this.record({ label, changes });
    }
  }
  private record(a: Action) {
    this.undoStack.push(a);
    if (this.undoStack.length > RegistryStore.HISTORY_LIMIT) this.undoStack.shift();
    this.redoStack = [];
  }
  private put(key: string, goal: Goal | undefined, track: boolean) {
    const before = this.items.get(key);
    if (goal) this.items.set(key, goal); else this.items.delete(key);
    if (track) {
      const c = { key, before, after: goal };
      if (this.recording) this.recording.push(c); else this.record({ label: 'Marcação', changes: [c] });
    }
    const id = this.cfg.goalId(key);
    this.enqueue(async () => { if (!this.db) return; if (goal) await this.db.put('goals', goal); else await this.db.remove('goals', id); });
  }
  private build(key: string, status: Exclude<FillStatus, 'unassessed'>): Goal {
    const at = this.now();
    const tier = this.cfg.tierOf?.(key);
    return {
      id: this.cfg.goalId(key), module: this.cfg.module, kind: this.cfg.kindOf?.(key) ?? this.cfg.kind, subjectId: this.cfg.subjectOf(key),
      state: status === 'registered' ? 'registration_confirmed' : 'pending',
      ...(tier !== undefined ? { tier } : {}), ...(status === 'registered' ? { obtainedDate: localDay(at) } : {}), updatedAt: at,
    };
  }
  set(key: string, status: FillStatus): RegistryResult {
    if (this.statusOf(key) === status) return { ok: true };
    if (status === 'unassessed') { this.put(key, undefined, true); this.bump(); return { ok: true }; }
    const g = this.build(key, status);
    const v = validate(goalSchema, g);
    if (!v.ok) return { ok: false, error: v.issues.map((i) => `${i.path}: ${i.message}`).join('; ') };
    this.put(key, g, true);
    this.bump();
    return { ok: true };
  }
  /** Aplica um plano de preenchimento como UMA ação reversível. Devolve as chaves que falharam na validação. */
  applyChanges(label: string, changes: readonly FillChange[]): string[] {
    const failed: string[] = [];
    this.batch(label, () => { for (const c of changes) { const r = this.set(c.key, c.to); if (!r.ok) failed.push(c.key); } });
    return failed;
  }

  private replay(a: Action, dir: 'undo' | 'redo') {
    for (const c of dir === 'undo' ? [...a.changes].reverse() : a.changes) this.put(c.key, dir === 'undo' ? c.before : c.after, false);
    this.bump();
  }
  undo(): string | null { const a = this.undoStack.pop(); if (!a) return null; this.replay(a, 'undo'); this.redoStack.push(a); return a.label; }
  redo(): string | null { const a = this.redoStack.pop(); if (!a) return null; this.replay(a, 'redo'); this.undoStack.push(a); return a.label; }
}

// ---------------------------------------------------------------- configurações por módulo
const slugOf = (id: string) => id.slice(id.indexOf(':') + 1);
/** Slug seguro para ids (colapsa separadores repetidos; ex.: `breakneck-blitz--physical`). */
export const moveSlug = (identifier: string) => identifier.replace(/-{2,}/g, '-');

export const MOVE_DEX_CONFIG: RegistryConfig = {
  module: 'move-dex', kind: 'registration',
  goalId: (k) => `goal:md-${k}`,
  subjectOf: (k) => `move:${k}`,
  keyOf: (g) => (g.id.startsWith('goal:md-') && g.subjectId.startsWith('move:') ? g.subjectId.slice(5) : null),
};
/** Chave do nível de um desafio: `challenge:x#2`. */
export const hcKey = (challengeId: string, tier: number) => `${challengeId}#${tier}`;
export const HC_CONFIG: RegistryConfig = {
  module: 'home-challenges', kind: 'achievement',
  goalId: (k) => { const [c, t] = k.split('#'); return `goal:hc-${slugOf(c!)}-t${t}`; },
  subjectOf: (k) => k.split('#')[0]!,
  tierOf: (k) => Number(k.split('#')[1]),
  keyOf: (g) => (g.tier ? `${g.subjectId}#${g.tier}` : null),
};
/** Reservado: a Ability Dex reutilizará este mesmo store com este molde (não implementada nesta tarefa). */
export const ABILITY_DEX_CONFIG: RegistryConfig = {
  module: 'ability-dex', kind: 'registration',
  goalId: (k) => `goal:ab-${k}`,
  subjectOf: (k) => `ability:${k}`,
  keyOf: (g) => (g.id.startsWith('goal:ab-') && g.subjectId.startsWith('ability:') ? g.subjectId.slice(8) : null),
};

/**
 * Special Pokémon (Tarefa 011): chave = id do objetivo (`catalog/sp`). Registros exclusivos da Pokédex (sem exemplar físico) têm ids `dex-shiny-*`
 * e viram goals `registration`; os demais, `specimen`. O catálogo é carregado sob demanda, então o tipo é derivado do prefixo (invariante testada).
 */
export const SPECIAL_REGISTRATION_PREFIX = 'dex-shiny-';
export const SPECIAL_CONFIG: RegistryConfig = {
  module: 'special-pokemon', kind: 'specimen',
  kindOf: (k) => (k.startsWith(SPECIAL_REGISTRATION_PREFIX) ? 'registration' : 'specimen'),
  goalId: (k) => `goal:sp-${k}`,
  subjectOf: (k) => `special:${k}`,
  keyOf: (g) => (g.id.startsWith('goal:sp-') && g.subjectId.startsWith('special:') ? g.subjectId.slice(8) : null),
};
