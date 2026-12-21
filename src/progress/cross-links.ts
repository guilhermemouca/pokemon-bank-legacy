import { suggestionsOf, dismissKey, type Marks, type Pair, type Ref, type Suggestion } from '../domain/cross-links';
import type { ProgressDb } from './db';
import type { ProgressStore } from './store';
import type { ChallengeStore } from './challenge-store';
import type { RegistryStore } from './registry-store';
import { spSpecimenId, type SpecialLinks } from './special-links';
import { subjectOf } from './store';

/** Recusas ("não é o mesmo"): `settings`, classe A (entram nos backups). Sugestões são DERIVADAS e nunca gravadas. */
export const CROSS_LINKS_KEY = 'cross-link-dismissed';
const OBTAINED = new Set(['obtained', 'transferred', 'registration_confirmed']);
const NONE: readonly Suggestion[] = [];

interface Stores { store: ProgressStore; challenges: ChallengeStore; abilityDex: RegistryStore; special: RegistryStore; specialLinks: SpecialLinks }
export interface Loaded { pairs: Pair[]; names: ReadonlyMap<Ref, string> }

export class CrossLinks {
  private pairs: Pair[] = [];
  private names: ReadonlyMap<Ref, string> = new Map();
  private dismissed = new Set<string>();
  private byTarget = new Map<Ref, Suggestion[]>();
  private list: readonly Suggestion[] = NONE;
  private listeners = new Set<() => void>();
  private stale = true;
  private started = false;
  private version = 0;

  /** `loader` traz o catálogo sob demanda, só quando a primeira tela pede sugestões. */
  constructor(private s: Stores, private db: ProgressDb | null, private loader: () => Promise<Loaded>) {
    const changed = () => { if (this.started) this.bump(); };
    for (const src of [s.store, s.challenges, s.abilityDex, s.special]) src.subscribe(changed);
  }
  async load(): Promise<void> {
    const raw = await this.db?.getSetting<unknown>(CROSS_LINKS_KEY);
    this.dismissed = new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []);
    this.bump();
  }
  private bump() { this.stale = true; this.version++; this.listeners.forEach((f) => f()); }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    this.start();
    return () => { this.listeners.delete(fn); };
  };
  private start() {
    if (this.started) return;
    this.started = true;
    this.loader().then((l) => { this.pairs = l.pairs; this.names = l.names; this.bump(); }, () => { this.started = false; });
  }
  getVersion = () => this.version;

  private marks(): Marks {
    const { store, challenges, abilityDex, special } = this.s;
    return {
      special: (id) => special.statusOf(id) === 'registered',
      old: (key) => {
        const g = store.get(key);
        return { obtained: !!g && OBTAINED.has(g.state), origin: g?.obtainedOriginId, shiny: g?.shiny, otKind: g?.otKind };
      },
      hc: (id) => challenges.statusOfTier(id, 1) === 'registered',
      ability: (id) => abilityDex.statusOf(id) === 'registered',
    };
  }
  private compute() {
    if (!this.stale) return;
    this.stale = false;
    const list = suggestionsOf(this.pairs, this.marks(), this.dismissed);
    this.byTarget = new Map();
    for (const x of list) this.byTarget.set(x.target, [...(this.byTarget.get(x.target) ?? []), x]);
    this.list = list;
  }
  all = (): readonly Suggestion[] => { this.compute(); return this.list; };
  of = (target: Ref): readonly Suggestion[] => { this.compute(); return this.byTarget.get(target) ?? NONE; };
  has = (target: Ref): boolean => this.of(target).length > 0;
  nameOf = (ref: Ref) => this.names.get(ref) ?? ref.slice(ref.indexOf(':') + 1);

  private saveDismissed() { return this.db?.setSetting(CROSS_LINKS_KEY, [...this.dismissed].sort()); }
  /** "Não é o mesmo": some a sugestão; devolve como desfazer. */
  dismiss(x: Suggestion): () => void {
    const key = dismissKey(x);
    this.dismissed.add(key); void this.saveDismissed(); this.bump();
    return () => { this.dismissed.delete(key); void this.saveDismissed(); this.bump(); };
  }

  /** Confirmação explícita do usuário: marca SÓ o alvo. Devolve como desfazer, ou a mensagem de erro. */
  confirm(x: Suggestion): { ok: true; undo: () => void } | { ok: false; error: string } {
    const { store, challenges, abilityDex, special, specialLinks } = this.s;
    const id = x.target.slice(x.target.indexOf(':') + 1);
    let undo: () => void;
    if (x.target.startsWith('sp:')) {
      const r = special.set(id, 'registered');
      if (!r.ok) return r;
      undo = () => { special.undo(); };
    } else if (x.target.startsWith('old:')) {
      const r = store.setState(id, 'obtained');
      if (!r.ok) return { ok: false, error: r.errors.join('; ') };
      undo = () => { store.undo(); };
    } else if (x.target.startsWith('hc:')) {
      const r = challenges.setTierStatus(id, 1, 'registered');
      if (!r.ok) return r;
      undo = () => { challenges.registry.undo(); };
    } else {
      const r = abilityDex.set(id, 'registered');
      if (!r.ok) return r;
      undo = () => { abilityDex.undo(); };
    }
    // Mesmo exemplar entre Origin Living Dex e Special: registra também a associação já existente (Tarefa 011).
    const old = [x.target, x.source].find((r) => r.startsWith('old:'))?.slice(4);
    if (old) {
      const g = store.get(old);
      const origin = g?.obtainedOriginId?.startsWith('game:') ? g.obtainedOriginId : undefined;
      const sid = spSpecimenId(old);
      const had = specialLinks.isLinked(x.entry.id, sid);
      specialLinks.link(x.entry.id, { originKey: old, subjectId: subjectOf(old), shiny: g?.shiny, recordedOriginGameId: origin });
      if (!had) { const prev = undo; undo = () => { prev(); specialLinks.unlink(x.entry.id, sid); }; }
    }
    return { ok: true, undo };
  }
}
