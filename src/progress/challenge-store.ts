import { validate } from '../schema/core';
import { goalSchema, personalActionSchema, type Goal, type PersonalAction } from './schema';
import type { ProgressDb } from './db';
import { HC_CONFIG, RegistryStore, hcKey } from './registry-store';
import type { FillStatus } from '../domain/fill';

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
  /** Níveis por desafio: registrado / pendente / não avaliado, via store genérico (Tarefa 009). */
  readonly registry: RegistryStore;
  private actions = new Map<string, PersonalAction>();
  private listeners = new Set<Listener>();
  private queue: Promise<void> = Promise.resolve();
  private version = 0;
  lastError: string | null = null;

  constructor(private db: ProgressDb | null, private now: () => string = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z')) {
    this.registry = new RegistryStore(HC_CONFIG, db, now);
    this.registry.subscribe(() => this.bump());
  }

  async load(): Promise<void> {
    this.actions.clear();
    await this.registry.load();
    if (this.db) {
      for (const a of await this.db.getAll<PersonalAction>('personalActions')) if (validate(personalActionSchema, a).ok) this.actions.set(a.actionId, a);
    }
    this.bump();
  }
  reload = () => this.load();
  flush = async () => { await this.registry.flush(); await this.queue; };

  subscribe = (fn: Listener) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  private bump() { this.version++; this.listeners.forEach((f) => f()); }
  private enqueue(job: () => Promise<void>) {
    this.queue = this.queue.then(job).then(
      () => { if (this.lastError) { this.lastError = null; this.bump(); } },
      (e: unknown) => { this.lastError = e instanceof Error ? e.message : String(e); this.bump(); },
    );
  }

  statusOfTier = (challengeId: string, tier: number): FillStatus => this.registry.statusOf(hcKey(challengeId, tier));
  confirmedTiers(challengeId: string): ReadonlySet<number> {
    const out = new Set<number>();
    for (const k of this.registry.keys()) { const [c, t] = k.split('#'); if (c === challengeId && this.registry.statusOf(k) === 'registered') out.add(Number(t)); }
    return out;
  }
  isConfirmed = (challengeId: string, tier: number) => this.statusOfTier(challengeId, tier) === 'registered';
  confirmedAt(challengeId: string, tier: number) { return this.registry.dateOf(hcKey(challengeId, tier)); }

  /** Definição explícita do estado de um nível (registrado, pendente ou não avaliado). */
  setTierStatus(challengeId: string, tier: number, status: FillStatus): HcResult {
    const r = this.registry.set(hcKey(challengeId, tier), status);
    return r.ok ? r : { ok: false, error: r.error };
  }
  /** Compatível com a Tarefa 008: `false` só remove um registro confirmado (pendências explícitas não são tocadas). */
  setConfirmed(challengeId: string, tier: number, value: boolean): HcResult {
    if (!value && this.statusOfTier(challengeId, tier) !== 'registered') return { ok: true };
    return this.setTierStatus(challengeId, tier, value ? 'registered' : 'unassessed');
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
