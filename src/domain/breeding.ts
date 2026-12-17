import type { BreedingData } from '../importer/breeding';

/**
 * Regras GERAIS de reprodução derivadas de dados estruturados (PokéAPI): grupos de ovos, gênero e linhagem. Domínio puro.
 * O ovo gera a espécie-RAIZ da linhagem da mãe (ou do genitor não-Ditto), com as EXCEPÇÕES explícitas abaixo (Manaphy/Phione, Nidoran♂,
 * Volbeat, bebês de incenso). Exceções e incensos são conhecimento factual de jogo SEM fonte estruturada verificada: sempre `conditional`.
 * A existência de reprodução num jogo vem de uma lista explícita de jogos com Day Care/Nursery/Piquenique (golpes de ovo só validam a lista).
 * Produção, recebimento e eclosão do ovo, treinador que choca e origem/OT resultantes são modelados à parte (`eggOutcome`); nada é presumido.
 */

/** Jogos (grupos de versões PokéAPI) com mecânica de reprodução. Red/Blue/Yellow, Colosseum, XD, Let's Go, Legends: Arceus e Legends: Z-A não têm. */
export const BREEDING_GAME_GROUPS: readonly string[] = [
  'gold-silver', 'crystal', 'ruby-sapphire', 'emerald', 'firered-leafgreen', 'diamond-pearl', 'platinum', 'heartgold-soulsilver', 'black-white', 'black-2-white-2',
  'x-y', 'omega-ruby-alpha-sapphire', 'sun-moon', 'ultra-sun-ultra-moon', 'sword-shield', 'the-isle-of-armor', 'the-crown-tundra', 'brilliant-diamond-shining-pearl',
  'scarlet-violet', 'the-teal-mask', 'the-indigo-disk',
];
/** Bebês que exigem incenso no genitor entre a geração de estreia e a Geração VI (a partir da VII o incenso não é mais exigido — não verificado). */
export const INCENSE_BABIES: Readonly<Record<string, { item: string; since: number }>> = {
  azurill: { item: 'Sea Incense', since: 3 }, wynaut: { item: 'Lax Incense', since: 3 }, budew: { item: 'Rose Incense', since: 4 }, chingling: { item: 'Pure Incense', since: 4 },
  bonsly: { item: 'Rock Incense', since: 4 }, 'mime-jr': { item: 'Odd Incense', since: 4 }, happiny: { item: 'Luck Incense', since: 4 }, munchlax: { item: 'Full Incense', since: 4 }, mantyke: { item: 'Wave Incense', since: 4 },
};
export const INCENSE_LAST_GENERATION = 6;
export const incenseApplies = (root: string, generation: number): boolean => { const b = INCENSE_BABIES[root]; return !!b && generation >= b.since && generation <= INCENSE_LAST_GENERATION; };

/** Exceções à regra geral (sempre condicionais: sem fonte estruturada verificada). */
export type BreedingException =
  | { kind: 'not-breedable'; note: string }
  | { kind: 'via-parent'; parents: readonly string[]; note: string };
export const BREEDING_EXCEPTIONS: Readonly<Record<string, BreedingException>> = {
  manaphy: { kind: 'not-breedable', note: 'Manaphy não nasce de ovo gerado por reprodução (um genitor Manaphy gera Phione); o ovo de Manaphy vem de evento/Pokémon Ranger.' },
  phione: { kind: 'via-parent', parents: ['manaphy'], note: 'Phione nasce de ovo de Manaphy com Ditto; o comportamento por geração não foi verificado.' },
  'nidoran-m': { kind: 'via-parent', parents: ['nidoran-f'], note: 'Nidoran♂ pode nascer de ovo de uma mãe da linhagem de Nidoran♀ (proporção e geração não verificadas).' },
  volbeat: { kind: 'via-parent', parents: ['illumise'], note: 'Volbeat pode nascer de ovo de uma mãe Illumise (regra por geração não verificada).' },
};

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
  evolvesFrom(species: string): string | null;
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
    babyRoot: (r) => data.species[r]?.[3] === 1, evolvesFrom: (s) => data.species[s]?.[4] ?? null, hasBreeding: (vg) => vgs.has(vg),
  };
}

/** Presença por versão (encontros importados): quais espécies podem ser obtidas em cada versão. */
export interface VersionPresence { ditto: boolean; /** grupo de ovos → existe macho (não-Ditto) com encontro nesta versão */ maleByGroup: ReadonlySet<number>; present: ReadonlySet<string> }

export type BreedingVerdict = { ok: true; via: 'ditto' | 'partner'; mothers: string[]; /** requisitos adicionais não verificados (ex.: incenso) */ requires: string[]; /** notas de regra condicional */ conditions: string[] } | { ok: false; reason: string };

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
  if (v.ditto && !ix.isDitto(root)) return { ok: true, via: 'ditto', mothers: members, requires: [], conditions: [] };
  const mothers = members.filter((m) => ix.hasFemale(m));
  if (mothers.length && groups.some((g) => v.maleByGroup.has(g))) return { ok: true, via: 'partner', mothers, requires: [], conditions: [] };
  return { ok: false, reason: 'sem Ditto nem par (fêmea da linhagem + macho do mesmo grupo) obtenível nesta versão' };
}

/**
 * A espécie `target` pode NASCER de ovo na versão com presença `v` (geração `generation`)? Aplica exceções, incensos e a regra de linhagem.
 * Nunca presume: exceções/incensos entram em `conditions`/`requires` (hipóteses). Reprodução fora de `BREEDING_GAME_GROUPS` é filtrada pelo chamador.
 */
export function breedingFor(ix: BreedingIndex, target: string, v: VersionPresence, generation: number): BreedingVerdict {
  const exc = BREEDING_EXCEPTIONS[target];
  if (exc?.kind === 'not-breedable') return { ok: false, reason: exc.note };
  if (exc?.kind === 'via-parent') {
    for (const parent of exc.parents) {
      const r = breedingIn(ix, ix.rootOf(parent), v);
      if (r.ok) return { ...r, conditions: [...r.conditions, `exception:${target}`] };
    }
    return { ok: false, reason: `exige genitor ${exc.parents.join('/')} obtenível nesta versão (${exc.note})` };
  }
  const root = ix.rootOf(target);
  if (target === root) {
    const r = breedingIn(ix, root, v);
    return r.ok && incenseApplies(root, generation) ? { ...r, requires: [`incense:${INCENSE_BABIES[root]!.item}`] } : r;
  }
  // Sem incenso, o ovo de uma linhagem de bebê-de-incenso nasce no primeiro estágio não-bebê (Marill, não Azurill).
  if (incenseApplies(root, generation) && ix.evolvesFrom(target) === root) {
    const r = breedingIn(ix, root, v);
    return r.ok ? { ...r, conditions: [...r.conditions, 'incense-absent-hatches-first-stage'] } : r;
  }
  return { ok: false, reason: 'nasce como a espécie-raiz da linhagem (ou depende de incenso); este estágio vem por evolução' };
}

/** Compatibilidade de um par de genitores (espécie + sexo). Domínio puro; usada para validar pares e em testes. */
export type ParentGender = 'female' | 'male' | 'genderless';
export function pairCompatibility(ix: BreedingIndex, a: { species: string; gender: ParentGender }, b: { species: string; gender: ParentGender }): { ok: boolean; reason: string } {
  const [da, db] = [ix.isDitto(a.species), ix.isDitto(b.species)];
  if (da && db) return { ok: false, reason: 'Ditto não se reproduz com Ditto' };
  const noEggs = (s: string) => ix.lineGroups(ix.rootOf(s)).length === 0 && !ix.isDitto(s);
  if (noEggs(a.species) || noEggs(b.species)) return { ok: false, reason: 'Pokémon do grupo indescoberto não se reproduz' };
  if (da || db) return { ok: true, reason: 'Ditto com qualquer Pokémon reprodutor' };
  if (a.gender === 'genderless' || b.gender === 'genderless') return { ok: false, reason: 'Pokémon sem gênero só se reproduz com Ditto' };
  if (a.gender === b.gender) return { ok: false, reason: 'o par precisa de um macho e uma fêmea' };
  const ga = new Set(ix.lineGroups(ix.rootOf(a.species))), gb = ix.lineGroups(ix.rootOf(b.species));
  return gb.some((g) => ga.has(g)) ? { ok: true, reason: 'mesmo grupo de ovos' } : { ok: false, reason: 'grupos de ovos sem interseção' };
}

/**
 * Cenário de um ovo: onde foi PRODUZIDO (Day Care), RECEBIDO e CHOCADO, e por quem. Origem registrada e OT resultantes só são determinados
 * quando todos os eventos coincidem (mesmo jogo e mesmo treinador, sem troca do ovo); do contrário ficam condicionais, com as alternativas listadas.
 * O OT NÃO é presumido como o de quem recebeu inicialmente o ovo.
 */
export interface EggScenario { producedIn: string; receivedIn: string; hatchedIn: string; receivedBy: 'self' | 'other'; hatchedBy: 'self' | 'other' }
export interface EggOutcome { origin: { state: 'determined' | 'conditional'; game?: string; candidates: string[] }; ot: { state: 'own' | 'conditional'; note: string } }
export function eggOutcome(s: EggScenario): EggOutcome {
  const sameGame = s.producedIn === s.receivedIn && s.receivedIn === s.hatchedIn;
  const sameTrainer = s.receivedBy === 'self' && s.hatchedBy === 'self';
  const candidates = [...new Set([s.producedIn, s.receivedIn, s.hatchedIn])];
  const origin = sameGame ? { state: 'determined' as const, game: s.hatchedIn, candidates } : { state: 'conditional' as const, candidates };
  const ot = sameGame && sameTrainer ? { state: 'own' as const, note: 'Ovo produzido, recebido e chocado pelo mesmo treinador no mesmo jogo, sem troca.' }
    : { state: 'conditional' as const, note: 'Ovo recebido ou chocado por outro treinador, trocado ou chocado em outro jogo: o OT e a origem registrados dependem das regras de cada geração e não são presumidos.' };
  return { origin, ot };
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
