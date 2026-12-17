import { describe, expect, it } from 'vitest';
import { generateCandidates, graphRules, type ImportedView, type SpeciesInfo } from '../src/domain/origin-candidates';
import { expandRuleTemplates } from '../src/catalog/templates';
import { summarizeProgress } from '../src/domain/coverage';
import { validate } from '../src/schema/core';
import { transferRuleSchema } from '../src/catalog/schema';
import { catalog } from './helpers';

// Visão SINTÉTICA dos dados importados (identificadores reais de versão/espécie só para casar com o catálogo).
const versions = ['red', 'blue', 'yellow', 'gold', 'silver', 'crystal', 'ruby', 'brilliant-diamond'].map((identifier, i) => ({
  id: i + 1, identifier, generationId: i < 3 ? 1 : i < 6 ? 2 : i === 6 ? 3 : 8, regionIds: [i < 3 ? 1 : i < 6 ? 2 : i === 6 ? 3 : 4],
}));
const sp = (id: number, identifier: string, generationId: number, evolvesFromId: number | null = null): SpeciesInfo => ({ id, identifier, generationId, evolvesFromId });
const species = [
  sp(10, 'caterpie', 1), sp(151, 'mew', 1), sp(172, 'pichu', 2), sp(25, 'pikachu', 1, 172), sp(327, 'spinda', 3),
  sp(900, 'only-in-crystal', 1), sp(901, 'gen2-only', 2), sp(902, 'no-data', 5), sp(133, 'eevee', 1), sp(700, 'sylveon', 6, 133),
];
const encounters: Record<number, Record<string, string[]>> = {
  10: { red: ['walk'], crystal: ['walk'] },
  151: { emerald: ['only-one'] },
  172: { gold: ['gift'] },
  327: { 'brilliant-diamond': ['walk'], ruby: ['walk'] },
  900: { crystal: ['walk'] },
  901: { gold: ['walk'] },
  133: { red: ['gift'] },
};
const view: ImportedView = {
  versions,
  generationRegion: new Map([[1, 1], [2, 2], [3, 3]]),
  species,
  encounterMethods: (id) => new Map(Object.entries(encounters[id] ?? {})),
};
const gen = () => generateCandidates({ catalog }, view);
const origins = (id: string) => (gen().get(id) ?? []).map((c) => `${c.origin}<-${c.start}`);

describe('Geração de candidatos de obtenção (Origin Living Dex)', () => {
  it('descobre rota indireta: captura em Gen II → Time Capsule → Gen I (regra genérica, sem regra por espécie)', () => {
    const c = gen().get('only-in-crystal')!;
    const viaGen1 = c.find((x) => x.start === 'game:crystal-vc' && x.origin === 'game:yellow-vc');
    expect(viaGen1).toBeDefined();
    expect(viaGen1!.hops[0]).toMatch(/^rule:time-capsule-gen2-to-gen1:crystal-vc-/);
    expect(viaGen1!.hops.at(-1)).toBe('rule:bank-to-home');
    // o exemplar ainda precisa cumprir as condições da troca: nada é presumido
    expect(viaGen1!.pendingFacts).toEqual(expect.arrayContaining(['holdsMail', 'knowsGenIIMove', 'partyHasGenIIOnly']));
    expect(viaGen1!.verdict).toBe('unverified');
    expect(viaGen1!.provenance).toBe('engine-inferred');
    expect(viaGen1!.grade).toBe('inferred');
  });
  it('espécie introduzida na Gen II não passa para Gen I (elegibilidade por geração de introdução)', () => {
    const c = gen().get('gen2-only')!;
    expect(c.every((x) => !['game:red-vc', 'game:blue-vc', 'game:yellow-vc'].includes(x.origin))).toBe(true);
    expect(c.some((x) => x.origin === 'game:gold-vc' && x.routeStatus === 'rule-backed')).toBe(true);
  });
  it('generaliza por modelo: jogos sem regra explícita herdam as regras comuns', () => {
    const rules = expandRuleTemplates(catalog.ruleTemplates);
    expect(rules).toHaveLength(9 + 9 + 2 + 2 + 84) // 84 = modelos da Tarefa 007 (Pal Park, Poké Transfer, Transporter Gen V, Bank Gen VI/VII, Switch→HOME, cabo GCN–GBA);
    expect(rules.every((r) => validate(transferRuleSchema, r).ok)).toBe(true);
    expect(new Set(rules.map((r) => r.id)).size).toBe(rules.length);
    expect(origins('only-in-crystal')).toContain('game:blue-vc<-game:crystal-vc');
  });
  it('rota de caso (scope: case) não substitui a genérica no grafo, mas é preservada no catálogo', () => {
    const adj = graphRules(catalog);
    const edge = (adj.get('game:crystal-vc') ?? []).filter((r) => r.to === 'game:red-vc').map((r) => r.id);
    expect(edge).toEqual(['rule:time-capsule-gen2-to-gen1:crystal-vc-red-vc']);
    expect(catalog.transferRules.find((r) => r.id === 'rule:time-capsule-crystal-vc-to-red-vc')?.scope).toBe('case');
  });
  it('Caterpie: caminho complementar verificado tem precedência sobre o equivalente inferido pelo motor', () => {
    const c = gen().get('caterpie')!;
    const same = c.filter((x) => x.origin === 'game:red-vc' && x.start === 'game:crystal-vc');
    expect(same).toHaveLength(1);
    expect(same[0]).toMatchObject({ provenance: 'complementary', pathId: 'path:caterpie:red-vc', grade: 'documented' });
    // direto em Red VC também é alternativa, ordenada por geração/jogo
    expect(c.find((x) => x.origin === 'game:red-vc' && x.start === 'game:red-vc')?.hops).toEqual(['rule:transporter-red-vc-to-bank', 'rule:bank-to-home']);
    expect(c.map((x) => x.rank)).toEqual(c.map((_, i) => i + 1));
    expect(c[0]!.origin).toBe('game:red-vc');
  });
  it('distingue cartucho, Virtual Console e jogos fora do catálogo', () => {
    const c = gen().get('caterpie')!;
    const cart = c.find((x) => x.start === 'game:red')!;
    const vc = c.find((x) => x.start === 'game:red-vc' && x.origin === 'game:red-vc')!;
    expect(cart.routeStatus).toBe('gap'); // cartucho de Gen I não tem rota documentada ao HOME
    expect(vc.routeStatus).toBe('rule-backed');
    expect(vc.notes).toContain('encounter-assumed-same-as-cartridge');
    expect(gen().get('spinda')!.find((x) => x.origin === 'game:ruby')).toMatchObject({ originInCatalog: true, routeStatus: 'rule-backed' });
  });
  it('rotas sem regra ficam como lacuna (gap), nunca como impossibilidade', () => {
    for (const c of gen().get('spinda')!.filter((x) => x.routeStatus === 'gap' && x.provenance === 'engine-inferred')) {
      expect(c.verdict).toBe('unverified');
      expect(c.availability).toBe('unknown');
    }
  });
  it('Spinda: restrições de transferência são exceção complementar e bloqueiam a rota por BDSP', () => {
    const c = gen().get('spinda')!;
    const bd = c.find((x) => x.start === 'game:brilliant-diamond')!;
    expect(bd).toMatchObject({ provenance: 'complementary', routeStatus: 'blocked', verdict: 'denied', availability: 'impossible' });
    expect(bd.reasons).toContain('species-blocked');
    expect(c.filter((x) => x.provenance === 'complementary' && x.availability === 'impossible').map((x) => x.origin).sort())
      .toEqual(['game:brilliant-diamond', 'game:pokemon-go', 'game:shining-pearl']);
    expect(c.at(-1)!.routeStatus === 'blocked' || c.at(-1)!.availability === 'impossible').toBe(true); // bloqueadas ao final
  });
  it('o motor também bloqueia sozinho (sem o caminho complementar), pela regra de exceção da aresta', () => {
    const bare = { ...catalog, paths: catalog.paths.filter((p) => p.subjectId !== 'species:spinda') };
    const bd = generateCandidates({ catalog: bare }, view).get('spinda')!.find((x) => x.start === 'game:brilliant-diamond')!;
    expect(bd).toMatchObject({ provenance: 'engine-inferred', routeStatus: 'blocked', verdict: 'denied' });
    expect(bd.reasons).toContain('species-blocked');
  });
  it('Mew: sem encontro convencional; origens vêm de eventos complementares, sem tornar o resto impossível', () => {
    const c = gen().get('mew')!;
    expect(c.filter((x) => x.provenance === 'engine-inferred').flatMap((x) => x.methods)).toEqual(['only-one']);
    expect(c.filter((x) => x.provenance === 'complementary').map((x) => x.origin)).toEqual(expect.arrayContaining(['game:red-vc', 'game:crystal-vc', 'game:legends-arceus']));
    expect(c.find((x) => x.origin === 'game:red-vc')!.availability).toBe('event-ended');
    expect(c.find((x) => x.origin === 'game:red-vc')!.pendingFacts).toContain('mewLegitDistribution');
  });
  it('evolução de espécie de geração anterior herda origens como inferência', () => {
    const c = gen().get('pikachu')!;
    const inherited = c.find((x) => x.acquisition === 'evolution')!;
    expect(inherited).toMatchObject({ viaSpeciesId: 'species:pichu', grade: 'inferred', origin: 'game:gold-vc' });
    expect(inherited.notes).toContain('evolution-inherits-origin-inferred');
    const syl = gen().get('sylveon')!;
    expect(syl.some((x) => x.origin === 'game:red-vc' && x.acquisition === 'evolution')).toBe(true);
  });
  it('sem dados de encontro ⇒ sem candidatos de motor (lacuna), não impossibilidade', () => {
    expect(gen().get('no-data')).toEqual([]);
  });
  it('determinístico: duas execuções idênticas', () => {
    expect(JSON.stringify([...gen()])).toBe(JSON.stringify([...gen()]));
  });
});

describe('Progresso sobre coleção incompleta', () => {
  it('universo parcial nunca é concluído, mesmo com done === total', () => {
    expect(summarizeProgress(10, 10)).toMatchObject({ complete: false, label: 'parcial' });
    expect(summarizeProgress(10, 10, 'complete')).toMatchObject({ complete: true, label: 'completo' });
    expect(summarizeProgress(0, 0, 'complete').complete).toBe(false);
  });
});
