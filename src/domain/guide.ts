import { OT_OUTCOME_RANK, otOutcomeOf, type OtOutcome } from './ot';
import type { Cand } from '../data/origins-view';
import { METHODS, methodById, methodsOfHops, type GuideCategory, type MethodDef } from '../catalog/acquisition-methods';
import { acceptedGroups, groupOf, memberKey, type EquivalenceSettings } from './origin-equivalence';
import { MARKS, type MarkId } from './origin-marks';
import { isExecutableNow, isMethodShown } from '../progress/method-visibility';
import type { GuideSort, MethodPrefs } from '../progress/method-prefs';

/**
 * Guia de obtenção CONSOLIDADO: pesquisa pela ORIGEM RESULTANTE (depois das regras de obtenção e transferência), não pelo
 * jogo do grupo selecionado. Regra de domínio geral (sem exceção por espécie): todo candidato cuja origem resultante pertence a um
 * grupo aceito satisfaz o objetivo, qualquer que seja o jogo/serviço de início (ex.: Gold VC → Time Capsule → Red VC → Transporter
 * → Bank → HOME satisfaz Kanto VC).
 */
export type Directness = 'direct' | 'indirect';
export interface GuideEntry {
  id: string;
  /** Jogo/serviço onde a obtenção começa. */
  start: string;
  /** Origem resultante registrada (melhor candidato); `receivers` = demais origens do grupo que a rota alcança. */
  origin: string;
  receivers: string[];
  group: string;
  mark: MarkId;
  category: GuideCategory;
  directness: Directness;
  /** Saltos de transferência (menos = menos etapas). */
  steps: number;
  hops: string[];
  methodIds: string[];
  /** Métodos de encontro importados (PokéAPI), p.ex. `walk`. */
  encounterMethods: string[];
  acquisition: Cand['acquisition'];
  viaSpecies: string | null;
  routeStatus: string;
  availability: string;
  bank: string;
  historical: boolean;
  /** `true`/`false` conforme o jogo de início conste nos jogos possuídos; `null` = nada informado. */
  owned: boolean | null;
  viaCustomEquivalence: boolean;
  /** OT típico do método (regra geral; não presume o OT de exemplares existentes). */
  ot: OtOutcome;
  best: Cand;
}

export interface GuideResult { entries: GuideEntry[]; hidden: { byPrefs: number; byGift: number } }

const GIFT = new Set(['gift', 'gift-egg', 'only-one']);
const TRADE = new Set(['npc-trade']);
const isGiftLike = (c: Cand) => c.acquisition === 'complementary' || c.methods.some((m) => GIFT.has(m) || m === 'event');

export function categoryOf(c: Cand, directness: Directness, historical: boolean): GuideCategory {
  if (historical) return 'historical';
  if (c.acquisition === 'evolution') return 'evolution';
  if (c.acquisition === 'breeding') return 'breeding';
  if (c.methods.some((m) => TRADE.has(m))) return 'trade';
  if (c.methods.includes('event')) return 'event';
  // captura "wild" do catálogo complementar é um encontro comum (categoria por rota), não uma distribuição
  if (c.acquisition === 'complementary' && !c.methods.every((m) => m === 'wild')) return c.methods.includes('gift') ? 'gift' : 'distribution';
  if (c.methods.some((m) => GIFT.has(m))) return 'gift';
  return directness === 'indirect' ? 'indirect' : 'direct';
}

export interface GuideContext { desired: string; prefs: MethodPrefs; eq?: EquivalenceSettings }

export function buildGuide(cands: readonly Cand[], { desired, prefs, eq = prefs.equivalences }: GuideContext): GuideResult {
  const accepted = new Set(acceptedGroups(desired, eq));
  const desiredGroup = groupOf(desired).id;
  const byKey = new Map<string, GuideEntry>();
  const hidden = { byPrefs: 0, byGift: 0 };

  for (const c of cands) {
    const og = groupOf(c.origin).id;
    if (!accepted.has(og)) continue;
    const viaCustom = og !== desiredGroup;
    if (viaCustom && isGiftLike(c) && !eq.includeGifts) { hidden.byGift++; continue; }
    const startGroup = groupOf(c.start).id;
    const methodIds = [...methodsOfHops(c.hops), ...(c.acquisition === 'breeding' ? ['amethod:breeding'] : [])];
    const usesCapsule = methodIds.includes('amethod:time-capsule');
    // ida-e-volta redundante: já começa num jogo do grupo e só passa pela Time Capsule para "voltar" ao mesmo grupo
    if (usesCapsule && accepted.has(startGroup)) continue;
    const directness: Directness = accepted.has(startGroup) && !usesCapsule ? 'direct' : 'indirect';
    const defs = methodIds.map(methodById).filter((m): m is MethodDef => !!m);
    const historical = c.availability === 'event-ended' || defs.some((m) => m.historical);
    // um item por início; caminho complementar de captura "wild" funde-se ao encontro do motor (mesmo local de captura)
    const special = c.acquisition === 'complementary' && !c.methods.every((m) => m === 'wild');
    const key = `${c.start}|${c.viaSpecies ?? ''}|${special ? c.pathId ?? c.acquisition : c.acquisition === 'breeding' ? 'breeding' : ''}`;
    const cur = byKey.get(key);
    if (cur) {
      if (!cur.receivers.includes(c.origin)) cur.receivers.push(c.origin);
      cur.encounterMethods = [...new Set([...cur.encounterMethods, ...c.methods])];
      const verified = c.provenance === 'complementary' && cur.best.provenance !== 'complementary';
      const worse = cur.best.provenance === 'complementary' && c.provenance !== 'complementary';
      if (verified || (!worse && (c.hops.length < cur.steps || (c.hops.length === cur.steps && c.rank < cur.best.rank)))) {
        Object.assign(cur, { origin: c.origin, hops: c.hops, steps: c.hops.length, best: c, methodIds, routeStatus: c.routeStatus, availability: c.availability, acquisition: c.acquisition });
      }
      continue;
    }
    const owned = prefs.ownedGames.length === 0 ? null : prefs.ownedGames.some((o) => memberKey(o) === memberKey(c.start));
    byKey.set(key, {
      id: key, start: c.start, origin: c.origin, receivers: [c.origin], group: og, mark: groupOf(c.origin).mark, category: categoryOf(c, directness, historical), directness,
      steps: c.hops.length, hops: c.hops, methodIds, encounterMethods: c.methods, acquisition: c.acquisition, viaSpecies: c.viaSpecies, routeStatus: c.routeStatus,
      availability: c.availability, bank: c.bank, historical, owned, viaCustomEquivalence: viaCustom, ot: otOutcomeOf(categoryOf(c, directness, historical)).outcome, best: c,
    });
  }

  const entries = [...byKey.values()].filter((e) => {
    const defs = e.methodIds.map(methodById).filter((m): m is MethodDef => !!m);
    const shown = defs.every((m) => isMethodShown(m, prefs)) && (prefs.showHistorical || !e.historical) && (!prefs.onlyExecutable || (e.availability !== 'event-ended' && e.availability !== 'impossible' && defs.every(isExecutableNow)));
    const ownedOk = prefs.showUnowned || e.owned !== false;
    if (!shown || !ownedOk) { hidden.byPrefs++; return false; }
    return true;
  });
  return { entries, hidden };
}

// ------------------------------------------------------------------ ordenação

/** Chance de aparição COMPARÁVEL: só encontros selvagens com percentual conhecido; nunca soma entre jogos/métodos/locais/condições. */
export interface ChanceLine { wild: boolean; chance: number | null }
/** Métodos da PokéAPI que não são encontros selvagens (presente, ovo, único, troca com NPC): sem "chance de aparição". */
const NON_WILD_LINE = new Set(['Gift', 'Gift Egg', 'Only One', 'Npc Trade']);
export const isWildLine = (method: string) => !NON_WILD_LINE.has(method);
export const bestChance = (lines: readonly ChanceLine[]): number | null => {
  const v = lines.filter((l) => l.wild && l.chance !== null).map((l) => l.chance!);
  return v.length ? Math.max(...v) : null;
};

const bankRank = (b: string) => (b === 'none' ? 0 : b === 'optional' ? 1 : b === 'unknown' ? 2 : 3);
const DIRECT_ORDER: Record<Directness, number> = { direct: 0, indirect: 1 };

/**
 * Ordenação estável por critério; empates desempatam pela ordem do motor (`rank`). `effort` só ordena quando há dado suficiente
 * (hoje: nenhuma estimativa objetiva existe, então cai em etapas) e NUNCA exibe uma estimativa arbitrária.
 */
export function sortGuide(entries: readonly GuideEntry[], sort: GuideSort, opts: { chance?: ReadonlyMap<string, number | null>; prioritizeOwned?: boolean; preferOwnOt?: boolean } = {}): GuideEntry[] {
  const chance = (e: GuideEntry) => opts.chance?.get(e.id) ?? null;
  const cmp = (a: GuideEntry, b: GuideEntry): number => {
    if (opts.preferOwnOt && a.ot !== b.ot) return OT_OUTCOME_RANK[a.ot] - OT_OUTCOME_RANK[b.ot];
    if (opts.prioritizeOwned && a.owned !== b.owned) return a.owned === true ? -1 : b.owned === true ? 1 : 0;
    switch (sort) {
      case 'chance': { const ca = chance(a), cb = chance(b); if (ca !== cb) return ca === null ? 1 : cb === null ? -1 : cb - ca; break; }
      case 'steps': case 'effort': if (a.steps !== b.steps) return a.steps - b.steps; break;
      case 'direct': if (a.directness !== b.directness) return DIRECT_ORDER[a.directness] - DIRECT_ORDER[b.directness]; break;
      case 'owned': if (a.owned !== b.owned) return a.owned === true ? -1 : b.owned === true ? 1 : 0; break;
      case 'bank': if (bankRank(a.bank) !== bankRank(b.bank)) return bankRank(a.bank) - bankRank(b.bank); break;
    }
    return a.best.rank - b.best.rank || a.start.localeCompare(b.start);
  };
  return [...entries].sort(cmp);
}

export const CATEGORY_LABEL: Record<GuideCategory, string> = {
  direct: 'Obtenção direta', indirect: 'Obtenção indireta', evolution: 'Evolução', breeding: 'Reprodução', 'form-change': 'Alteração de forma', gift: 'Presentes', trade: 'Trocas',
  event: 'Eventos', distribution: 'Distribuições', accessory: 'Acessórios e serviços especiais', historical: 'Métodos históricos',
};
export const CATEGORY_ORDER: GuideCategory[] = ['direct', 'indirect', 'evolution', 'breeding', 'form-change', 'gift', 'trade', 'event', 'distribution', 'accessory', 'historical'];
export const markOf = (origin: string) => MARKS[groupOf(origin).mark];
export const catalogMethods = METHODS;
