import type { BoxEntry } from './boxes';
import { describeEvolution } from './breeding';

type Condition = Record<string, number | string | boolean>;
export interface Evolution { to: number; trigger: string; condition: Condition; versionGroupId?: number | null }
export interface EvolutionNames { move?: (id: number) => string | undefined; location?: (id: number) => string | undefined }

const title = (id: unknown) => String(id).split('-').map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(' ');
const PERIOD: Record<string, string> = { day: 'de dia', night: 'à noite', dusk: 'ao entardecer', 'full-moon': 'na lua cheia' };
/** Campos que esta frase sabe dizer; qualquer outro cai na descrição técnica, sem perder informação. */
const KNOWN = new Set(['minLevel', 'item', 'heldItem', 'timeOfDay', 'minHappiness', 'minAffection', 'minBeauty', 'gender', 'knownMoveId', 'locationId', 'nearSpecialRock', 'turnUpsideDown', 'needsOverworldRain',
  'evolvedFormId', 'requiredFormId', 'regionId']);

/** Requisito de evolução em uma frase curta: "no nível 16", "com Thunder Stone". */
export function evolutionText({ trigger, condition: c }: Pick<Evolution, 'trigger' | 'condition'>, names: EvolutionNames = {}): string {
  const clean = Object.fromEntries(Object.entries(c).filter(([k]) => !['evolvedFormId', 'requiredFormId', 'regionId'].includes(k)));
  if (!['level-up', 'use-item', 'trade'].includes(trigger) || Object.keys(c).some((k) => !KNOWN.has(k))) return describeEvolution(trigger, clean, {
    move: (id) => names.move?.(id) ?? `golpe #${id}`, location: (id) => names.location?.(id) ?? `local #${id}` }).join(' · ');
  const out: string[] = [];
  if (trigger === 'trade') out.push('por troca');
  if (c.item) out.push(`com ${title(c.item)}`);
  if (c.minLevel) out.push(`no nível ${c.minLevel}`);
  else if (trigger === 'level-up') out.push('subindo um nível');
  if (c.heldItem) out.push(`segurando ${title(c.heldItem)}`);
  if (c.minHappiness) out.push('com amizade alta');
  if (c.minAffection) out.push('com afeição alta');
  if (c.minBeauty) out.push('com beleza alta');
  if (c.knownMoveId) out.push(`sabendo ${names.move?.(Number(c.knownMoveId)) ?? `o golpe #${c.knownMoveId}`}`);
  if (c.locationId) out.push(`em ${names.location?.(Number(c.locationId)) ?? 'um local específico'}`);
  if (c.timeOfDay) out.push(PERIOD[String(c.timeOfDay)] ?? String(c.timeOfDay));
  if (c.needsOverworldRain) out.push('na chuva');
  if (c.turnUpsideDown) out.push('com o console de cabeça para baixo');
  if (c.gender === 1) out.push('só fêmea');
  if (c.gender === 2) out.push('só macho');
  return out.join(', ');
}

/**
 * Evoluções que levam a este objetivo. Os requisitos da fonte trazem os ids de forma (`evolvedFormId`), que nem sempre são os
 * ids de variedade do catálogo: quando a forma não pode ser conferida, todas as regras da espécie são devolvidas.
 */
export function evolutionsTo(entry: Pick<BoxEntry, 'speciesId' | 'kind'>, list: readonly Evolution[]): Evolution[] {
  const all = list.filter((e) => e.to === entry.speciesId);
  if (entry.kind === 'form') return all;
  const base = all.filter((e) => !e.condition.regionId && (!e.condition.evolvedFormId || e.condition.evolvedFormId === entry.speciesId));
  return base.length ? base : all;
}
/** Frases sem repetição, na ordem da fonte. */
export const evolutionTexts = (list: readonly Evolution[], names?: EvolutionNames) => [...new Set(list.map((e) => evolutionText(e, names)).filter(Boolean))];
