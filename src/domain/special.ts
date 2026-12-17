import type { SpAcquisition, SpBank, SpCatalog, SpCategory, SpEntry, SpKind, SpStatus } from '../catalog/sp';
import type { FillItem, FillStatus } from './fill';

/**
 * Lógica PURA do Special Pokémon (Tarefa 011). Nada aqui lê o DOM, o IndexedDB ou a rede.
 * Princípios: (1) existir na PokéAPI não prova armazenabilidade; (2) método encerrado não impede registrar exemplar já obtido;
 * (3) alternativa anunciada nunca vira "disponível" por si só nem substitui a origem histórica; (4) OT próprio nunca é requisito universal.
 */
export const BANK_DEADLINE = '2027-02-26T03:00:00Z';

export const KIND_LABEL: Record<SpKind, string> = {
  physical: 'Exemplar físico armazenável no HOME', 'registration-only': 'Registro na Pokédex (sem exemplar físico)', 'temporary-form': 'Forma temporária (não armazenável)',
};
export const ACQUISITION_LABEL: Record<SpAcquisition, string> = {
  'historical-distribution': 'Distribuído historicamente', 'still-obtainable': 'Ainda obtenível', 'trade-dependent': 'Depende de troca',
  'announced-alternative': 'Alternativa futura anunciada', theoretical: 'Possibilidade teórica não demonstrada',
};
export const STATUS_LABEL_SP: Record<SpStatus, string> = { available: 'Disponível', ended: 'Encerrado', announced: 'Anunciado', unverified: 'Não verificado' };
export const BANK_LABEL: Record<SpBank, string> = { required: 'Exige o Bank', optional: 'Bank opcional', none: 'Sem o Bank', unknown: 'Bank desconhecido' };

/** Grupos mutuamente exclusivos, na ordem de precedência: não verificado > registro exclusivo da Pokédex > opcional > principal. */
export type SpGroup = 'core' | 'optional' | 'dex-only' | 'unverified';
export const GROUP_LABEL: Record<SpGroup, string> = { core: 'Principais', optional: 'Opcionais', 'dex-only': 'Registro exclusivo da Pokédex', unverified: 'Não verificados' };

export function groupOf(e: SpEntry): SpGroup {
  if (e.verification === 'unverified') return 'unverified';
  if (e.kind === 'registration-only') return 'dex-only';
  if (e.optional) return 'optional';
  return 'core';
}
/** Elegível ao denominador e às operações em massa: verificado, armazenável/registrável e não opcional. Formas temporárias nunca. */
export const isEligible = (e: SpEntry): boolean => e.verification === 'verified' && e.kind !== 'temporary-form' && !e.optional;
/** Pode receber marcação individual (inclui opcionais); não verificados e formas temporárias, não. */
export const isMarkable = (e: SpEntry): boolean => e.verification === 'verified' && e.kind !== 'temporary-form';

// ---------------------------------------------------------------- disponibilidade temporal
export interface EffectiveAvailability {
  status: SpStatus;
  /** Rótulo curto do motivo da derivação (para UI e testes). */
  reason: 'catalog' | 'window-closed' | 'announced-not-open' | 'announced-opened-unverified';
  /** Método depende do Bank e o prazo já passou: novos exemplares não podem mais chegar ao HOME por ele (exemplares já registrados permanecem válidos). */
  bankClosed: boolean;
}
/** Disponibilidade na data `now` (ISO). Determinística; nunca promove `announced` a `available`. */
export function availabilityAt(e: SpEntry, now: string): EffectiveAvailability {
  const bankClosed = e.bank === 'required' && now >= BANK_DEADLINE;
  const a = e.availability;
  if (a.status === 'announced') {
    const day = now.slice(0, 10);
    if (a.opensOn && day >= a.opensOn) return { status: 'unverified', reason: 'announced-opened-unverified', bankClosed };
    return { status: 'announced', reason: 'announced-not-open', bankClosed };
  }
  if (a.status === 'available' && a.closesAt && now >= a.closesAt) return { status: 'ended', reason: 'window-closed', bankClosed };
  return { status: a.status, reason: 'catalog', bankClosed };
}

/** Dias inteiros até o fim do Bank (negativo depois). */
export const daysToBankEnd = (now: string): number => Math.ceil((Date.parse(BANK_DEADLINE) - Date.parse(now)) / 86_400_000);

/**
 * Urgência: menor = mais urgente. Objetivos que dependem do Bank vêm primeiro; entre eles, os ainda alcançáveis antes do prazo.
 * Alternativas anunciadas, opcionais e não verificados vão para o fim. Depois do prazo, o Bank deixa de ser fator.
 */
export function urgencyOf(e: SpEntry, now: string): number {
  const av = availabilityAt(e, now);
  const g = groupOf(e);
  let r = e.bank === 'required' ? (av.bankClosed ? 3 : 0) : e.bank === 'optional' ? 1 : e.bank === 'unknown' ? 2 : 3;
  if (av.status === 'announced') r += 10;
  if (g === 'optional') r += 20;
  if (g === 'unverified') r += 30;
  return r;
}

// ---------------------------------------------------------------- OT
export type OtCheck = 'ok' | 'mismatch' | 'unknown';
export interface SpecimenOt { otKind?: 'own' | 'third-party' | 'event-fixed' | 'unknown'; otName?: string; otAccepted?: boolean }
/**
 * Compatibilidade de OT do exemplar com o objetivo. `any`: sempre ok (nunca exige OT próprio). `fixed`: o OT característico deve ser
 * preservado; OT próprio/terceiro divergente é `mismatch` (a menos que o usuário tenha aceitado a exceção); desconhecido ⇒ `unknown`.
 */
export function checkOt(e: SpEntry, s: SpecimenOt): OtCheck {
  if (e.ot.policy !== 'fixed') return 'ok';
  if (s.otAccepted) return 'ok';
  if (!s.otKind || s.otKind === 'unknown') return 'unknown';
  if (s.otKind === 'event-fixed') return !e.ot.name || !s.otName || s.otName === e.ot.name ? 'ok' : 'mismatch';
  return 'mismatch';
}

// ---------------------------------------------------------------- associação exemplar ↔ objetivos
export interface SpecimenFacts {
  dex?: number; shiny?: boolean; originGameId?: string; ball?: string; ot?: SpecimenOt;
}
export type Criterion = 'match' | 'mismatch' | 'unknown';
export interface MatchResult { entryId: string; verdict: 'candidate' | 'incompatible'; species: Criterion; shiny: Criterion; origin: Criterion; ot: OtCheck; missing: string[] }

const tri = (cond: boolean | undefined): Criterion => (cond === undefined ? 'unknown' : cond ? 'match' : 'mismatch');
/**
 * Avalia se um exemplar DECLARADO pode satisfazer um objetivo. Só considera candidato quando a espécie confere e nenhum critério verificável
 * diverge; critérios desconhecidos aparecem em `missing` (o usuário confirma). Um Pokémon comum nunca é contado automaticamente: a associação é sempre
 * uma ação explícita; esta função só sugere.
 */
export function matchSpecimen(e: SpEntry, s: SpecimenFacts): MatchResult {
  const species = e.dex === undefined ? 'unknown' : tri(s.dex === undefined ? undefined : s.dex === e.dex);
  const shiny = e.requires.shiny ? tri(s.shiny === undefined ? undefined : s.shiny) : 'match';
  const wanted = e.requires.originGameIds ?? [];
  const origin: Criterion = wanted.length === 0 ? 'match' : tri(s.originGameId === undefined ? undefined : wanted.includes(s.originGameId));
  const ot = s.ot ? checkOt(e, s.ot) : e.ot.policy === 'fixed' ? 'unknown' : 'ok';
  const missing: string[] = [];
  if (species === 'unknown') missing.push('espécie');
  if (shiny === 'unknown') missing.push('shiny');
  if (origin === 'unknown') missing.push('origem');
  if (ot === 'unknown') missing.push('OT');
  if (e.requires.ball) missing.push(`Poké Ball (${e.requires.ball})`);
  if (e.requires.level) missing.push(`nível (${e.requires.level})`);
  if (e.requires.ribbon) missing.push(`fita (${e.requires.ribbon})`);
  if (e.requires.nature) missing.push(`natureza (${e.requires.nature})`);
  if (e.requires.ability) missing.push(`habilidade (${e.requires.ability})`);
  if (e.requires.name) missing.push('apelido');
  const incompatible = !isMarkable(e) || species === 'mismatch' || shiny === 'mismatch' || origin === 'mismatch' || ot === 'mismatch' || e.kind === 'registration-only';
  return { entryId: e.id, verdict: incompatible ? 'incompatible' : 'candidate', species, shiny, origin, ot, missing };
}
/** Objetivos que um exemplar pode satisfazer (candidatos), do mais específico ao mais genérico. Registros da Pokédex nunca são satisfeitos por exemplar. */
export function candidatesFor(entries: readonly SpEntry[], s: SpecimenFacts): MatchResult[] {
  return entries.map((e) => matchSpecimen(e, s)).filter((m) => m.verdict === 'candidate' && m.species === 'match')
    .sort((a, b) => a.missing.length - b.missing.length || a.entryId.localeCompare(b.entryId));
}

// ---------------------------------------------------------------- filtros, ordenação, progresso
export type SpSort = 'urgency' | 'name' | 'generation';
export interface SpFilters {
  query: string; dex: number | null; game: string | null; generation: number | null; category: SpCategory | null; availability: SpStatus | null;
  bank: SpBank | null; group: SpGroup | null; kind: SpKind | null; status: FillStatus | null; sort: SpSort;
}
export const NO_SP_FILTERS: SpFilters = { query: '', dex: null, game: null, generation: null, category: null, availability: null, bank: null, group: null, kind: null, status: null, sort: 'urgency' };

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export interface SpFilterCtx { now: string; statusOf: (id: string) => FillStatus; enabled: ReadonlySet<string>; onlyMissing: boolean; speciesName?: (dex: number) => string | undefined }

export function filterEntries(entries: readonly SpEntry[], f: SpFilters, ctx: SpFilterCtx): SpEntry[] {
  const q = norm(f.query.trim());
  const out = entries.filter((e) => {
    if (!ctx.enabled.has(e.category)) return false;
    if (q) {
      const hay = norm(`${e.name} ${e.dex ? ctx.speciesName?.(e.dex) ?? '' : ''} ${e.games.join(' ')} ${e.form ?? ''}`);
      if (!hay.includes(q)) return false;
    }
    if (f.dex !== null && e.dex !== f.dex) return false;
    if (f.game && !e.games.includes(f.game)) return false;
    if (f.generation !== null && e.generation !== f.generation) return false;
    if (f.category && e.category !== f.category) return false;
    if (f.availability && availabilityAt(e, ctx.now).status !== f.availability) return false;
    if (f.bank && e.bank !== f.bank) return false;
    if (f.group && groupOf(e) !== f.group) return false;
    if (f.kind && e.kind !== f.kind) return false;
    const st = ctx.statusOf(e.id);
    if (f.status && st !== f.status) return false;
    if (ctx.onlyMissing && st === 'registered') return false;
    return true;
  });
  const cmpName = (a: SpEntry, b: SpEntry) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id);
  return out.sort(f.sort === 'name' ? cmpName
    : f.sort === 'generation' ? (a, b) => (a.generation ?? 99) - (b.generation ?? 99) || cmpName(a, b)
      : (a, b) => urgencyOf(a, ctx.now) - urgencyOf(b, ctx.now) || cmpName(a, b));
}

export const fillItemsOf = (entries: readonly SpEntry[], statusOf: (id: string) => FillStatus, enabled: ReadonlySet<string>): FillItem[] =>
  entries.filter((e) => enabled.has(e.category)).map((e) => ({ key: e.id, status: statusOf(e.id), eligible: isEligible(e) }));

export interface CategoryProgress { category: SpCategory; total: number; eligible: number; registered: number; pending: number; unassessed: number; optionalRegistered: number }
/** Progresso por categoria: denominador = elegíveis; opcionais e não verificados à parte. */
export function progressByCategory(entries: readonly SpEntry[], statusOf: (id: string) => FillStatus, categories: readonly SpCategory[]): CategoryProgress[] {
  return categories.map((category) => {
    const p: CategoryProgress = { category, total: 0, eligible: 0, registered: 0, pending: 0, unassessed: 0, optionalRegistered: 0 };
    for (const e of entries) {
      if (e.category !== category) continue;
      p.total++;
      const st = statusOf(e.id);
      if (isEligible(e)) { p.eligible++; p[st]++; } else if (st === 'registered') p.optionalRegistered++;
    }
    return p;
  });
}

export { DEFAULT_SPECIAL_PREFS, SPECIAL_PREFS_KEY, normalizeSpecialPrefs, toggleCategory, type SpecialPrefs } from '../progress/special-prefs';
import type { SpecialPrefs } from '../progress/special-prefs';
export const enabledCategories = (cat: Pick<SpCatalog, 'categories'>, p: SpecialPrefs): Set<string> => new Set(cat.categories.map((c) => c.id).filter((id) => !p.disabledCategories.includes(id)));

