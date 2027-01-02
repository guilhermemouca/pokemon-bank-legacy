import { classifyForm, isBlocked } from '../catalog/home-forms';
import { addWild, baseVg, coveredBy, speciesFacts, type EaseEnv, type Storable, type Wild, type WildIndex, wildKindOf } from '../domain/easiest';
import { titleCase } from '../domain/text';
import type { MethodPrefs } from '../progress/method-prefs';
import type { ProgressStore } from '../progress/store';
import { POSSESSED_STATES } from '../domain/movedex-owned';
import { loadEncounterGeneration, loadForms, loadPokemonTable, type Bootstrap } from './catalog';

/** Encontros por geração, já resumidos: o arquivo original não fica na memória. A geração 9 ainda não tem encontros nos dados. */
const LAST_ENCOUNTER_GEN = 8;
const wildByGen = new Map<number, Promise<WildIndex>>();
function wildOf(gen: number, data: Bootstrap): Promise<WildIndex> {
  let p = wildByGen.get(gen);
  if (!p) {
    p = loadEncounterGeneration(gen).then((shard) => {
      const index: WildIndex = new Map();
      const methods = new Map(data.core.encounterMethods.map((m) => [m.id, wildKindOf(m.identifier)]));
      addWild(index, shard, new Map(data.core.versions.map((v) => [v.id, v.versionGroupId])), (id) => methods.get(id) ?? null);
      return index;
    });
    wildByGen.set(gen, p);
    p.catch(() => wildByGen.delete(gen));
  }
  return p;
}

export interface Varieties { storable: Storable; /** Nome de exibição, com a forma quando há. */ nameOf: (pokemonId: number) => string }
/** Variedades que podem ir ao HOME, com o nome de cada uma. */
export async function loadVarieties(data: Bootstrap): Promise<Varieties> {
  const [table, forms] = await Promise.all([loadPokemonTable(), loadForms()]);
  const species = new Map(data.species.map((s) => [s.id, s]));
  const blocked = new Set<number>(), names = new Map<number, string>();
  for (const [id, info] of Object.entries(forms.species)) {
    const s = species.get(Number(id));
    for (const [key, pokemonId, kind] of info.f) {
      if (pokemonId === Number(id) || !s) continue;
      if (isBlocked(classifyForm(s.identifier, key, kind))) blocked.add(pokemonId);
      names.set(pokemonId, `${s.name} (${titleCase(key)})`);
    }
  }
  const storable = new Map(table.rows.filter((r) => !blocked.has(r[0])).map((r) => [r[0], r[1]]));
  return { storable, nameOf: (id) => names.get(id) ?? species.get(storable.get(id) ?? id)?.name ?? String(id) };
}

export async function loadEase(gens: Iterable<number>, data: Bootstrap, store: ProgressStore, prefs: MethodPrefs): Promise<EaseEnv> {
  const wild: WildIndex = new Map();
  for (const index of await Promise.all([...new Set(gens)].filter((g) => g <= LAST_ENCOUNTER_GEN).map((g) => wildOf(g, data)))) for (const [k, v] of index) wild.set(k, v);
  const ids = new Map(data.species.map((s) => [s.identifier, s.id]));
  const ownedSpecies = new Set<number>();
  for (const [key, goal] of store.entries()) { const id = ids.get(key.split('/')[0]!); if (id && POSSESSED_STATES.has(goal.state)) ownedSpecies.add(id); }
  const ownedGames = new Set(data.core.versions.filter((v) => prefs.ownedGames.some((g) => g.replace(/^(game|version):/, '').replace(/-vc$/, '') === v.identifier)).map((v) => baseVg(v.versionGroupId)));
  return { species: speciesFacts(data.species), wild, covered: coveredBy(wild), ownedSpecies, ownedGames: ownedGames.size ? ownedGames : null };
}

/** Geração do jogo-base → arquivo de dados. */
export const generationOf = (vg: number, data: Bootstrap) => data.core.versionGroups.find((g) => g.id === vg)?.generationId ?? 9;
/** "Scarlet / Violet": o nome das edições, sem expansões. */
export const gameName = (base: number, data: Bootstrap) => data.core.versions.filter((v) => v.versionGroupId === base).map((v) => v.name ?? titleCase(v.identifier)).join(' / ');
/** "selvagem, até 30%" ou "selvagem só em Ultra Moon, até 30%". Vazio quando os dados não trazem encontro. */
export function wildText(w: Wild | undefined, base: number, data: Bootstrap): string {
  if (!w) return '';
  const own = data.core.versions.filter((v) => v.versionGroupId === base), seen = data.core.versions.filter((v) => w.versions.includes(v.id));
  // "Shield: The Crown Tundra" também é Shield
  const has = own.filter((v) => seen.some((s) => s.id === v.id || (v.name !== null && s.name?.startsWith(`${v.name}:`))));
  const only = has.length && has.length < own.length ? ` só em ${has.map((v) => v.name ?? titleCase(v.identifier)).join(' e ')}` : '';
  return w.kind === 'fixed' ? `presente, fixo ou troca${only}` : w.kind === 'raid' ? `Max Raid ou Dynamax Adventure${only}` : `selvagem${only}${w.chance ? `, até ${w.chance}%` : ''}`;
}
