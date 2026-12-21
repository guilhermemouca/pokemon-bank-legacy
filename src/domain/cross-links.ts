import type { SpEntry } from '../catalog/sp';

/**
 * Vínculos entre o Special Pokémon e marcações de outros módulos. PURO.
 * Marcar um lado NUNCA marca o outro: o lado sem marcação fica "a confirmar" até o usuário confirmar ou recusar.
 * Só há vínculo quando há base explícita: forma com caixa própria, origem exigida pelo objetivo ou par conferido abaixo.
 */
export type Ref = `sp:${string}` | `old:${string}` | `hc:${string}` | `ab:${string}`;

export interface Pair {
  entry: SpEntry;
  other: Exclude<Ref, `sp:${string}`>;
  /** Só Origin Living Dex: origens exatas (`game:…`) que o exemplar obtido precisa ter para sugerir o Special. */
  origins?: readonly string[];
}

const KANTO_VC = ['game:red-vc', 'game:blue-vc', 'game:yellow-vc'];
const JOHTO_VC = ['game:gold-vc', 'game:silver-vc', 'game:crystal-vc'];
const RSE = ['game:ruby', 'game:sapphire', 'game:emerald'];
const DPPT = ['game:diamond', 'game:pearl', 'game:platinum'];
const HGSS = ['game:heartgold', 'game:soulsilver'];
const ORAS = ['game:omega-ruby', 'game:alpha-sapphire'];
const BW = ['game:black', 'game:white'];
const XY = ['game:x', 'game:y'];
const SM = ['game:sun', 'game:moon'];

/** Objetivo do Special ↔ HOME Challenge de registro da MESMA espécie e origem. `origins` é conferido contra o catálogo nos testes. */
export const HC_PAIRS: readonly (readonly [special: string, challenge: string, origins: readonly string[]])[] = [
  ...(['venusaur', 'charizard', 'blastoise', 'pikachu'].map((s) => [`video-rby-${s}`, `challenge:kanto-vc-${s}`, KANTO_VC] as const)),
  ...(['suicune', 'lugia', 'ho-oh'].map((s) => [`video-johto-${s}`, `challenge:johto-vc-${s}`, JOHTO_VC] as const)),
  ...(['venusaur', 'charizard'].map((s) => [`video-frlg-${s}`, `challenge:frlg-${s}`, ['game:firered', 'game:leafgreen']] as const)),
  ...(['groudon', 'kyogre', 'rayquaza'].map((s) => [`video-hoenn-gen3-${s}`, `challenge:rse-${s}`, RSE] as const)),
  ...(['dialga', 'palkia', 'giratina'].map((s) => [`video-sinnoh-${s}`, `challenge:dppt-${s}`, DPPT] as const)),
  ...(['lugia', 'ho-oh'].map((s) => [`video-hgss-${s}`, `challenge:hgss-${s}`, HGSS] as const)),
  ...(['groudon', 'kyogre', 'rayquaza'].map((s) => [`video-oras-${s}`, `challenge:oras-${s}`, ORAS] as const)),
  ...(['reshiram', 'zekrom'].map((s) => [`video-bw-${s}`, `challenge:bw-${s}`, BW] as const)),
  ...(['xerneas', 'yveltal'].map((s) => [`video-xy-${s}`, `challenge:xy-${s}`, XY] as const)),
  ...(['solgaleo', 'lunala'].map((s) => [`video-alola-${s}`, `challenge:sm-${s}`, SM] as const)),
];
/** A habilidade só existe neste exemplar. */
const ABILITY_PAIRS: readonly [string, string][] = [['battle-bond-greninja', 'battle-bond']];

export function buildPairs(entries: readonly SpEntry[], identifierOf: (dex: number) => string | undefined): Pair[] {
  const out: Pair[] = [];
  const hc = new Map(HC_PAIRS.map(([s, c, origins]) => [s, { c, origins }]));
  const ab = new Map(ABILITY_PAIRS);
  for (const e of entries) {
    if (e.verification !== 'verified' || e.kind !== 'physical') continue;
    const species = e.dex === undefined ? undefined : identifierOf(e.dex);
    const pair = hc.get(e.id);
    if (pair) out.push({ entry: e, other: `hc:${pair.c}` });
    const ability = ab.get(e.id);
    if (ability) out.push({ entry: e, other: `ab:${ability}` });
    if (!species) continue;
    const origins = e.requires.originGameIds ?? pair?.origins;
    if (e.form) out.push({ entry: e, other: `old:${species}/${e.form}`, ...(e.requires.originGameIds && e.id !== 'battle-bond-greninja' ? { origins } : {}) });
    else if (origins) out.push({ entry: e, other: `old:${species}`, origins });
  }
  return out;
}

export interface OldMark { obtained: boolean; origin?: string; shiny?: boolean; otKind?: string }
export interface Marks { special(id: string): boolean; old(key: string): OldMark; hc(id: string): boolean; ability(id: string): boolean }

export interface Suggestion { target: Ref; source: Ref; entry: SpEntry }
export const dismissKey = (s: Pick<Suggestion, 'target' | 'source'>) => `${s.target}|${s.source}`;

/** Um exemplar da Origin Living Dex pode ser o do objetivo? Só recusa o que os dados declarados contradizem. */
function fits(p: Pair, m: OldMark): boolean {
  if (!m.obtained) return false;
  if (p.origins && !(m.origin && p.origins.includes(m.origin))) return false;
  if (p.entry.requires.shiny && m.shiny === false) return false;
  return !(p.entry.ot.policy === 'fixed' && (m.otKind === 'own' || m.otKind === 'third-party'));
}

export function suggestionsOf(pairs: readonly Pair[], marks: Marks, dismissed: ReadonlySet<string>): Suggestion[] {
  const out: Suggestion[] = [];
  const add = (target: Ref, source: Ref, entry: SpEntry) => { if (!dismissed.has(dismissKey({ target, source }))) out.push({ target, source, entry }); };
  for (const p of pairs) {
    const sp: Ref = `sp:${p.entry.id}`;
    const done = marks.special(p.entry.id);
    const [kind, id] = [p.other.slice(0, p.other.indexOf(':')), p.other.slice(p.other.indexOf(':') + 1)];
    if (kind === 'old') {
      const m = marks.old(id);
      if (done && !m.obtained) add(p.other, sp, p.entry);
      else if (!done && fits(p, m)) add(sp, p.other, p.entry);
    } else {
      const other = kind === 'hc' ? marks.hc(id) : marks.ability(id);
      if (done && !other) add(p.other, sp, p.entry);
      else if (!done && other) add(sp, p.other, p.entry);
    }
  }
  return out;
}
