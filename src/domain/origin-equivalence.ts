import type { MarkId } from './origin-marks';

/**
 * Grupos de origem SEMANTICAMENTE equivalentes (domínio, não só apresentação). A origem desejada de um objetivo é um grupo
 * (`group:kanto-vc`); exemplares de qualquer jogo-membro (pela origem RESULTANTE registrada) satisfazem o objetivo.
 * Valores legados (`game:red-vc`) são normalizados ao grupo na leitura, sem reescrever o progresso.
 *
 * Região, geração, plataforma, família de jogos e marca são atributos do grupo; a marca isolada NÃO decide equivalência.
 * Equivalências personalizadas (ex.: Orre ≈ Hoenn Gen III) são opcionais, reversíveis e NÃO alteram o jogo de origem do exemplar
 * nem requisitos oficiais de HOME Challenges (que continuam avaliados pelo jogo/versão exatos).
 */
export type GroupKind = 'original' | 'virtual-console' | 'remake' | 'rerelease' | 'spin-off' | 'service' | 'other';
export interface OriginGroup {
  id: string; label: string; kind: GroupKind; generation: number | null; region: string | null; platform: string; mark: MarkId;
  /** Identificadores `slug` (versão PokéAPI/jogo) e `slug:vc` (Virtual Console). */
  members: readonly string[];
  /** Membros possíveis ainda não verificados: listados, mas NÃO satisfazem o grupo. */
  pending?: readonly string[];
}

const G = (id: string, label: string, kind: GroupKind, generation: number | null, region: string | null, platform: string, mark: MarkId, members: string[], pending?: string[]): OriginGroup =>
  ({ id: `group:${id}`, label, kind, generation, region, platform, mark, members, ...(pending ? { pending } : {}) });

export const ORIGIN_GROUPS: readonly OriginGroup[] = [
  G('kanto-vc', 'Kanto VC', 'virtual-console', 1, 'Kanto', 'Virtual Console (3DS)', 'game-boy', ['red:vc', 'blue:vc', 'yellow:vc'], ['green:vc (versões regionais não verificadas)']),
  G('johto-vc', 'Johto VC', 'virtual-console', 2, 'Johto', 'Virtual Console (3DS)', 'game-boy', ['gold:vc', 'silver:vc', 'crystal:vc']),
  G('kanto-gb', 'Kanto (cartuchos Game Boy)', 'original', 1, 'Kanto', 'Game Boy', 'none', ['red', 'blue', 'yellow', 'red-japan', 'green-japan', 'blue-japan']),
  G('johto-gbc', 'Johto (cartuchos Game Boy Color)', 'original', 2, 'Johto', 'Game Boy Color', 'none', ['gold', 'silver', 'crystal']),
  G('hoenn-gen3', 'Hoenn Gen III', 'original', 3, 'Hoenn', 'Game Boy Advance', 'none', ['ruby', 'sapphire', 'emerald']),
  G('kanto-gba', 'Kanto GBA', 'remake', 3, 'Kanto', 'Game Boy Advance', 'none', ['firered', 'leafgreen']),
  G('kanto-gba-switch', 'Kanto GBA (relançamento Switch)', 'rerelease', 3, 'Kanto', 'Nintendo Switch', 'game-boy-advance', ['firered-switch', 'leafgreen-switch']),
  G('orre-colosseum', 'Pokémon Colosseum (Orre)', 'spin-off', 3, 'Orre', 'GameCube', 'none', ['colosseum']),
  G('orre-xd', 'Pokémon XD (Orre)', 'spin-off', 3, 'Orre', 'GameCube', 'none', ['xd']),
  G('sinnoh-gen4', 'Sinnoh Gen IV', 'original', 4, 'Sinnoh', 'Nintendo DS', 'none', ['diamond', 'pearl', 'platinum']),
  G('johto-gen4', 'Johto Gen IV', 'remake', 4, 'Johto', 'Nintendo DS', 'none', ['heartgold', 'soulsilver']),
  G('unova-gen5', 'Unova Gen V', 'original', 5, 'Unova', 'Nintendo DS', 'none', ['black', 'white', 'black-2', 'white-2']),
  G('kalos', 'Kalos', 'original', 6, 'Kalos', 'Nintendo 3DS', 'pentagon', ['x', 'y']),
  G('hoenn-gen6', 'Hoenn Gen VI', 'remake', 6, 'Hoenn', 'Nintendo 3DS', 'pentagon', ['omega-ruby', 'alpha-sapphire']),
  G('alola', 'Alola', 'original', 7, 'Alola', 'Nintendo 3DS', 'clover', ['sun', 'moon', 'ultra-sun', 'ultra-moon']),
  G('alola-demo', 'Alola (demonstração)', 'other', 7, 'Alola', 'Nintendo 3DS', 'clover', ['sun-moon-demo']),
  G('kanto-lets-go', 'Kanto Let’s Go', 'remake', 7, 'Kanto', 'Nintendo Switch', 'lets-go', ['lets-go-pikachu', 'lets-go-eevee']),
  G('galar', 'Galar', 'original', 8, 'Galar', 'Nintendo Switch', 'galar', ['sword', 'shield']),
  G('sinnoh-bdsp', 'Sinnoh BDSP', 'remake', 8, 'Sinnoh', 'Nintendo Switch', 'sinnoh', ['brilliant-diamond', 'shining-pearl']),
  G('hisui', 'Hisui', 'original', 8, 'Hisui', 'Nintendo Switch', 'hisui', ['legends-arceus']),
  G('paldea', 'Paldea', 'original', 9, 'Paldea', 'Nintendo Switch', 'paldea', ['scarlet', 'violet']),
  G('lumiose', 'Lumiose (Legends Z-A)', 'original', 9, 'Kalos', 'Nintendo Switch', 'lumiose', ['legends-za']),
  G('home-gift', 'Presente do Pokémon HOME', 'service', null, null, 'HOME', 'unknown', []),
  G('go', 'Pokémon GO', 'service', null, null, 'Mobile', 'go', ['pokemon-go', 'go']),
];

const BY_MEMBER = new Map<string, OriginGroup>(ORIGIN_GROUPS.flatMap((g) => g.members.filter((m) => !m.includes(' ')).map((m) => [m, g] as const)));
export const groupById = (id: string): OriginGroup | undefined => ORIGIN_GROUPS.find((g) => g.id === id);

/** `game:red-vc` → `red:vc`; `version:ultra-sun` → `ultra-sun`; `group:x`/outros → null. */
export function memberKey(origin: string): string | null {
  const m = /^(?:game|version):([a-z0-9-]+)$/.exec(origin);
  if (!m) return null;
  const slug = m[1]!;
  return slug.endsWith('-vc') ? `${slug.slice(0, -3)}:vc` : slug;
}

/** Grupo da origem (jogo exato OU grupo). Origem não mapeada vira grupo singular `group:other-<id>` (nunca descartada). */
export function groupOf(origin: string): OriginGroup {
  if (origin.startsWith('group:')) return groupById(origin) ?? singular(origin);
  const k = memberKey(origin);
  return (k && BY_MEMBER.get(k)) || singular(origin);
}
const singular = (origin: string): OriginGroup => ({
  id: origin.startsWith('group:') ? origin : `group:other-${origin.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`, label: origin === 'unknown' ? 'Origem desconhecida' : origin,
  kind: 'other', generation: null, region: null, platform: 'desconhecida', mark: 'unknown', members: [],
});

// ------------------------------------------------------------------ equivalências personalizadas

export interface CustomEquivalence {
  id: string; label: string; description: string;
  /** Grupos cujos exemplares passam a satisfazer objetivos de `into`. */
  from: readonly string[]; into: string;
  /** Presentes/distribuições com jogo de origem específico (ex.: Ho-Oh de Mt. Battle, Jirachi dos discos) só valem com a opção extra. */
  giftsNeedOptIn: boolean;
}
export const CUSTOM_EQUIVALENCES: readonly CustomEquivalence[] = [
  {
    id: 'eq:orre-as-hoenn-gen3', label: 'Colosseum e XD contam como Hoenn Gen III',
    description: 'Para a coleção pessoal, Pokémon de Colosseum e XD satisfazem objetivos de origem Hoenn Gen III. O jogo de origem registrado (Colosseum, XD, Orre/Distant Land) não é alterado, e requisitos de HOME Challenges não mudam.',
    from: ['group:orre-colosseum', 'group:orre-xd'], into: 'group:hoenn-gen3', giftsNeedOptIn: true,
  },
];
export interface EquivalenceSettings { enabled: readonly string[]; includeGifts: boolean }
export const NO_EQUIVALENCES: EquivalenceSettings = { enabled: [], includeGifts: false };

export type OriginVerdict = 'satisfied' | 'different' | 'undeclared' | 'unspecified';
export interface OriginEvaluation { verdict: OriginVerdict; via: 'same-group' | 'custom-equivalence' | null; desiredGroup: string | null; obtainedGroup: string | null; equivalenceId?: string }

/**
 * Avalia SOMENTE a origem do objetivo: obtida ∈ grupo desejado (ou equivalência ativa). Não toca o exemplar. `obtainedIsGift`
 * indica presente/distribuição com jogo de origem específico (tratado à parte pelas equivalências com `giftsNeedOptIn`).
 */
export function evaluateOrigin(desired: string | undefined, obtained: string | undefined, eq: EquivalenceSettings = NO_EQUIVALENCES, obtainedIsGift = false): OriginEvaluation {
  const dg = desired ? groupOf(desired).id : null;
  const og = obtained ? groupOf(obtained).id : null;
  if (!obtained) return { verdict: 'undeclared', via: null, desiredGroup: dg, obtainedGroup: null };
  if (!desired) return { verdict: 'unspecified', via: null, desiredGroup: null, obtainedGroup: og };
  if (dg === og) return { verdict: 'satisfied', via: 'same-group', desiredGroup: dg, obtainedGroup: og };
  for (const e of CUSTOM_EQUIVALENCES) {
    if (!eq.enabled.includes(e.id) || e.into !== dg || !e.from.includes(og!)) continue;
    if (obtainedIsGift && e.giftsNeedOptIn && !eq.includeGifts) continue;
    return { verdict: 'satisfied', via: 'custom-equivalence', desiredGroup: dg, obtainedGroup: og, equivalenceId: e.id };
  }
  return { verdict: 'different', via: null, desiredGroup: dg, obtainedGroup: og };
}

/** Grupos cujas origens resultantes satisfazem o objetivo `desired` (para pesquisar métodos pela origem resultante). */
export function acceptedGroups(desired: string, eq: EquivalenceSettings = NO_EQUIVALENCES): string[] {
  const dg = groupOf(desired).id;
  const out = new Set([dg]);
  for (const e of CUSTOM_EQUIVALENCES) if (eq.enabled.includes(e.id) && e.into === dg) e.from.forEach((f) => out.add(f));
  return [...out];
}
