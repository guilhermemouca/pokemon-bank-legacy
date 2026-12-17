import type { BreedingData } from '../importer/breeding';

/**
 * Regras GERAIS de reprodução derivadas de dados estruturados (PokéAPI): grupos de ovos, gênero e linhagem. Domínio puro.
 * O ovo gera a espécie-RAIZ da linhagem da mãe (ou do genitor não-Ditto). Isto vale para qualquer espécie; exceções conhecidas
 * (Manaphy/Phione, Nidoran, Volbeat/Illumise, incensos de bebês, itens de herança) NÃO são modeladas: candidatos permanecem `inferred`.
 * Origem do exemplar chocado = jogo onde o ovo foi recebido (hipótese; não verificada nesta camada). OT = treinador que recebeu o ovo.
 */
export interface BreedingIndex {
  /** raiz → membros da linhagem (inclui a raiz). */
  lines: ReadonlyMap<string, readonly string[]>;
  rootOf(species: string): string;
  /** Grupos de ovos da linhagem: união dos membros que NÃO são indescobertos (`no-eggs`). Vazio = linhagem sem reprodução. */
  lineGroups(root: string): readonly number[];
  isDitto(species: string): boolean;
  /** Pode ser mãe: tem fêmea (gênero ≠ sem gênero e ≠ só macho) e a linhagem se reproduz. */
  hasFemale(species: string): boolean;
  hasMale(species: string): boolean;
  genderless(species: string): boolean;
  babyRoot(root: string): boolean;
  hasBreeding(versionGroupId: number): boolean;
}

export function makeBreedingIndex(data: BreedingData): BreedingIndex {
  const noEggs = Object.entries(data.groups).find(([, v]) => v === 'no-eggs')?.[0];
  const dittoGroup = Object.entries(data.groups).find(([, v]) => v === 'ditto')?.[0];
  const root = new Map<string, string>();
  const rootOf = (s: string): string => {
    const c = root.get(s);
    if (c) return c;
    let cur = s, guard = 0;
    while (data.species[cur]?.[4] && guard++ < 8) cur = data.species[cur]![4]!;
    root.set(s, cur);
    return cur;
  };
  const lines = new Map<string, string[]>();
  for (const s of Object.keys(data.species)) { const r = rootOf(s); lines.set(r, [...(lines.get(r) ?? []), s]); }
  const groupsOf = (s: string) => data.species[s]?.[2] ?? [];
  const isDitto = (s: string) => dittoGroup !== undefined && groupsOf(s).includes(Number(dittoGroup));
  const eggs = (s: string) => !!noEggs && !groupsOf(s).includes(Number(noEggs)) && groupsOf(s).length > 0;
  const rate = (s: string) => data.species[s]?.[0] ?? -1;
  const vgs = new Set(data.breedingVersionGroups);
  return {
    lines, rootOf,
    lineGroups: (r) => [...new Set((lines.get(r) ?? []).filter(eggs).filter((m) => !isDitto(m)).flatMap(groupsOf))].sort((a, b) => a - b),
    isDitto, hasFemale: (s) => rate(s) > 0, hasMale: (s) => rate(s) >= 0 && rate(s) < 8, genderless: (s) => rate(s) === -1,
    babyRoot: (r) => data.species[r]?.[3] === 1, hasBreeding: (vg) => vgs.has(vg),
  };
}

/** Presença por versão (encontros importados): quais espécies podem ser obtidas em cada versão. */
export interface VersionPresence { ditto: boolean; /** grupo de ovos → existe macho (não-Ditto) com encontro nesta versão */ maleByGroup: ReadonlySet<number>; present: ReadonlySet<string> }

export type BreedingVerdict = { ok: true; via: 'ditto' | 'partner'; mothers: string[] } | { ok: false; reason: string };

/**
 * A linhagem de `root` pode ser obtida por ovo na versão com presença `v`?
 * Exige: (a) um membro da linhagem na versão; (b) Ditto, ou uma mãe fêmea da linhagem + macho compatível (mesmo grupo) na versão.
 * Linhagem com `no-eggs`, sem gênero ou só macho exige Ditto.
 */
export function breedingIn(ix: BreedingIndex, root: string, v: VersionPresence): BreedingVerdict {
  const groups = ix.lineGroups(root);
  if (!groups.length) return { ok: false, reason: 'linhagem sem reprodução (grupo indescoberto)' };
  const members = (ix.lines.get(root) ?? []).filter((m) => v.present.has(m));
  if (!members.length) return { ok: false, reason: 'nenhum membro da linhagem obtenível nesta versão' };
  if (v.ditto && !ix.isDitto(root)) return { ok: true, via: 'ditto', mothers: members };
  const mothers = members.filter((m) => ix.hasFemale(m));
  if (mothers.length && groups.some((g) => v.maleByGroup.has(g))) return { ok: true, via: 'partner', mothers };
  return { ok: false, reason: 'sem Ditto nem par (fêmea da linhagem + macho do mesmo grupo) obtenível nesta versão' };
}

/** Descrição curta, em português, do requisito de evolução importado (PokéAPI). Só campos presentes; nunca inventa. */
export function describeEvolution(trigger: string, c: Record<string, number | string | boolean>, names: { move?: (id: number) => string; location?: (id: number) => string } = {}): string[] {
  const out: string[] = [];
  const item = (id: unknown) => String(id).replace(/^item:/, 'item #').replace(/-/g, ' ');
  if (trigger === 'trade') out.push('Troca');
  else if (trigger === 'use-item') out.push('Usar item');
  else if (trigger === 'level-up') out.push('Subir de nível');
  else if (trigger) out.push(`Gatilho: ${trigger}`);
  const num = (k: string) => (typeof c[k] === 'number' ? (c[k] as number) : undefined);
  if (num('minLevel')) out.push(`nível ≥ ${num('minLevel')}`);
  if (c.item) out.push(`com ${item(c.item)}`);
  if (c.heldItem) out.push(`segurando ${item(c.heldItem)}`);
  if (typeof c.timeOfDay === 'string' && c.timeOfDay) out.push(`período: ${c.timeOfDay}`);
  if (num('minHappiness')) out.push(`felicidade ≥ ${num('minHappiness')}`);
  if (num('minBeauty')) out.push(`beleza ≥ ${num('minBeauty')}`);
  if (num('minAffection')) out.push(`afeição ≥ ${num('minAffection')}`);
  if (c.gender === 1) out.push('fêmea');
  if (c.gender === 2) out.push('macho');
  if (typeof c.expression === 'string' && c.expression) out.push(`condição: ${c.expression}`);
  if (num('minMoveCount')) out.push(`golpe usado ${num('minMoveCount')}× `.trim());
  if (num('minSteps')) out.push(`≥ ${num('minSteps')} passos`);
  if (num('minDamageTaken')) out.push(`≥ ${num('minDamageTaken')} de dano sofrido`);
  if (c.knownMoveId) out.push(`conhecendo ${names.move?.(Number(c.knownMoveId)) ?? `golpe #${c.knownMoveId}`}`);
  if (c.locationId) out.push(`em ${names.location?.(Number(c.locationId)) ?? `local #${c.locationId}`}`);
  if (c.needsOverworldRain) out.push('com chuva');
  if (c.turnUpsideDown) out.push('console de cabeça para baixo');
  if (c.partySpeciesId) out.push('com espécie específica na equipe');
  if (c.tradeSpeciesId) out.push('trocando por espécie específica');
  if (c.relativePhysicalStats !== undefined && c.relativePhysicalStats !== '') out.push('relação Ataque/Defesa específica');
  return out;
}
