import type { AppCtx } from '../app/context';
import type { Bootstrap, SpeciesEntry } from '../data/catalog';
import { loadAbilities, loadAbilityMap, loadForms, loadMoveLearnMany, loadMoves, loadPokemonTable, loadSeed, loadSpeciesBank } from '../data/catalog';
import { loadHcCatalog } from '../catalog/hc';
import { loadMvCatalog } from '../catalog/mv';
import { loadAbCatalog } from '../catalog/ab';
import { loadSpCatalog, type SpEntry } from '../catalog/sp';
import { keyOfSubject } from '../progress/store';
import { POSSESSED_STATES } from '../domain/movedex-owned';
import { acceptedGroups, groupOf } from '../domain/origin-equivalence';
import { bankInfoOf, buildContexts, completionOf, evaluateChallenge, leavesOf, lifecycleOf, tiersOf } from '../domain/challenges';
import { abilityRowOf, buildAbilityViews } from '../domain/abilitydex';
import { buildViews, learnOptions, moveRowOf, type BankClass } from '../domain/movedex';
import { availabilityAt, enabledCategories, daysToBankEnd } from '../domain/special';
import { allRulesList } from '../modules/home-challenges/seed-view';
import { emptyNeed, type BankDep, type LearnOpt, type MethodStatus, type Objective, type OwnedUse, type PlannerModule } from '../domain/planner';
import type { BankDependency } from '../catalog/schema';
import { isMissing } from '../domain/evidence';

/**
 * Adaptadores do Capture Planner: cada módulo vira uma lista de `Objective` normalizados. Só os módulos selecionados são carregados
 * (catálogos e shards sob demanda). Nada aqui grava progresso. Cada adaptador reaproveita o domínio do próprio módulo.
 */
export interface PlannerEnv { app: AppCtx; bootstrap: Bootstrap; now: string; includeNotAssessed: boolean; modules: ReadonlySet<PlannerModule> }
export interface AdapterOutput { objectives: Objective[]; notes: string[]; counts: Record<PlannerModule, { confirmed: number; notAssessed: number }> }

const bankDepOf = (b: BankDependency | string | undefined): BankDep => (b === 'required' || b === 'optional' || b === 'none' ? b : 'unknown');
const bankOfClass = (c: BankClass): BankDep => (c === 'bank-documented' ? 'required' : c === 'alt-go' || c === 'alt-frlg-switch' ? 'optional' : c === 'switch' ? 'none' : 'unknown');
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Exemplares possuídos (Origin Living Dex) indexados por espécie. */
export function ownedIndex(env: PlannerEnv) {
  const bySpecies = new Map<string, { key: string; state: string; origin?: string }[]>();
  for (const [key, g] of env.app.store.entries()) {
    if (!POSSESSED_STATES.has(g.state)) continue;
    const sp = key.split('/')[0]!;
    bySpecies.set(sp, [...(bySpecies.get(sp) ?? []), { key, state: g.state, ...(g.obtainedOriginId ? { origin: g.obtainedOriginId } : {}) }]);
  }
  return bySpecies;
}

/** Possuídos que servem à espécie `target`: ela própria ou um ancestral evolutivo (evoluir). */
export function ownedLookup(env: PlannerEnv) {
  const idx = ownedIndex(env);
  const byId = new Map(env.bootstrap.species.map((s) => [s.id, s]));
  const byIdent = new Map(env.bootstrap.species.map((s) => [s.identifier, s]));
  return (target: string): OwnedUse[] => {
    const out: OwnedUse[] = [];
    let cur: SpeciesEntry | undefined = byIdent.get(target);
    let hops = 0;
    while (cur && hops < 4) {
      for (const o of idx.get(cur.identifier) ?? []) {
        out.push({
          key: o.key, species: cur.identifier, kind: hops === 0 ? 'same' : 'evolve', state: o.state, originSatisfied: 'unknown',
          actions: [...(hops > 0 ? [`Evoluir ${cur.name} até ${byIdent.get(target)?.name ?? target}`] : []), ...(o.state === 'obtained' ? ['Transferir para o HOME'] : [])],
        });
      }
      cur = cur.evolvesFromId ? byId.get(cur.evolvesFromId) : undefined;
      hops++;
    }
    return out;
  };
}

// ---------------------------------------------------------------- Origin Living Dex
async function dexObjectives(env: PlannerEnv): Promise<Objective[]> {
  const { store, methodPrefs } = env.app;
  const bank = await loadSpeciesBank().catch(() => ({} as Record<string, string>));
  const nameOf = new Map(env.bootstrap.species.map((s) => [s.identifier, s.name]));
  const out: Objective[] = [];
  const seen = new Set<string>();
  const push = (key: string, g: ReturnType<typeof store.get>, confirmed: boolean) => {
    const sp = key.split('/')[0]!;
    if (!nameOf.has(sp)) return;
    seen.add(key);
    const owned = g && g.state === 'obtained';
    const need = emptyNeed();
    need.ot = 'own';
    if (g?.desiredOriginId) need.origin = { groups: acceptedGroups(g.desiredOriginId, methodPrefs.equivalences) };
    if (g?.shiny) need.shiny = true;
    const b = bank[sp];
    out.push({
      id: `dex:${key}`, module: 'origin-living-dex', title: `${nameOf.get(sp)}${key.includes('/') ? ` (${key.split('/')[1]})` : ''} — Origin Living Dex`,
      assessment: confirmed ? 'confirmed' : 'not-assessed', species: sp, form: key.includes('/') ? key : null, need,
      bank: b === 'r' ? 'required' : b === 'n' ? 'none' : 'unknown', availability: 'unverified', grade: 'inferred',
      gaps: [...(g?.desiredOriginId ? [] : ['Origem desejada não escolhida na Origin Living Dex.']), ...(b === undefined ? ['Dependência do Bank da espécie não classificada.'] : [])],
      alternatives: [], ...(owned ? { action: 'Exemplar obtido, ainda não transferido ao HOME: transferir e conferir origem/OT.' } : {}),
    });
  };
  for (const [key, g] of store.entries()) {
    if (POSSESSED_STATES.has(g.state)) continue;
    // pendência/planejado COM objetivo persistido = confirmado pelo usuário; `obtained` ainda exige transferência
    push(key, g, true);
  }
  for (const [key, g] of store.entries()) if (g.state === 'obtained' && !seen.has(key)) push(key, g, true);
  if (env.includeNotAssessed) for (const s of env.bootstrap.species) if (!seen.has(s.identifier) && !store.get(s.identifier)) push(s.identifier, undefined, false);
  return out;
}

// ---------------------------------------------------------------- HOME Challenges
async function hcObjectives(env: PlannerEnv): Promise<Objective[]> {
  const { store, challenges } = env.app;
  const [cat, seed] = await Promise.all([loadHcCatalog(), loadSeed()]);
  const rules = allRulesList(seed);
  const ctx = buildContexts([...store.entries()].map(([, g]) => g), (id) => seed.rules.get(id), challenges.personalActions());
  const nameOf = new Map(env.bootstrap.species.map((s) => [s.identifier, s.name]));
  const out: Objective[] = [];
  for (const ch of cat.challenges) {
    const life = lifecycleOf(ch);
    if (life === 'unavailable' || life === 'hidden') continue;
    const tiers = tiersOf(ch);
    const confirmed = new Set(tiers.filter((t) => challenges.statusOfTier(ch.id, t) === 'registered'));
    if (completionOf(ch, confirmed) === 'completed') continue;
    const explicitPending = tiers.some((t) => challenges.statusOfTier(ch.id, t) === 'pending');
    if (!explicitPending && !env.includeNotAssessed) continue;
    const bank = bankInfoOf(ch, rules);
    const ev = evaluateChallenge(ch, ctx);
    if (ev.registered.status === 'satisfied') continue; // requisito já atendido: falta só confirmar no módulo
    const availability: MethodStatus = life === 'active' ? 'available' : life === 'legacy' ? 'conditional' : 'unverified';
    leavesOf(ch.requirement, ctx).forEach((leaf, i) => {
      if (leaf.registered === 'satisfied') return;
      const r = leaf.requirement;
      const base = { id: `hc:${ch.id}:${i}`, module: 'home-challenges' as const, title: `${ch.label} — HOME Challenge`, assessment: explicitPending ? 'confirmed' as const : 'not-assessed' as const, form: null, bank: bankDepOf(bank.dependency), availability, grade: bank.grade ?? 'unverified' as const, alternatives: [] as string[] };
      if (r.kind === 'registered') {
        const key = keyOfSubject(r.subjectId);
        if (!key) return;
        const sp = key.split('/')[0]!;
        const need = emptyNeed();
        const games = r.originGameIds ?? [];
        if (games.length) need.origin = { groups: [...new Set(games.map((g) => groupOf(g).id))], games: [...games] };
        const possessed = leaf.possessed === 'satisfied';
        out.push({ ...base, species: sp, form: key.includes('/') ? key : null, need, title: `${ch.label}: ${nameOf.get(sp) ?? sp}${games.length ? ` (origem exata: ${games.join(' ou ')})` : ''}`,
          gaps: [...(leaf.registered === 'unknown' ? ['Status do requisito desconhecido (dados incompletos).'] : []), ...(isMissing(ch.status) ? ['Status do desafio não verificado.'] : [])],
          ...(possessed ? { action: 'Já possuído com a origem pedida: falta registrar no HOME (transferir/conferir).' } : {}) });
      } else if (r.kind === 'action') {
        if (challenges.isActionDone(r.actionId)) return;
        out.push({ ...base, species: null, need: emptyNeed(), title: `${ch.label}: ação pessoal`, action: `Ação pessoal pendente (${r.actionId}).`, gaps: [] });
      } else if (r.kind === 'unverified') {
        out.push({ ...base, species: null, need: emptyNeed(), title: `${ch.label}: requisito não verificado`, availability: 'unverified', gaps: [`Requisito não verificado: ${r.text}`] });
      }
    });
  }
  return out;
}

// ---------------------------------------------------------------- Special Pokémon
async function specialObjectives(env: PlannerEnv): Promise<Objective[]> {
  const { special, specialPrefs } = env.app;
  const cat = await loadSpCatalog();
  const enabled = enabledCategories(cat, specialPrefs);
  const byDex = new Map(env.bootstrap.species.map((s) => [s.id, s.identifier]));
  const out: Objective[] = [];
  for (const e of cat.entries as SpEntry[]) {
    if (!enabled.has(e.category) || e.kind === 'temporary-form') continue;
    const st = special.statusOf(e.id);
    if (st === 'registered') continue;
    const confirmed = st === 'pending' && e.verification === 'verified';
    if (!confirmed && !env.includeNotAssessed) continue;
    const av = availabilityAt(e, env.now);
    const status: MethodStatus = e.verification === 'unverified' ? 'unverified' : av.status === 'available' ? (e.requires.originGameIds?.length || e.conditions.length ? 'conditional' : 'available') : av.status === 'ended' ? 'historical' : av.status === 'announced' ? 'future' : 'unverified';
    const need = emptyNeed();
    if (e.requires.shiny) need.shiny = true;
    if (e.requires.level) need.level = e.requires.level;
    need.ot = e.ot.policy === 'fixed' ? 'fixed' : e.ot.policy === 'any' ? 'any' : 'unknown';
    if (e.ot.name) need.otName = e.ot.name;
    if (e.requires.ability) need.ability = slug(e.requires.ability);
    if (e.requires.move) need.moves = [slug(e.requires.move)];
    const games = e.requires.originGameIds ?? [];
    if (games.length) need.origin = { groups: [...new Set(games.map((g) => groupOf(g).id))], games: [...games] };
    need.conditions = [...e.conditions, ...(e.requires.ball ? [`Poké Ball: ${e.requires.ball}`] : []), ...(e.requires.ribbon ? [`Fita: ${e.requires.ribbon}`] : []), ...(e.requires.name ? [`Apelido: ${e.requires.name}`] : [])];
    const sp = e.dex ? byDex.get(e.dex) ?? null : null;
    out.push({
      id: `sp:${e.id}`, module: 'special-pokemon', title: `${e.name} — Special Pokémon`, assessment: confirmed ? 'confirmed' : 'not-assessed', species: sp, form: null, need,
      bank: e.bank === 'required' ? 'required' : e.bank === 'optional' ? 'optional' : e.bank === 'none' ? 'none' : 'unknown', availability: status,
      ...(e.availability.closesAt ? { closesAt: e.availability.closesAt } : {}), grade: e.evidence.grade,
      gaps: [...e.gaps, ...(e.verification === 'unverified' ? ['Objetivo não verificado (lista de trabalho).'] : []), ...(e.dex ? [] : ['Espécie não identificada no catálogo.']),
        ...(av.bankClosed ? [`Método dependente do Bank: prazo encerrado (${daysToBankEnd(env.now)} dia(s)).`] : [])],
      alternatives: e.acquisition === 'announced-alternative' ? [`Alternativa anunciada: ${e.availability.note ?? e.name}`] : [],
      ...(e.kind === 'registration-only' ? { action: 'Registro exclusivo da Pokédex (QR/ação); não exige exemplar armazenado.' } : {}),
      howTo: e.howTo,
    });
  }
  return out;
}

// ---------------------------------------------------------------- Move Dex
async function moveObjectives(env: PlannerEnv, relevant: ReadonlySet<string>, progress: (m: string) => void): Promise<Objective[]> {
  const { moveDex } = env.app;
  const [moves, mv, seed, table] = await Promise.all([loadMoves(), loadMvCatalog(), loadSeed(), loadPokemonTable()]);
  const views = buildViews(moves.rows.map(moveRowOf), mv, seed.moveRegistrable);
  const speciesIdent = new Map(env.bootstrap.species.map((s) => [s.id, s.identifier]));
  const pk = new Map(table.rows.map((r) => [r[0], speciesIdent.get(r[1])]));
  const todo = views.filter((v) => v.eligibility === 'eligible').filter((v) => {
    const st = moveDex.statusOf(v.key);
    return st === 'pending' || (st === 'unassessed' && env.includeNotAssessed);
  });
  const out: Objective[] = [];
  let n = 0;
  // Cada shard (25 movimentos) é lido e parseado uma única vez, em vez de uma vez por movimento.
  const shards = await loadMoveLearnMany(todo.map((v) => v.row.id), { onShard: (d, t) => progress(`Move Dex: dados de aprendizado ${d}/${t}`) });
  for (const v of todo) {
    if (++n % 50 === 0) progress(`Move Dex: ${n}/${todo.length}`);
    const learners: Record<string, LearnOpt[]> = {};
    const all = new Set<string>();
    try {
      const slice = shards.get(v.row.id);
      if (!slice) throw new Error('shard indisponível');
      for (const o of learnOptions(slice, 1)) {
        const sp = pk.get(o.pokemonId);
        if (!sp) continue;
        all.add(sp);
        if (relevant.has(sp)) (learners[sp] ??= []).push({ vg: o.vg, level: o.level, method: o.method });
      }
    } catch { /* shard indisponível: o objetivo segue sem aprendizes e comunica a lacuna */ }
    const st = moveDex.statusOf(v.key);
    out.push({
      id: `mv:${v.key}`, module: 'move-dex', title: `${v.row.name} — Move Dex`, assessment: st === 'pending' ? 'confirmed' : 'not-assessed', species: null, form: null,
      need: { ...emptyNeed(), moves: [v.key] }, move: v.key, learners, learnersTotal: all.size, bank: bankOfClass(v.bank), availability: v.bank === 'switch' ? 'available' : v.bank === 'historical' ? 'historical' : v.bank === 'unknown' ? 'unverified' : 'conditional',
      grade: v.grade, gaps: all.size ? [] : ['Nenhum aprendiz encontrado nos dados da PokéAPI.'],
      alternatives: v.bank === 'alt-go' ? ['Alternativa documentada via Pokémon GO.'] : v.bank === 'alt-frlg-switch' ? ['Alternativa documentada via FireRed/LeafGreen (Switch).'] : [],
    });
  }
  return out;
}

// ---------------------------------------------------------------- Ability Dex
async function abilityObjectives(env: PlannerEnv, relevant: ReadonlySet<string>): Promise<Objective[]> {
  const { abilityDex } = env.app;
  const [a, map, pk, forms, sb, cat] = await Promise.all([loadAbilities(), loadAbilityMap(), loadPokemonTable(), loadForms(), loadSpeciesBank(), loadAbCatalog()]);
  const views = buildAbilityViews({
    rows: a.rows.map(abilityRowOf), map, pokemon: pk.rows, forms, speciesBank: sb, cat,
    speciesName: new Map(env.bootstrap.species.map((s) => [s.id, { identifier: s.identifier, name: s.name }])),
    vgGeneration: new Map(env.bootstrap.core.versionGroups.map((g) => [g.id, g.generationId])),
  });
  const out: Objective[] = [];
  for (const v of views) {
    if (v.eligibility !== 'eligible') continue;
    const st = abilityDex.statusOf(v.key);
    if (!(st === 'pending' || (st === 'unassessed' && env.includeNotAssessed))) continue;
    const holders: Record<string, { hidden: boolean; variety: string }[]> = {};
    const all = new Set<string>();
    const holdersAll: Record<string, { hidden: boolean; variety: string }[]> = {};
    for (const h of v.currentStorable) { all.add(h.speciesIdentifier); (holdersAll[h.speciesIdentifier] ??= []).push({ hidden: h.hidden, variety: h.identifier }); if (relevant.has(h.speciesIdentifier)) (holders[h.speciesIdentifier] ??= []).push({ hidden: h.hidden, variety: h.identifier }); }
    out.push({
      id: `ab:${v.key}`, module: 'ability-dex', title: `${v.name} — Ability Dex`, assessment: st === 'pending' ? 'confirmed' : 'not-assessed', species: null, form: null,
      need: { ...emptyNeed(), ability: v.key }, ability: v.key, holders, holdersTotal: all.size, holdersAll,
      bank: v.bank === 'bank-documented' || v.bank === 'bank-inferred' ? 'required' : v.bank === 'switch' ? 'none' : 'unknown',
      availability: v.bank === 'switch' ? 'available' : v.bank === 'historical' ? 'historical' : v.bank === 'unknown' ? 'unverified' : 'conditional', grade: v.grade,
      gaps: [...(all.size ? [] : ['Nenhuma variedade armazenável com a habilidade atual nos dados.']), ...(v.bank === 'bank-inferred' ? ['Dependência do Bank inferida, não documentada.'] : [])],
      alternatives: [],
    });
  }
  return out;
}

export async function loadObjectives(env: PlannerEnv, progress: (m: string) => void = () => {}): Promise<AdapterOutput> {
  const notes: string[] = [];
  const counts = Object.fromEntries((['origin-living-dex', 'home-challenges', 'move-dex', 'ability-dex', 'special-pokemon'] as PlannerModule[]).map((m) => [m, { confirmed: 0, notAssessed: 0 }])) as AdapterOutput['counts'];
  const safe = async (m: PlannerModule, label: string, f: () => Promise<Objective[]>): Promise<Objective[]> => {
    if (!env.modules.has(m)) return [];
    progress(`Lendo ${label}…`);
    try { return await f(); } catch (e) { notes.push(`${label}: falha ao carregar (${e instanceof Error ? e.message : String(e)}); módulo omitido do plano.`); return []; }
  };
  const [dex, hc, sp] = [await safe('origin-living-dex', 'Origin Living Dex', () => dexObjectives(env)), await safe('home-challenges', 'HOME Challenges', () => hcObjectives(env)), await safe('special-pokemon', 'Special Pokémon', () => specialObjectives(env))];
  // espécies relevantes para movimentos/habilidades: âncoras (objetivos de espécie) e possuídas — nunca o catálogo inteiro
  const relevant = new Set<string>([...dex, ...hc, ...sp].flatMap((o) => (o.species ? [o.species] : [])));
  for (const s of ownedIndex(env).keys()) relevant.add(s);
  const mv = await safe('move-dex', 'Move Dex', () => moveObjectives(env, relevant, progress));
  const ab = await safe('ability-dex', 'Ability Dex', () => abilityObjectives(env, relevant));
  const objectives = [...dex, ...hc, ...mv, ...ab, ...sp];
  for (const o of objectives) counts[o.module][o.assessment === 'confirmed' ? 'confirmed' : 'notAssessed']++;

  return { objectives, notes, counts };
}
