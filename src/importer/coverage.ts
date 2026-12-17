import type { Catalog } from '../catalog/schema';
import type { Candidate, ImportedView } from '../domain/origin-candidates';
import { isUsableGrade } from '../domain/evidence';
import type { Normalized } from './types';
import type { BreedingData } from './breeding';
import { makeBreedingIndex } from '../domain/breeding';

/** Relatório de cobertura. Números descrevem o que foi IMPORTADO; nada aqui afirma completude do domínio. */
export function buildCoverage(
  n: Normalized, catalog: Catalog, view: ImportedView, candidates: Map<string, Candidate[]>,
  spriteIds: ReadonlySet<number>, breeding: BreedingData | null = null,
) {
  const count = <T>(items: Iterable<T>, key: (x: T) => string) => {
    const m: Record<string, number> = {};
    for (const x of items) { const k = key(x); m[k] = (m[k] ?? 0) + 1; }
    return Object.fromEntries(Object.entries(m).sort());
  };
  const varieties = [...n.species.values()].flatMap((s) => s.varieties);
  const forms = varieties.flatMap((v) => v.forms);
  const versionById = new Map(n.core.versions.map((v) => [v.id, v]));
  const vgGen = new Map(n.core.versionGroups.map((v) => [v.id, v.generationId]));
  const genOf = (versionId: number) => vgGen.get(versionById.get(versionId)!.versionGroupId)!;

  const encByGen: Record<string, { rows: number; species: number; versions: number }> = {};
  const speciesWithEncounter = new Set<number>();
  for (const [gen, bySpecies] of [...n.encounters].sort((a, b) => a[0] - b[0])) {
    const versions = new Set<number>();
    let rows = 0;
    for (const [sid, list] of bySpecies) { rows += list.length; speciesWithEncounter.add(sid); list.forEach((r) => versions.add(r[1])); }
    encByGen[`g${gen}`] = { rows, species: bySpecies.size, versions: versions.size };
  }
  void genOf;

  const noEncounter = n.index.filter((r) => !speciesWithEncounter.has(r[0]));
  const noCandidates = n.index.filter((r) => (candidates.get(r[1]) ?? []).length === 0).map((r) => r[1]);
  const evolutionOnly = n.index.filter((r) => { const c = candidates.get(r[1]) ?? []; return c.length > 0 && c.every((x) => x.acquisition === 'evolution'); }).map((r) => r[1]);
  const all = [...candidates.values()].flat();
  const speciesWithRoute = new Set(all.filter((c) => c.routeStatus === 'rule-backed' || c.routeStatus === 'rule-unverified').map((c) => c.speciesId));

  const reg = (items: { registrable: unknown }[]) => {
    let yes = 0, no = 0;
    for (const x of items as { registrable: { value?: boolean; evidence?: { grade: Parameters<typeof isUsableGrade>[0] } } }[]) {
      if ('value' in x.registrable && x.registrable.evidence && isUsableGrade(x.registrable.evidence.grade)) x.registrable.value ? yes++ : no++;
    }
    return { confirmedRegistrable: yes, confirmedNotRegistrable: no };
  };
  const mv = reg(catalog.moves), ab = reg(catalog.abilities);
  const knownMoveIds = new Set(catalog.moves.map((m) => m.pokeapi?.id));
  const importedMoves = n.moves.length, importedAbilities = n.abilities.length;
  const mapped = n.core.versions.filter((v) => catalog.games.some((g) => g.id === `game:${v.identifier}`));

  // Variantes: formas/variedades NÃO herdam encontros da espécie-base; quantas têm encontro próprio importado?
  const pokemonWithEncounter = new Set<number>();
  for (const bySpecies of n.encounters.values()) for (const rows of bySpecies.values()) for (const r of rows) pokemonWithEncounter.add(r[0]);
  const storableVariants = [...n.species.values()].flatMap((s) => s.varieties.filter((v) => !v.isDefault && v.forms.some((f) => f.storable)));
  const withOwn = storableVariants.filter((v) => pokemonWithEncounter.has(v.id));
  const NAMED = ['rockruff-own-tempo', 'zygarde-10-power-construct', 'zygarde-50-power-construct', 'zygarde-complete', 'calyrex-ice', 'calyrex-shadow'];
  const namedVariants = Object.fromEntries(NAMED.map((id) => { const v = storableVariants.find((x) => x.identifier === id); return [id, v ? (pokemonWithEncounter.has(v.id) ? 'encontro próprio' : 'sem encontro próprio importado') : 'ausente'] as const; }));
  const hiddenVarieties = varieties.filter((v) => v.abilities.some((a) => a[1] === 1));
  const brIndex = breeding ? makeBreedingIndex(breeding) : null;
  const breedableLines = brIndex ? [...brIndex.lines.keys()].filter((r) => brIndex.lineGroups(r).length > 0).length : null;
  const speciesGainedByBreeding = [...candidates].filter(([, list]) => list.some((c) => c.acquisition === 'breeding')).length;
  const noEncounterBreedingOnly = [...candidates].filter(([, list]) => list.length > 0 && list.every((c) => c.acquisition === 'breeding' || c.acquisition === 'evolution') && list.some((c) => c.acquisition === 'breeding')).length;

  return {
    completeness: 'partial' as const,
    notice: 'Cobertura de dados importados e do catálogo complementar; NÃO implica que a coleção esteja completa nem que os itens sejam registráveis no HOME.',
    species: { total: n.species.size, byGeneration: count(n.index, (r) => `g${r[3]}`), flags: { baby: n.index.filter((r) => r[6] & 1).length, legendary: n.index.filter((r) => r[6] & 2).length, mythical: n.index.filter((r) => r[6] & 4).length } },
    varieties: { total: varieties.length, nonDefault: varieties.filter((v) => !v.isDefault).length, withDefaultSprite: varieties.filter((v) => spriteIds.has(v.id)).length },
    forms: { total: forms.length, byKind: count(forms, (f) => f.kind), storable: forms.filter((f) => f.storable).length, transient: forms.filter((f) => !f.storable).length },
    games: { generations: n.core.generations.length, regions: n.core.regions.length, versionGroups: n.core.versionGroups.length, versions: n.core.versions.length, versionsWithCatalogGame: mapped.length, catalogGames: catalog.games.length, byEdition: count(catalog.games, (g) => g.edition) },
    evolutions: { speciesWithEvolution: [...n.species.values()].filter((s) => s.evolvesTo.length).length, edges: [...n.species.values()].reduce((a, s) => a + s.evolvesTo.length, 0), conditional: [...n.species.values()].reduce((a, s) => a + s.evolvesTo.filter((e) => Object.keys(e.condition).length).length, 0) },
    encounters: { byGeneration: encByGen, speciesWithEncounter: speciesWithEncounter.size, speciesWithoutEncounter: noEncounter.length, locations: n.locations.locations.length, areas: n.locations.areas.length, conditionalRows: [...n.encounters.values()].reduce((a, m) => a + [...m.values()].reduce((b, l) => b + l.filter((r) => r[7].length).length, 0), 0), nullChanceRows: [...n.encounters.values()].reduce((a, m) => a + [...m.values()].reduce((b, l) => b + l.filter((r) => r[6] === null).length, 0), 0) },
    moves: { imported: importedMoves, ...mv, compatibilityUnknown: importedMoves - mv.confirmedRegistrable - mv.confirmedNotRegistrable, inComplementary: knownMoveIds.size, learnsetGenerations: n.learnsets.size },
    abilities: { imported: importedAbilities, ...ab, compatibilityUnknown: importedAbilities - ab.confirmedRegistrable - ab.confirmedNotRegistrable },
    homeRegistration: {
      registrationRules: catalog.registrationRules.length,
      rulesWithUsableEvidence: catalog.registrationRules.filter((r) => isUsableGrade(r.evidence.grade)).length,
      speciesRegistrationConfirmed: 0,
      note: 'Nenhuma espécie/forma tem registro no HOME confirmado por fonte; PokéAPI não é evidência de registrabilidade.',
    },
    originCandidates: {
      total: all.length,
      byProvenance: count(all, (c) => c.provenance),
      byRouteStatus: count(all, (c) => c.routeStatus),
      byVerdict: count(all, (c) => c.verdict),
      bankDependent: all.filter((c) => c.bankDependency === 'required').length,
      speciesWithRuleBackedRoute: speciesWithRoute.size,
      speciesWithoutCandidates: noCandidates.length,
      speciesOnlyEvolutionInherited: evolutionOnly.length,
    },
    acquisition: {
      candidatesByAcquisition: count(all, (c) => c.acquisition),
      breeding: { eggGroupDataSpecies: breeding ? Object.keys(breeding.species).length : 0, versionGroupsWithBreeding: breeding?.breedingVersionGroups.length ?? 0, breedableLines, speciesWithBreedingCandidate: speciesGainedByBreeding, speciesOnlyViaBreedingOrEvolution: noEncounterBreedingOnly },
      variants: { storableNonDefault: storableVariants.length, withOwnEncounter: withOwn.length, withoutOwnEncounter: storableVariants.length - withOwn.length, named: namedVariants },
      hiddenAbilities: { varietiesWithHidden: hiddenVarieties.length, note: 'Habilidade oculta vem da PokéAPI por variedade; o MÉTODO que a concede (Dream World, Patch etc.) não está nos dados importados.' },
      genderDifferenceSpecies: n.genderDifferences.length,
    },
    gaps: {
      speciesWithoutAcquisitionData: noCandidates,
      speciesWithoutEncounterButWithCandidates: noEncounter.filter((r) => !noCandidates.includes(r[1])).length,
      versionsWithoutCatalogGame: n.core.versions.length - mapped.length,
      /** Espécies sem dados de obtenção que constam numa Pokédex regional de jogo (presença confirmada; local de obtenção ausente). */
      gapSpeciesInRegionalDex: n.index.filter((r) => noCandidates.includes(r[1]) && n.dexPresence.has(r[0])).length,
      speciesWithRegionalDex: n.dexPresence.size,
    },
  };
}

type Coverage = ReturnType<typeof buildCoverage>;
const kv = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(' · ');

/** Markdown gerado (não editar à mão): `docs/COVERAGE.md`. */
export function renderCoverageMarkdown(c: Coverage, meta: { revision: string; revisionDate: string }): string {
  const enc = Object.entries(c.encounters.byGeneration).map(([g, v]) => `| ${g} | ${v.rows} | ${v.species} | ${v.versions} |`).join('\n');
  const gaps = c.gaps.speciesWithoutAcquisitionData;
  return `# COVERAGE — Cobertura dos dados importados

> Arquivo **gerado** por \`npm run data:build\` (revisão PokéAPI CSV \`${meta.revision.slice(0, 10)}\`, ${meta.revisionDate.slice(0, 10)}). Não editar à mão.
> ${c.notice}

**Coleção: PARCIAL.** Nenhum percentual de progresso deve ser exibido como conclusão integral enquanto houver lacunas abaixo.

## Espécies, variedades e formas
- Espécies (Pokédex Nacional): **${c.species.total}** (${kv(c.species.byGeneration)}); bebês ${c.species.flags.baby}, lendários ${c.species.flags.legendary}, míticos ${c.species.flags.mythical}.
- Variedades (\`pokemon\`): **${c.varieties.total}** (${c.varieties.nonDefault} não padrão); com sprite padrão referenciável: ${c.varieties.withDefaultSprite}.
- Formas (\`pokemon_forms\`): **${c.forms.total}** (${kv(c.forms.byKind)}); armazenáveis ${c.forms.storable}, transformações temporárias (Mega/batalha) ${c.forms.transient}. Armazenável **não** implica registrável no HOME.

## Jogos
${c.games.generations} gerações · ${c.games.regions} regiões · ${c.games.versionGroups} grupos de versões · **${c.games.versions}** versões importadas; ${c.games.versionsWithCatalogGame} com jogo no catálogo complementar (origens, VC e relançamentos só existem no complementar: ${kv(c.games.byEdition)}).

## Encontros importados
| Geração | Linhas | Espécies | Versões |
|---|---|---|---|
${enc}

Espécies com ao menos um encontro: ${c.encounters.speciesWithEncounter}; sem encontro importado: ${c.encounters.speciesWithoutEncounter}. Linhas condicionais: ${c.encounters.conditionalRows}; linhas sem probabilidade: ${c.encounters.nullChanceRows}. Locais ${c.encounters.locations}, áreas ${c.encounters.areas}. Ausência de encontro **não** significa obtenção impossível.

## Evoluções
${c.evolutions.speciesWithEvolution} espécies com evolução, ${c.evolutions.edges} arestas (${c.evolutions.conditional} com condição).

## Movimentos e habilidades
- Movimentos importados: **${c.moves.imported}**; registráveis no HOME confirmados ${c.moves.confirmedRegistrable}, não registráveis confirmados ${c.moves.confirmedNotRegistrable}, compatibilidade desconhecida **${c.moves.compatibilityUnknown}**. Aprendizagem por grupo de versões em ${c.moves.learnsetGenerations} gerações.
- Habilidades importadas: **${c.abilities.imported}**; confirmadas registráveis ${c.abilities.confirmedRegistrable}, não registráveis ${c.abilities.confirmedNotRegistrable}, desconhecidas **${c.abilities.compatibilityUnknown}**.

## Registro no HOME
${c.homeRegistration.registrationRules} regras de registro no catálogo complementar (${c.homeRegistration.rulesWithUsableEvidence} com evidência utilizável). ${c.homeRegistration.note}

## Candidatos de obtenção (Origin Living Dex)
Total ${c.originCandidates.total}. Proveniência: ${kv(c.originCandidates.byProvenance)}. Rota: ${kv(c.originCandidates.byRouteStatus)}. Veredito: ${kv(c.originCandidates.byVerdict)}. Dependem do Bank: ${c.originCandidates.bankDependent}. Espécies com rota amparada por regra: ${c.originCandidates.speciesWithRuleBackedRoute}.

## Métodos de obtenção derivados (Tarefa 015)
- Candidatos por tipo de obtenção: ${kv(c.acquisition.candidatesByAcquisition)}.
- Reprodução (grupos de ovos importados): ${c.acquisition.breeding.eggGroupDataSpecies} espécies com dados; ${c.acquisition.breeding.versionGroupsWithBreeding} grupos de versões com reprodução (lista explícita de jogos; golpes de ovo só verificam); ${c.acquisition.breeding.breedableLines ?? 'n/d'} linhagens que se reproduzem; ${c.acquisition.breeding.speciesWithBreedingCandidate} espécies com candidato por ovo (cenário único: ovo produzido, recebido e chocado no mesmo jogo pelo mesmo treinador; demais cenários condicionais).
- Variantes armazenáveis não padrão: ${c.acquisition.variants.storableNonDefault}; com encontro próprio importado ${c.acquisition.variants.withOwnEncounter}; **sem encontro próprio ${c.acquisition.variants.withoutOwnEncounter}** (não herdam a rota da espécie-base). Específicas: ${Object.entries(c.acquisition.variants.named).map(([k, v]) => `${k}: ${v}`).join('; ')}.
- Variedades com habilidade oculta: ${c.acquisition.hiddenAbilities.varietiesWithHidden}. ${c.acquisition.hiddenAbilities.note} Espécies com diferença visual de gênero: ${c.acquisition.genderDifferenceSpecies}.

## Lacunas que exigem complementação
- **${gaps.length} espécies sem dados de obtenção** (nenhum encontro importado, evolução herdável nem caminho complementar): ${gaps.slice(0, 12).join(', ')}${gaps.length > 12 ? ', …' : ''}. Predominam espécies da Gen IX: a tabela de encontros da PokéAPI não cobre Scarlet/Violet nem Legends: Z-A.
- Pokédex regionais (PokéAPI): ${c.gaps.speciesWithRegionalDex} espécies constam em ao menos uma; ${c.gaps.gapSpeciesInRegionalDex} das espécies sem dados de obtenção têm presença confirmada em jogo (sem local de obtenção). Presença na Pokédex não prova obtenibilidade nem registro.
- ${c.gaps.versionsWithoutCatalogGame} versões importadas sem jogo no catálogo complementar (sem Origin Mark nem regras de rota).
- Rotas ao HOME só existem para Gen I/II VC (Time Capsule/Transporter/Bank), BDSP e GO; demais jogos ficam como *sem regra conhecida* (\`gap\`).
- Registrabilidade no HOME de movimentos, habilidades, espécies e formas: ver seções acima (quase tudo desconhecido).
- Encontros de VC assumidos iguais aos do cartucho (inferência marcada em \`notes\`).
`;
}
