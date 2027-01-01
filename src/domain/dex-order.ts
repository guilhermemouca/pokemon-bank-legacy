import type { BoxEntry, BoxLayout } from './boxes';
import { primaryLocation } from './boxes';
import { GOAL_STATE_ORDER } from '../data/origins-view';
import type { GoalState } from '../progress/schema';
import { groupOf, ORIGIN_GROUPS } from './origin-equivalence';

export interface OrderContext { layout: BoxLayout; state: (key: string) => GoalState; desired: (key: string) => string | null; obtained: (key: string) => string | null }
export interface DexSort { column: string; direction: 'ascending' | 'descending' }

const rank = new Map(ORIGIN_GROUPS.map((g, i) => [g.id, i]));
const originRank = (o: string | null) => (o ? rank.get(groupOf(o).id) ?? 98 : 99);
/** Ordem da lista por coluna. Empates mantêm a ordem das caixas (a ordenação é estável). */
export function sortEntries(entries: readonly BoxEntry[], sort: DexSort | null, c: OrderContext): BoxEntry[] {
  if (!sort) return [...entries];
  const place = (e: BoxEntry) => { const l = primaryLocation(c.layout, e.key); return l ? l.boxIndex * 100 + l.slot : Infinity; };
  const value: Record<string, (e: BoxEntry) => number | string> = {
    name: (e) => e.label, form: (e) => (e.kind === 'female' ? 'female' : e.formKey), box: place, state: (e) => GOAL_STATE_ORDER.indexOf(c.state(e.key)),
    desired: (e) => originRank(c.desired(e.key)), obtained: (e) => originRank(c.obtained(e.key)),
  };
  const of = value[sort.column];
  if (!of) return [...entries];
  const sign = sort.direction === 'descending' ? -1 : 1;
  return entries.map((e) => [e, of(e)] as const).sort(([, a], [, b]) => sign * (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'pt-BR'))).map(([e]) => e);
}

export type GridGroup = 'none' | 'origin' | 'box';
export interface EntrySection { id: string; label: string; entries: BoxEntry[]; done: number; total: number }
/** Seções da grade. `scope` traz também os já obtidos, para a contagem de cada seção não mudar com “Faltantes”. */
export function groupEntries(entries: readonly BoxEntry[], scope: readonly BoxEntry[], by: GridGroup, c: OrderContext, done: (key: string) => boolean): EntrySection[] {
  const sectionOf = (e: BoxEntry): [string, string, number] => {
    if (by === 'box') { const l = primaryLocation(c.layout, e.key); return l ? [l.boxId, l.boxName, l.boxIndex] : ['none', 'Sem caixa', 999]; }
    const o = c.desired(e.key);
    return o ? [groupOf(o).id, groupOf(o).label, originRank(o)] : ['none', 'Sem origem definida', 999];
  };
  if (by === 'none') return [{ id: 'all', label: '', entries: [...entries], done: 0, total: 0 }];
  const out = new Map<string, EntrySection & { rank: number }>();
  for (const e of entries) {
    const [id, label, at] = sectionOf(e);
    const s = out.get(id) ?? { id, label, entries: [], done: 0, total: 0, rank: at };
    s.entries.push(e);
    out.set(id, s);
  }
  for (const e of scope) {
    const s = out.get(sectionOf(e)[0]);
    if (!s) continue;
    s.total++;
    if (done(e.key)) s.done++;
  }
  return [...out.values()].sort((a, b) => a.rank - b.rank).map(({ rank: _, ...s }) => s);
}

/** Lista de faltantes para levar junto: por jogo (o que abrir) ou por caixa (onde guardar). */
export function missingText(entries: readonly BoxEntry[], by: Exclude<GridGroup, 'none'>, c: OrderContext): string {
  return groupEntries(entries, [], by, c, () => false).map((s) => [`${s.label} (${s.entries.length})`, ...s.entries.map((e) => {
    const l = by === 'box' ? primaryLocation(c.layout, e.key) : undefined;
    return `#${String(e.speciesId).padStart(4, '0')} ${e.label}${l ? ` · linha ${l.row} · coluna ${l.column}` : ''}`;
  })].join('\n')).join('\n\n');
}
