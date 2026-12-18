import { validate } from '../schema/core';
import { goalSchema, type Goal, type GoalState } from './schema';
import { setDesiredOrigin, transitionGoal } from './rules';
import type { ProgressDb } from './db';

export const MODULE_ID = 'origin-living-dex' as const;
/**
 * Chave do objetivo: `especie` (espécie), `especie/forma` (forma) ou `especie/female` (sexo). Estável e única por objetivo.
 * Objetivos de espécie mantêm os ids da v1 (`species:x`, `goal:old-x`): nenhuma migração de registros é necessária.
 */
export const subjectOf = (key: string) => (key.includes('/') ? `form:${key.replace('/', ':')}` : `species:${key}`);
export const goalIdOf = (key: string) => `goal:old-${key.replace('/', ':')}`;
export const keyOfSubject = (subjectId: string): string | null =>
  subjectId.startsWith('species:') ? subjectId.slice(8) : subjectId.startsWith('form:') && subjectId.split(':').length === 3 ? subjectId.slice(5).replace(':', '/') : null;
const identifierOf = (g: Goal) => keyOfSubject(g.subjectId)!;

export type Result = { ok: true } | { ok: false; errors: string[] };
type Listener = () => void;

/**
 * Objetivos da Origin Living Dex, por espécie. Memória é a fonte de leitura; toda alteração é validada
 * (`goalSchema`) e gravada em fila serial no IndexedDB. Sem IndexedDB, opera só em memória e avisa (`persistent`).
 */
interface EditChange { id: string; before: Goal | undefined; after: Goal | undefined }
interface EditAction { label: string; changes: EditChange[] }
import type { BulkOp } from '../domain/bulk';
export interface SpecimenDeclaration {
  obtainedOriginId?: string; obtainedMarkId?: string; obtainedDate?: string; obtainedNote?: string;
  otKind?: 'own' | 'third-party' | 'event-fixed' | 'unknown'; otName?: string; otProfileId?: string; otAccepted?: boolean;
}
export class ProgressStore {
  private goals = new Map<string, Goal>();
  private all = new Set<Listener>();
  private byKey = new Map<string, Set<Listener>>();
  private queue: Promise<void> = Promise.resolve();
  private version = 0;
  persistent = false;
  /** Último erro de gravação (visível na interface; nunca silencioso). */
  lastError: string | null = null;

  constructor(private db: ProgressDb | null, private now: () => string = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z')) {
    this.persistent = db !== null;
  }

  async load(): Promise<void> {
    if (!this.db) return;
    const rows = await this.db.getAll<Goal>('goals');
    this.goals.clear();
    for (const g of rows) {
      if (g.module === MODULE_ID && keyOfSubject(g.subjectId) !== null && validate(goalSchema, g).ok) this.goals.set(identifierOf(g), g);
    }
    this.bump();
  }

  // ---- leitura (estáveis para useSyncExternalStore)
  get(identifier: string): Goal | undefined { return this.goals.get(identifier); }
  stateOf = (identifier: string): GoalState => this.goals.get(identifier)?.state ?? 'pending';
  getVersion = () => this.version;
  entries(): IterableIterator<[string, Goal]> { return this.goals.entries(); }

  subscribe = (fn: Listener) => { this.all.add(fn); return () => { this.all.delete(fn); }; };
  subscribeKey(identifier: string, fn: Listener) {
    const set = this.byKey.get(identifier) ?? new Set();
    set.add(fn);
    this.byKey.set(identifier, set);
    return () => { set.delete(fn); };
  }

  // ---- escrita
  // ---- histórico (desfazer/refazer): diferenças compactas por objetivo, limitado, só em memória
  private undoStack: EditAction[] = [];
  private redoStack: EditAction[] = [];
  private recording: EditChange[] | null = null;
  private replaying = false;
  static readonly HISTORY_LIMIT = 100;
  canUndo = () => this.undoStack.length > 0;
  canRedo = () => this.redoStack.length > 0;
  /** Rótulos da próxima ação a desfazer/refazer (para a interface). */
  nextUndo = () => this.undoStack[this.undoStack.length - 1]?.label;
  nextRedo = () => this.redoStack[this.redoStack.length - 1]?.label;
  /** Agrupa tudo o que `fn` gravar numa ÚNICA ação reversível. */
  batch<T>(label: string, fn: () => T): T {
    if (this.recording) return fn();
    this.recording = [];
    try { return fn(); } finally {
      const changes = this.recording; this.recording = null;
      if (changes.length) this.record({ label, changes });
    }
  }
  private record(a: EditAction) {
    this.undoStack.push(a);
    if (this.undoStack.length > ProgressStore.HISTORY_LIMIT) this.undoStack.shift();
    this.redoStack = [];
  }
  private replay(a: EditAction, dir: 'undo' | 'redo') {
    this.replaying = true;
    try {
      const list = dir === 'undo' ? [...a.changes].reverse() : a.changes;
      for (const c of list) this.commit(c.id, dir === 'undo' ? c.before : c.after);
    } finally { this.replaying = false; }
  }
  undo(): string | null {
    const a = this.undoStack.pop();
    if (!a) return null;
    this.replay(a, 'undo'); this.redoStack.push(a); this.bump();
    return a.label;
  }
  redo(): string | null {
    const a = this.redoStack.pop();
    if (!a) return null;
    this.replay(a, 'redo'); this.undoStack.push(a); this.bump();
    return a.label;
  }

  private commit(identifier: string, goal: Goal | undefined): Result {
    const before = this.goals.get(identifier);
    if (goal) {
      const v = validate(goalSchema, goal);
      if (!v.ok) return { ok: false, errors: v.issues.map((i) => `${i.path}: ${i.message}`) };
      this.goals.set(identifier, goal);
    } else {
      this.goals.delete(identifier);
    }
    if (!this.replaying) {
      const change = { id: identifier, before, after: goal };
      if (this.recording) this.recording.push(change);
      else this.record({ label: 'Edição', changes: [change] });
    }
    this.bump(identifier);
    this.enqueue(async () => {
      if (!this.db) return;
      if (goal) await this.db.put('goals', goal);
      else await this.db.remove('goals', goalIdOf(identifier));
    });
    return { ok: true };
  }

  private bump(identifier?: string) {
    this.version++;
    if (identifier) this.byKey.get(identifier)?.forEach((f) => f());
    else this.byKey.forEach((s) => s.forEach((f) => f()));
    this.all.forEach((f) => f());
  }

  private enqueue(job: () => Promise<void>) {
    this.queue = this.queue.then(job).then(
      () => { if (this.lastError) { this.lastError = null; this.bump(); } },
      (e: unknown) => { this.lastError = e instanceof Error ? e.message : String(e); this.bump(); },
    );
  }

  /** Resolve quando todas as gravações pendentes terminaram (testes e exportação). */
  flush = () => this.queue;

  private base(identifier: string): Goal {
    return this.goals.get(identifier) ?? {
      id: goalIdOf(identifier), module: MODULE_ID, kind: 'specimen', subjectId: subjectOf(identifier), state: 'pending', updatedAt: this.now(),
    };
  }

  hasGigantamax(key: string): boolean {
    const value = this.get(key)?.gigantamax;
    if (value !== undefined) return value;
    // Preserve both historical records for species with two former slots.
    const variants = key === 'toxtricity' ? ['amped-', 'low-key-'] :
      key === 'urshifu' ? ['single-strike-', 'rapid-strike-'] : [''];
    return variants.some(v => ['obtained','transferred','registration_confirmed'].includes(this.stateOf(key + '/' + v + 'gigantamax-factor')));
  }
  setGigantamax(key: string, enabled: boolean) {
    return this.commit(key, { ...this.base(key), gigantamax: enabled, updatedAt: this.now() });
  }

  private static isEmpty(g: Goal) {
    return g.gigantamax === undefined && g.state === 'pending' && !g.desiredOriginId && !g.obtainedOriginId && !g.shiny && !g.obtainedDate && !g.obtainedNote && !g.obtainedMarkId && !g.otKind && !g.otName && !g.otAccepted;
  }

  /** Origem selecionada (desejada). `undefined` volta à origem preferencial. Não toca estado nem origem obtida (RF-OLD-10). */
  selectOrigin(identifier: string, origin: string | undefined): Result {
    const g = setDesiredOrigin(this.base(identifier), origin, this.now());
    return this.commit(identifier, ProgressStore.isEmpty(g) ? undefined : g);
  }

  /** Muda o estado por ação explícita. Estados com obtenção registram a origem obtida (padrão: a selecionada). */
  setState(identifier: string, next: GoalState, opts: { defaultObtainedOrigin?: string; transferRouteRuleIds?: string[]; transferGameId?: string } = {}): Result {
    const cur = this.base(identifier);
    const obtains = next === 'obtained' || next === 'transferred' || next === 'registration_confirmed';
    const patch: Parameters<typeof transitionGoal>[3] = {};
    if (obtains && !cur.obtainedOriginId && opts.defaultObtainedOrigin && opts.defaultObtainedOrigin !== 'unknown') { patch.obtainedOriginId = opts.defaultObtainedOrigin; patch.obtainedOriginSource = 'auto'; }
    if (next === 'transferred') {
      if (opts.transferRouteRuleIds?.length) patch.transferRouteRuleIds = opts.transferRouteRuleIds;
      if (opts.transferGameId) patch.transferGameId = opts.transferGameId;
    }
    const r = transitionGoal(cur, next, this.now(), patch);
    if (!r.ok) return r;
    const { transferGameId: tg, transferRouteRuleIds: tr, ...rest } = r.goal;
    const g: Goal = next === 'transferred' || next === 'registration_confirmed' ? r.goal : (rest as Goal);
    void tg; void tr;
    return this.commit(identifier, ProgressStore.isEmpty(g) ? undefined : g);
  }

  /** Origem efetivamente obtida, declarada pelo usuário (independente da selecionada). */
  setObtainedOrigin(identifier: string, origin: string | undefined): Result {
    const { obtainedOriginId: _o, ...rest } = this.base(identifier);
    const { obtainedOriginSource: _s, ...rest2 } = rest;
    const g: Goal = { ...rest2, ...(origin ? { obtainedOriginId: origin, obtainedOriginSource: 'declared' as const } : {}), updatedAt: this.now() };
    return this.commit(identifier, ProgressStore.isEmpty(g) ? undefined : g);
  }

  /**
   * Declaração pessoal do exemplar (origem, marca, data, OT). Campos `undefined`/'' removem o valor; os demais campos
   * do objetivo (estado, origem desejada) não são tocados. Não exige rota de obtenção atual nem valida legalidade.
   */
  setSpecimen(identifier: string, d: SpecimenDeclaration): Result {
    const cur = this.base(identifier);
    const g: Record<string, unknown> = { ...cur };
    const put = (k: string, v: unknown) => { if (v === undefined || v === '' || v === false) delete g[k]; else g[k] = v; };
    if ('obtainedOriginId' in d) { put('obtainedOriginId', d.obtainedOriginId); put('obtainedOriginSource', d.obtainedOriginId ? 'declared' : undefined); }
    for (const k of ['obtainedMarkId', 'obtainedDate', 'obtainedNote', 'otKind', 'otName', 'otProfileId', 'otAccepted'] as const) if (k in d) put(k, d[k]);
    g.updatedAt = this.now();
    return this.commit(identifier, ProgressStore.isEmpty(g as Goal) ? undefined : (g as Goal));
  }

  /** Aplica uma operação em massa como UMA ação reversível. Devolve as chaves que falharam na validação (as demais foram aplicadas). */
  applyBulk(op: BulkOp, keys: readonly string[], label: string): string[] {
    const failed: string[] = [];
    this.batch(label, () => {
      for (const k of keys) {
        const r = op.kind === 'state' ? this.setState(k, op.state)
          : op.kind === 'transfer' ? this.setState(k, 'transferred', { transferGameId: op.gameId })
          : op.kind === 'desired' ? this.selectOrigin(k, op.group ?? undefined)
          : op.kind === 'obtained-origin' ? this.setSpecimen(k, { obtainedOriginId: op.origin })
          : this.setSpecimen(k, { otKind: op.otKind, ...(op.otName ? { otName: op.otName } : {}) });
        if (!r.ok) failed.push(k);
      }
    });
    return failed;
  }

  /** Recarrega após restauração de backup. */
  reload = () => { this.undoStack = []; this.redoStack = []; return this.load(); };
}
