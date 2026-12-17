import { validate } from '../schema/core';
import { goalLinkSchema, specimenSchema, type GoalLink, type Specimen } from './schema';
import type { ProgressDb } from './db';

/**
 * Associação explícita exemplar ↔ objetivos do Special Pokémon (Tarefa 011), nos stores EXISTENTES `specimens` e `goalLinks`
 * (já cobertos por backup/restauração; nenhuma migração). O exemplar é uma entrada da Origin Living Dex declarada pelo usuário; um mesmo
 * exemplar pode satisfazer vários objetivos, evitando exigir exemplares adicionais. Nada é associado automaticamente.
 */
export const spGoalId = (entryId: string) => `goal:sp-${entryId}`;
export const spSpecimenId = (originKey: string) => `specimen:sp-${originKey.replace('/', ':')}`;
const isSp = (goalId: string) => goalId.startsWith('goal:sp-');
type Listener = () => void;

export interface SpecimenRef { originKey: string; subjectId: string; shiny?: boolean; recordedOriginGameId?: string; notes?: string }
export type LinkResult = { ok: true } | { ok: false; error: string };

export class SpecialLinks {
  private links: GoalLink[] = [];
  private specimens = new Map<string, Specimen>();
  private listeners = new Set<Listener>();
  private queue: Promise<void> = Promise.resolve();
  private version = 0;
  lastError: string | null = null;

  constructor(private db: ProgressDb | null, private now: () => string = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z')) {}

  async load(): Promise<void> {
    this.links = []; this.specimens.clear();
    if (this.db) {
      for (const l of await this.db.getAll<GoalLink>('goalLinks')) if (isSp(l.goalId) && validate(goalLinkSchema, l).ok) this.links.push(l);
      for (const s of await this.db.getAll<Specimen>('specimens')) if (s.id.startsWith('specimen:sp-') && validate(specimenSchema, s).ok) this.specimens.set(s.id, s);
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

  // ---- leitura
  specimenIdsOf(entryId: string): string[] { return this.links.filter((l) => l.goalId === spGoalId(entryId)).map((l) => l.specimenId).sort(); }
  entryIdsOf(specimenId: string): string[] { return this.links.filter((l) => l.specimenId === specimenId).map((l) => l.goalId.slice(8)).sort(); }
  specimen(id: string): Specimen | undefined { return this.specimens.get(id); }
  isLinked(entryId: string, specimenId: string) { return this.links.some((l) => l.goalId === spGoalId(entryId) && l.specimenId === specimenId); }

  // ---- escrita
  link(entryId: string, ref: SpecimenRef): LinkResult {
    const sid = spSpecimenId(ref.originKey);
    if (this.isLinked(entryId, sid)) return { ok: true };
    const spec: Specimen = {
      id: sid, subjectId: ref.subjectId, ...(ref.shiny !== undefined ? { shiny: ref.shiny } : {}),
      ...(ref.recordedOriginGameId ? { recordedOriginGameId: ref.recordedOriginGameId } : {}), ...(ref.notes ? { notes: ref.notes } : {}),
      createdAt: this.specimens.get(sid)?.createdAt ?? this.now(),
    };
    const link: GoalLink = { specimenId: sid, goalId: spGoalId(entryId), linkedAt: this.now() };
    const a = validate(specimenSchema, spec), b = validate(goalLinkSchema, link);
    if (!a.ok || !b.ok) return { ok: false, error: [...(a.ok ? [] : a.issues), ...(b.ok ? [] : b.issues)].map((i) => `${i.path}: ${i.message}`).join('; ') };
    this.specimens.set(sid, spec);
    this.links.push(link);
    this.enqueue(async () => { if (!this.db) return; await this.db.put('specimens', spec); await this.db.put('goalLinks', link); });
    this.bump();
    return { ok: true };
  }

  /** Remove a associação; o registro do exemplar só é apagado se ficar sem nenhum vínculo (nunca toca exemplares de outros módulos). */
  unlink(entryId: string, specimenId: string): boolean {
    const i = this.links.findIndex((l) => l.goalId === spGoalId(entryId) && l.specimenId === specimenId);
    if (i < 0) return false;
    this.links.splice(i, 1);
    const orphan = !this.links.some((l) => l.specimenId === specimenId);
    if (orphan) this.specimens.delete(specimenId);
    this.enqueue(async () => {
      if (!this.db) return;
      await this.db.remove('goalLinks', [specimenId, spGoalId(entryId)]);
      if (orphan) await this.db.remove('specimens', specimenId);
    });
    this.bump();
    return true;
  }
  /** Depois de desassociar: o objetivo ficou sem exemplares? (a interface oferece reverter a marcação; nunca reverte sozinha). */
  isOrphanEntry(entryId: string) { return this.specimenIdsOf(entryId).length === 0; }
}
