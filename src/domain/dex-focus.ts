import type { GoalState } from '../progress/schema';
import type { BoxEntry } from './boxes';
import type { FamilyIndex } from './families';
import { ORIGIN_GROUPS, groupOf } from './origin-equivalence';

/** Recortes prontos da coleção: cada um responde “o que dá para fazer agora?”. Não mudam a posição nem o progresso de ninguém. */
export type FocusId = 'evolve' | 'bank' | 'home' | 'sex' | 'forms';
export const FOCUS: readonly { id: FocusId; label: string; hint: string }[] = [
  { id: 'evolve', label: 'Falta evoluir', hint: 'Faltam e você já tem a pré-evolução' },
  { id: 'bank', label: 'Passa pelo Bank', hint: 'Ainda não estão no HOME e a origem depende do Pokémon Bank' },
  { id: 'home', label: 'Levar ao HOME', hint: 'Obtidos que ainda não foram registrados no HOME' },
  { id: 'sex', label: 'Diferença de sexo', hint: 'Faltam e o macho e a fêmea ocupam posições separadas' },
  { id: 'forms', label: 'Formas', hint: 'Formas regionais, alternativas e coleções que faltam' },
];
export const isFocus = (id: unknown): id is FocusId => FOCUS.some((f) => f.id === id);

/** Jogos de GBA, DS, 3DS e Virtual Console só chegam ao HOME pelo Bank. Cartuchos de Game Boy não têm rota; os de Switch vão direto. */
export function needsBank(origin: string | null | undefined): boolean {
  if (!origin) return false;
  const g = groupOf(origin);
  return g.kind !== 'service' && g.generation !== null && g.platform !== 'Nintendo Switch' && !g.platform.startsWith('Game Boy Color') && g.platform !== 'Game Boy' && g.generation <= 7;
}

export interface FocusContext {
  state: (key: string) => GoalState;
  /** Origem que vale para a transferência: a obtida, quando declarada; senão, a desejada. */
  origin: (key: string) => string | null;
  families: FamilyIndex;
  /** Chaves de espécies com uma entrada própria para a fêmea. */
  paired: ReadonlySet<string>;
}
const has = (s: GoalState) => s === 'obtained' || s === 'transferred' || s === 'registration_confirmed';

export function inFocus(id: FocusId, e: BoxEntry, c: FocusContext): boolean {
  const s = c.state(e.key);
  if (id === 'home') return s === 'obtained';
  if (id === 'bank') return s !== 'transferred' && s !== 'registration_confirmed' && needsBank(c.origin(e.key));
  if (has(s)) return false;
  if (id === 'sex') return e.kind === 'female' || c.paired.has(e.key);
  if (id === 'forms') return e.kind === 'form';
  const from = c.families.byKey.get(e.key)?.members.find((m) => m.entry.key === e.key)?.from;
  return !!from && has(c.state(from));
}
export const pairedKeys = (entries: readonly BoxEntry[]) => new Set(entries.filter((e) => e.kind === 'female').map((e) => e.speciesIdentifier));

export interface OriginTally { id: string; label: string; missing: number; total: number; bank: boolean }
/** Faltantes por grupo de origem: os que dependem do Bank primeiro e, entre eles, quem tem mais a fazer. */
export function tallyOrigins(entries: readonly BoxEntry[], origin: (key: string) => string | null, missing: (key: string) => boolean): OriginTally[] {
  const out = new Map<string, OriginTally>();
  for (const e of entries) {
    const o = origin(e.key);
    if (!o) continue;
    const g = groupOf(o);
    const t = out.get(g.id) ?? { id: g.id, label: g.label, missing: 0, total: 0, bank: needsBank(g.id) };
    t.total++;
    if (missing(e.key)) t.missing++;
    out.set(g.id, t);
  }
  const order = new Map(ORIGIN_GROUPS.map((g, i) => [g.id, i]));
  return [...out.values()].sort((a, b) => Number(b.bank) - Number(a.bank) || b.missing - a.missing || (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
}
/** Quantos por dia para terminar antes do prazo, arredondado para cima; `null` sem prazo ou sem pendências. */
export const pacePerDay = (left: number, msLeft: number) => (left > 0 && msLeft > 0 ? Math.ceil(left / Math.max(1, Math.floor(msLeft / 86_400_000))) : null);
