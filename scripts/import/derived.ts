import { generateCandidates, type ImportedView } from '../../src/domain/origin-candidates';
import { seedCatalogRaw } from '../../src/catalog/seed';
import { validateCatalog } from '../../src/catalog/validate';
import { buildCoverage, renderCoverageMarkdown } from '../../src/importer/coverage';
import { stableStringify } from '../../src/importer/shards';
import type { Normalized, Tables } from '../../src/importer/types';
import { buildBreeding, type BreedingData } from '../../src/importer/breeding';
import { makeBreedingIndex, type VersionPresence } from '../../src/domain/breeding';

export function importedView(n: Normalized, breedingData?: BreedingData | null): ImportedView {
  const vgGen = new Map(n.core.versionGroups.map((g) => [g.id, g]));
  const methodById = new Map(n.core.encounterMethods.map((m) => [m.id, m.identifier]));
  const versionById = new Map(n.core.versions.map((v) => [v.id, v]));
  const bySpecies = new Map<number, Map<string, string[]>>();
  for (const bySid of n.encounters.values()) {
    for (const [sid, rows] of bySid) {
      const m = bySpecies.get(sid) ?? new Map<string, string[]>();
      for (const r of rows) {
        const ident = versionById.get(r[1])!.identifier;
        m.set(ident, [...new Set([...(m.get(ident) ?? []), methodById.get(r[3])!])].sort());
      }
      bySpecies.set(sid, m);
    }
  }
  const speciesById = new Map(n.index.map((r) => [r[0], r[1]]));
  let breeding: ImportedView['breeding'];
  if (breedingData) {
    const index = makeBreedingIndex(breedingData);
    const presenceByVersion = new Map<string, VersionPresence>();
    const byVer = new Map<string, Set<string>>();
    // Presença para reprodução = só a FORMA-BASE (pokemon.id < 10000): uma forma regional presente não prova um genitor da forma-base (o ovo segue a forma da mãe).
    const baseVersions = new Map<number, Set<string>>();
    for (const bySid of n.encounters.values()) for (const [sid, rows] of bySid) for (const r of rows) if (r[0] < 10000) { const set = baseVersions.get(sid) ?? new Set<string>(); set.add(versionById.get(r[1])!.identifier); baseVersions.set(sid, set); }
    for (const [sid, m] of bySpecies) for (const ident of m.keys()) { if (!baseVersions.get(sid)?.has(ident)) continue; const set = byVer.get(ident) ?? new Set<string>(); set.add(speciesById.get(sid)!); byVer.set(ident, set); }
    const regional = new Set<string>();
    for (const [sid, detail] of n.species) for (const vr of detail.varieties) if (/-(alola|galar|hisui|paldea)(-|$)/.test(vr.identifier)) regional.add(speciesById.get(sid)!);
    for (const [ident, present] of byVer) {
      const male = new Set<number>();
      let ditto = false;
      for (const s of present) {
        if (index.isDitto(s)) { ditto = true; continue; }
        if (index.hasMale(s) && !index.genderless(s)) for (const g of breedingData.species[s]![2]) male.add(g);
      }
      presenceByVersion.set(ident, { ditto, maleByGroup: male, present });
    }
    const empty: VersionPresence = { ditto: false, maleByGroup: new Set(), present: new Set() };
    const vgOf = new Map(n.core.versions.map((v) => [v.identifier, v.versionGroupId]));
    breeding = { index, presence: (v) => presenceByVersion.get(v) ?? empty, versionGroupOf: (v) => vgOf.get(v) ?? -1, hasRegionalForm: (s) => regional.has(s) };
  }
  return {
    ...(breeding ? { breeding } : {}),
    versions: n.core.versions.map((v) => ({ id: v.id, identifier: v.identifier, generationId: vgGen.get(v.versionGroupId)!.generationId, regionIds: vgGen.get(v.versionGroupId)!.regionIds })),
    generationRegion: new Map(n.core.generations.filter((g) => g.regionId !== null).map((g) => [g.id, g.regionId!])),
    species: n.index.map((r) => ({ id: r[0], identifier: r[1], generationId: r[3], evolvesFromId: r[4] || null })),
    encounterMethods: (id) => bySpecies.get(id) ?? new Map(),
  };
}

export const ORIGIN_COLUMNS = ['rank', 'origin', 'start', 'acquisition', 'viaSpecies', 'routeStatus', 'hops', 'verdict', 'pendingFacts', 'grade', 'availability', 'bank', 'provenance', 'methods', 'notes', 'pathId'] as const;

export async function buildDerived(n: Normalized, files: Map<string, string>, source: { revision: string; revisionDate: string }, tables?: Tables) {
  const validated = validateCatalog(seedCatalogRaw);
  if (!validated.catalog) throw new Error(`catálogo complementar inválido: ${JSON.stringify(validated.issues.slice(0, 3))}`);
  const catalog = validated.catalog;
  const breedingData = tables ? buildBreeding(tables, n) : null;
  const view = importedView(n, breedingData);
  const candidates = generateCandidates({ catalog }, view);

  // Candidatos em shards por espécie (carregamento sob demanda).
  const buckets = new Map<string, Record<string, unknown>>();
  for (const sp of view.species) {
    const rows = (candidates.get(sp.identifier) ?? []).map((c) => [
      c.rank, c.origin, c.start, c.acquisition, c.viaSpeciesId?.slice(8) ?? null, c.routeStatus, c.hops, c.verdict, c.pendingFacts, c.grade, c.availability, c.bankDependency, c.provenance, c.methods, c.notes, c.pathId ?? null,
    ]);
    const f = `origins/s${String(Math.floor((sp.id - 1) / 100)).padStart(2, '0')}.json`;
    const b = buckets.get(f) ?? { columns: ORIGIN_COLUMNS, species: {} };
    (b.species as Record<string, unknown>)[sp.identifier] = rows;
    buckets.set(f, b);
  }
  const out = new Map<string, string>();
  for (const [f, b] of [...buckets].sort()) out.set(f, stableStringify(b));
  if (breedingData) out.set('breeding.json', stableStringify(breedingData));
  // Origem preferencial (rank 1 do motor) por espécie: índice leve para a Origin Mark desejada das células (sem carregar os shards de origens).
  out.set('preferred.json', stableStringify(Object.fromEntries(view.species.map((sp) => [sp.identifier, candidates.get(sp.identifier)?.[0]?.origin ?? null]))));

  // Dependência do Bank por espécie (resumo do motor de transferência): n = alguma rota sem Bank; r = só rotas com Bank; u = indeterminada.
  out.set('speciesbank.json', stableStringify(Object.fromEntries(view.species.map((sp) => {
    const banks = (candidates.get(sp.identifier) ?? []).map((c) => c.bankDependency);
    return [sp.identifier, banks.includes('none') ? 'n' : banks.includes('required') ? 'r' : 'u'];
  }))));

  const spriteIds = new Set<number>((JSON.parse(files.get('sprites.json')!) as { defaultFront: number[] }).defaultFront);
  const coverage = buildCoverage(n, catalog, view, candidates, spriteIds, breedingData);
  out.set('coverage.json', stableStringify(coverage));

  return {
    files: out,
    docs: new Map<string, string>([['docs/COVERAGE.md', renderCoverageMarkdown(coverage, source)]]),
    counts: { species: n.species.size, varieties: coverage.varieties.total, forms: coverage.forms.total, versions: n.core.versions.length, moves: n.moves.length, abilities: n.abilities.length, originCandidates: coverage.originCandidates.total },
  };
}
