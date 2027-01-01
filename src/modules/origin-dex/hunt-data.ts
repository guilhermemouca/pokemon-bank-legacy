import { useEffect, useMemo, useState } from 'react';
import { loadEncounters, loadLocations, loadMoves, loadOrigins, loadSpeciesDetail, type Bootstrap } from '../../data/catalog';
import { decodeCandidates, encounterLines, isObtainedState, isWildMethod } from '../../data/origins-view';
import type { BoxEntry, BoxLayout } from '../../domain/boxes';
import { candidateFits } from '../../domain/dex-target';
import { evolutionTexts, evolutionsTo, type Evolution } from '../../domain/evolution-text';
import type { Family } from '../../domain/families';
import { buildGuide, type GuideEntry } from '../../domain/guide';
import { mergePlaces, easiestFirst, relevantEvolutions, type Place } from '../../domain/hunt-plan';
import { groupOf } from '../../domain/origin-equivalence';
import { rankSpots, type Spot } from '../../domain/rank-spots';
import type { MethodPrefs } from '../../progress/method-prefs';
import type { ProgressStore } from '../../progress/store';
import { readOff } from './CaptureLocations';
import { editionOf, readEncounters } from './encounter-info';

/** Formas sem variedade própria na PokéAPI não herdam os encontros da espécie (D-024). */
export const hasOwnEncounters = (e: BoxEntry) => e.kind !== 'form' || e.pokemonId !== e.speciesId;

/** Como cada membro da família evolui do anterior, em frases curtas. Chave: objetivo de destino. */
export function useEvolutionTexts(family: Family | undefined, desired: string | undefined, core: Bootstrap['core']) {
  const [texts, setTexts] = useState<ReadonlyMap<string, string[]> | null>(null);
  const members = family?.members;
  const id = members?.map((m) => m.entry.key).join(',');
  useEffect(() => {
    let alive = true;
    setTexts(null);
    void (async () => {
      const byKey = new Map(members?.map((m) => [m.entry.key, m.entry]));
      const generation = desired ? groupOf(desired).generation : null;
      const generationOf = (e: Evolution) => core.versionGroups.find((g) => g.id === e.versionGroupId)?.generationId;
      const links = await Promise.all((members ?? []).flatMap((m) => {
        const from = m.from ? byKey.get(m.from) : undefined;
        return from ? [loadSpeciesDetail(from.speciesId).then((d) => ({ key: m.entry.key, list: relevantEvolutions(evolutionsTo(m.entry, (d?.evolvesTo ?? []) as unknown as Evolution[]), generationOf, generation) }))] : [];
      }));
      const needs = (k: string) => links.some((l) => l.list.some((e) => e.condition[k]));
      const [moves, locations] = await Promise.all([needs('knownMoveId') ? loadMoves().then((m) => new Map(m.rows.map((r) => [r[0], r[2] ?? r[1]])), () => null) : null,
        needs('locationId') ? loadLocations().then((l) => new Map(l.locations.map((r) => [r[0], r[2] ?? r[1]])), () => null) : null]);
      if (alive) setTexts(new Map(links.map((l) => [l.key, evolutionTexts(l.list, { move: (n) => moves?.get(n), location: (n) => locations?.get(n) })])));
    })().catch(() => { if (alive) setTexts(new Map()); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, desired, core]);
  return texts;
}

export interface Source { entry: BoxEntry; places: Place[]; fixed: Spot[]; failed: boolean }
/** Onde pegar este objetivo e, subindo a família, a primeira pré-evolução que aparece na mesma origem. */
export function useSources(entry: BoxEntry, guide: GuideEntry[], ready: boolean, family: Family | undefined, desired: string | undefined, core: Bootstrap['core'], prefs: MethodPrefs) {
  const [sources, setSources] = useState<Source[] | null>(null);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    setSources(null);
    void (async () => {
      const off = readOff();
      const read = async (e: BoxEntry, entries: GuideEntry[]): Promise<Source> => {
        if (!hasOwnEncounters(e)) return { entry: e, places: [], fixed: [], failed: false };
        const info = await readEncounters(entries, e.speciesId, e.pokemonId, core, () => alive);
        // Para a fêmea o percentual não é mostrado, mas o lugar em que a espécie mais aparece continua sendo o melhor.
        const ranked = rankSpots(info.spots, off, '');
        // Todos os jogos desligados no guia não pode significar “não aparece”.
        return { entry: e, places: mergePlaces(easiestFirst(ranked.length ? ranked : rankSpots(info.spots, new Set(), '')), { ignoreChance: e.kind === 'female' }), fixed: info.fixed, failed: info.failed };
      };
      const out = [await read(entry, guide)];
      const byKey = new Map(family?.members.map((m) => [m.entry.key, m]));
      let from = byKey.get(entry.key)?.from;
      while (from && desired && alive) {
        const parent = byKey.get(from);
        if (!parent) break;
        const e = parent.entry;
        const cands = decodeCandidates(await loadOrigins(e.speciesIdentifier, e.speciesId)).filter((c) => candidateFits(e, c.origin, c.pathId));
        const found = await read(e, buildGuide(cands, { desired, prefs }).entries);
        out.push(found);
        if (found.places.length || found.fixed.length) break;
        from = parent.from;
      }
      if (alive) setSources(out);
    })().catch(() => { if (alive) setSources([{ entry, places: [], fixed: [], failed: true }]); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, guide, ready, family?.id, desired, core, prefs]);
  return sources;
}

/** Outros objetivos que faltam no mesmo lugar e jogo. Espera um instante para não pesar ao passar rápido pelas fichas. */
export function useNearby(place: Place | undefined, self: string, layout: BoxLayout, store: ProgressStore, core: Bootstrap['core']) {
  const [found, setFound] = useState<BoxEntry[] | null>(null);
  const id = place?.id;
  useEffect(() => {
    setFound(null);
    if (!place) return;
    let alive = true;
    const timer = window.setTimeout(() => void (async () => {
      const { version, generation } = editionOf(place.game, core);
      if (!version || !generation) return;
      const wanted = [...layout.entries.values()].filter((e) => e.key !== self && hasOwnEncounters(e) && !isObtainedState(store.stateOf(e.key)));
      const species = [...new Set(wanted.map((e) => e.speciesId))];
      const [loc, rows] = await Promise.all([loadLocations(), Promise.all(species.map((s) => loadEncounters(s, generation)))]);
      if (!alive) return;
      const here = new Set<number>();
      for (const list of rows) for (const l of encounterLines(list, version.id, core, loc))
        if (l.locationSlug === place.slug && l.area === place.spot.line.area && isWildMethod(l.method)) here.add(l.pokemonId);
      setFound(wanted.filter((e) => here.has(e.pokemonId)));
    })().catch(() => { if (alive) setFound([]); }), 350);
    return () => { alive = false; window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, self, layout, store, core]);
  return useMemo(() => found?.filter((e) => !isObtainedState(store.stateOf(e.key))) ?? null, [found, store]);
}
