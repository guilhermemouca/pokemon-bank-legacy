import { validate } from '../schema/core';
import { goalSchema, personalActionSchema, type Goal, type PersonalAction } from './schema';
import type { ProgressDb } from './db';

export const HC_MODULE = 'home-challenges' as const;
const slugOf = (challengeId: string) => challengeId.slice(challengeId.indexOf(':') + 1);
export const tierGoalId = (challengeId: string, tier: number) => `goal:hc-${slugOf(challengeId)}-t${tier}`;
export const actionRecordId = (actionId: string) => `personalaction:${slugOf(actionId)}`;

type Listener = () => void;
export type HcResult = { ok: true } | { ok: false; error: string };

/**
 * Conclusões CONFIRMADAS pelo usuário no HOME (por desafio e nível) e ações pessoais (ex.: transferência do Bank).
 * Armazenadas nos stores existentes `goals` (módulo `home-challenges`, kind `achievement`, estado `registration_confirmed`) e
 * `personalActions`, portanto já incluídas nos backups. Confirmar nunca altera a Living Dex; a Living Dex nunca confirma.
 */
export class ChallengeStore {
  private tiers = new Map<string, Goal>();
  private actions = new Map<string, PersonalAction>();
  private listeners = new Set<Listener>();
  private queue: Promise<void> = Promise.resolve();
  private version = 0;
  lastError: string | null = null;

  constructor(private db: ProgressDb | null, private now: () => string = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z')) {}

  async load(): Promise<void> {
    this.tiers.clear(); this.actions.clear();
    if (this.db) {
      for (const g of await this.db.getAll<Goal>('goals')) {
        if (g.module === HC_MODULE && g.kind === 'achievement' && g.tier && validate(goalSchema, g).ok) this.tiers.set(g.id, g);
      }
      for (const a of await this.db.getAll<PersonalAction>('personalActions')) if (validate(personalActionSchema, a).ok) this.actions.set(a.actionId, a);
    }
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

  confirmedTiers(challengeId: string): ReadonlySet<number> {
    const out = new Set<number>();
    for (const g of this.tiers.values()) if (g.subjectId === challengeId && g.tier) out.add(g.tier);
    return out;
  }
  isConfirmed = (challengeId: string, tier: number) => this.tiers.has(tierGoalId(challengeId, tier));
  confirmedAt(challengeId: string, tier: number) { return this.tiers.get(tierGoalId(challengeId, tier))?.obtainedDate; }

  setConfirmed(challengeId: string, tier: number, value: boolean): HcResult {
    const id = tierGoalId(challengeId, tier);
    if (!value) {
      if (this.tiers.delete(id)) { this.enqueue(async () => { await this.db?.remove('goals', id); }); this.bump(); }
      return { ok: true };
    }
    const at = this.now();
    const goal: Goal = { id, module: HC_MODULE, kind: 'achievement', subjectId: challengeId, state: 'registration_confirmed', tier, obtainedDate: at.slice(0, 10), updatedAt: at };
    const v = validate(goalSchema, goal);
    if (!v.ok) return { ok: false, error: v.issues.map((i) => `${i.path}: ${i.message}`).join('; ') };
    this.tiers.set(id, goal);
    this.enqueue(async () => { await this.db?.put('goals', goal); });
    this.bump();
    return { ok: true };
  }

  // ---- ações pessoais (distintas de registro e de conclusão)
  personalActions(): readonly PersonalAction[] { return [...this.actions.values()]; }
  isActionDone = (actionId: string) => this.actions.has(actionId);
  setActionDone(actionId: string, value: boolean): HcResult {
    if (!value) {
      const cur = this.actions.get(actionId);
      if (cur) { this.actions.delete(actionId); this.enqueue(async () => { await this.db?.remove('personalActions', cur.id); }); this.bump(); }
      return { ok: true };
    }
    if (this.actions.has(actionId)) return { ok: true };
    const rec: PersonalAction = { id: actionRecordId(actionId), actionId, doneAt: this.now() };
    const v = validate(personalActionSchema, rec);
    if (!v.ok) return { ok: false, error: v.issues.map((i) => i.message).join('; ') };
    this.actions.set(actionId, rec);
    this.enqueue(async () => { await this.db?.put('personalActions', rec); });
    this.bump();
    return { ok: true };
  }
}
