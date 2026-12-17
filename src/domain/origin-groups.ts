import type { Core } from '../importer/types';

/**
 * Agrupamento SIGNIFICATIVO de origens (região · geração · família de jogos), para que "anterior/próxima" navegue entre
 * grupos e não entre versões equivalentes. Só apresentação: não altera regras, candidatos nem progresso.
 */
export type OriginKind = 'original' | 'virtual-console' | 'remake' | 'other';

/** Relançamentos (remakes) por grupo de versões — fatos da série principal; a PokéAPI não os distingue. */
export const REMAKE_GROUPS: ReadonlySet<string> = new Set([
  'firered-leafgreen', 'heartgold-soulsilver', 'omega-ruby-alpha-sapphire', 'lets-go-pikachu-lets-go-eevee', 'brilliant-diamond-shining-pearl',
]);

export interface OriginInfo {
  origin: string;
  groupId: string;
  /** Ex.: "Red / Blue". */
  family: string;
  kind: OriginKind;
  generation: number | null;
  region: string | null;
  /** Nome da versão exata (ex.: "Red"). */
  version: string;
}

const KIND_LABEL: Record<OriginKind, string> = { original: 'Original', 'virtual-console': 'Virtual Console', remake: 'Relançamento', other: 'Outra origem' };
export const kindLabel = (k: OriginKind) => KIND_LABEL[k];

const pretty = (id: string) => id.split('-').map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(' ');

export function describeOrigin(origin: string, core: Core): OriginInfo {
  const [kind, slug] = origin.split(':', 2);
  if ((kind !== 'game' && kind !== 'version') || !slug) {
    return { origin, groupId: origin, family: origin === 'unknown' ? 'Origem desconhecida' : pretty(origin.replace(/^[a-z]+:/, '')), kind: 'other', generation: null, region: null, version: pretty(origin) };
  }
  const vc = slug.endsWith('-vc');
  const ident = vc ? slug.slice(0, -3) : slug;
  const v = core.versions.find((x) => x.identifier === ident);
  const vg = v && core.versionGroups.find((g) => g.id === v.versionGroupId);
  if (!v || !vg) return { origin, groupId: origin, family: pretty(ident), kind: vc ? 'virtual-console' : 'other', generation: null, region: null, version: pretty(ident) };
  const family = core.versions.filter((x) => x.versionGroupId === vg.id).map((x) => x.name ?? pretty(x.identifier)).join(' / ');
  const gen = core.generations.find((g) => g.id === vg.generationId);
  const regionId = vg.regionIds[0] ?? gen?.regionId ?? null;
  return {
    origin, groupId: `${vg.identifier}${vc ? ':vc' : ''}`, family, generation: vg.generationId,
    region: core.regions.find((r) => r.id === regionId)?.name ?? null,
    kind: vc ? 'virtual-console' : REMAKE_GROUPS.has(vg.identifier) ? 'remake' : 'original',
    version: v.name ?? pretty(ident),
  };
}

export interface OriginGroup<T extends { origin: string }> { id: string; label: string; info: OriginInfo; options: T[] }

/** Grupos na ordem do primeiro candidato de cada um (ordem do motor preservada dentro e entre grupos). */
export function groupByFamily<T extends { origin: string }>(options: readonly T[], core: Core): OriginGroup<T>[] {
  const groups = new Map<string, OriginGroup<T>>();
  for (const o of options) {
    const info = describeOrigin(o.origin, core);
    const g = groups.get(info.groupId) ?? { id: info.groupId, label: groupLabel(info), info, options: [] };
    g.options.push(o);
    groups.set(info.groupId, g);
  }
  return [...groups.values()];
}

export const groupLabel = (i: OriginInfo) => {
  const where = [i.region, i.generation ? `Geração ${i.generation}` : null].filter(Boolean).join(' · ');
  return `${i.family}${i.kind === 'virtual-console' ? ' (Virtual Console)' : i.kind === 'remake' ? ' (relançamento)' : ''}${where ? ` — ${where}` : ''}`;
};

/** Estado da origem de um objetivo: obtida ≠ desejada nunca conclui o objetivo de origem. */
export type OriginMatch = 'match' | 'differs' | 'undeclared' | 'unspecified';
export function originMatch(desired: string | undefined, obtained: string | undefined): OriginMatch {
  if (!obtained) return 'undeclared';
  if (!desired) return 'unspecified';
  return desired === obtained ? 'match' : 'differs';
}

/** Opção de origem DESEJADA: um GRUPO equivalente (id `group:*`) com todos os candidatos cuja origem resultante pertence a ele. */
export interface GroupOption<C extends { origin: string; rank: number }> { origin: string; best: C; all: C[] }
export function groupOptions<C extends { origin: string; rank: number }>(cands: readonly C[], groupIdOf: (origin: string) => string): GroupOption<C>[] {
  const map = new Map<string, C[]>();
  for (const c of cands) { const g = groupIdOf(c.origin); map.set(g, [...(map.get(g) ?? []), c]); }
  return [...map].map(([origin, all]) => { const s = [...all].sort((a, b) => a.rank - b.rank); return { origin, best: s[0]!, all: s }; }).sort((a, b) => a.best.rank - b.best.rank);
}
