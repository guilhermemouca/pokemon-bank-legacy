import { describe, expect, it } from 'vitest';
import { evaluateRoute, type SpecimenInput } from '../src/domain/transfer';
import { alternatives, pathAvailabilityAt, stepAlternative } from '../src/domain/paths';
import { BANK_DEADLINE, NOW, catalog, pathById, rulesById, rulesOf } from './helpers';

const caterpie = (facts: Record<string, boolean> = {}): SpecimenInput => ({
  speciesId: 'species:caterpie',
  facts: { knowsGenIIMove: false, holdsMail: false, partyHasGenIIOnly: false, isEgg: false, holdsItem: false, ...facts },
});

describe('Caterpie: Crystal VC → Red VC (Time Capsule) → Bank → HOME', () => {
  const rules = () => rulesOf('path:caterpie:red-vc');

  it('elegível: origem registrada passa a ser Red VC, com marca Game Boy; evidência = elo mais fraco', () => {
    const r = evaluateRoute(rules(), caterpie(), NOW);
    expect(r.verdict).toBe('allowed');
    expect(r.resulting.recordedOriginGameId).toBe('game:red-vc'); // não crystal-vc
    expect(r.resulting.originMarkId).toBe('game-boy');
    expect(r.resulting.heldItemRemoved).toBe(true);
    expect(r.chainGrade).toBe('documented');
    expect(r.bankDependency).toBe('required');
    expect(r.notes.join(' ')).toMatch(/Crystal VC deixa de valer/);
  });
  it('caso negativo: movimento de Gen II / Mail impede a troca', () => {
    const r = evaluateRoute(rules(), caterpie({ knowsGenIIMove: true }), NOW);
    expect(r.verdict).toBe('denied');
    expect(r.hops[0]!.reasons.map((x) => x.code)).toContain('fact-failed:knowsGenIIMove');
    expect(r.resulting.recordedOriginGameId).toBeUndefined();
    expect(evaluateRoute(rules(), caterpie({ holdsMail: true }), NOW).verdict).toBe('denied');
  });
  it('fatos ausentes ⇒ nao-verificado (nunca permitido por omissão)', () => {
    const r = evaluateRoute(rules(), { speciesId: 'species:caterpie' }, NOW);
    expect(r.verdict).toBe('unverified');
    expect(r.hops[0]!.reasons.map((x) => x.code)).toContain('missing-fact:knowsGenIIMove');
  });
  it('não generaliza: a regra de Time Capsule vale só para as espécies declaradas', () => {
    const r = evaluateRoute(rules(), { ...caterpie(), speciesId: 'species:mew' }, NOW);
    expect(r.verdict).toBe('denied');
    expect(r.hops[0]!.reasons[0]!.code).toBe('species-not-eligible');
  });
  it('rota alternativa sem Time Capsule mantém Crystal VC como origem', () => {
    const r = evaluateRoute(rulesOf('path:caterpie:crystal-vc'), caterpie(), NOW);
    expect(r.verdict).toBe('allowed');
    expect(r.resulting.recordedOriginGameId).toBe('game:crystal-vc');
  });
  it('origens alternativas ordenadas: Red VC antes de Crystal VC', () => {
    expect(alternatives(catalog.paths, 'species:caterpie').map((p) => p.recordedOriginGameId)).toEqual(['game:red-vc', 'game:crystal-vc']);
  });
  it('rota desconexa é negada', () => {
    const [tc, , bank] = rules();
    expect(evaluateRoute([tc!, bank!], caterpie(), NOW).hops[1]!.reasons[0]!.code).toBe('discontinuous-route');
  });
});

describe('Mew: origens alternativas ordenadas', () => {
  it('lista ordenada e navegação anterior/próxima', () => {
    const list = alternatives(catalog.paths, 'species:mew');
    expect(list.map((p) => p.rank)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(stepAlternative(catalog.paths, 'species:mew', 'path:mew:red-vc', -1)).toBeNull();
    expect(stepAlternative(catalog.paths, 'species:mew', 'path:mew:red-vc', 1)?.id).toBe('path:mew:crystal-vc');
    expect(stepAlternative(catalog.paths, 'species:mew', 'path:mew:legends-za', 1)).toBeNull();
  });
  it('mudar a alternativa não altera a geração de introdução da espécie', () => {
    expect(catalog.species.find((s) => s.id === 'species:mew')!.introGeneration).toBe(1);
  });
  it('VC exige distribuição legítima; ausência de informação ⇒ nao-verificado', () => {
    const rules = rulesOf('path:mew:red-vc');
    const mew = (facts: Record<string, boolean>) => ({ speciesId: 'species:mew', facts });
    expect(evaluateRoute(rules, mew({ isEgg: false, mewLegitDistribution: true }), NOW).verdict).toBe('allowed');
    expect(evaluateRoute(rules, mew({ isEgg: false, mewLegitDistribution: false }), NOW).verdict).toBe('denied');
    expect(evaluateRoute(rules, mew({ isEgg: false }), NOW).verdict).toBe('unverified');
  });
  it('separa evidência, disponibilidade e impacto do Bank (eixos independentes)', () => {
    const p = pathById('path:mew:red-vc');
    const a = pathAvailabilityAt(p, rulesById, NOW);
    expect(p.evidence.grade).toBe('documented');
    expect(a.availability).toBe('event-ended');
    expect(a.bank).toEqual({ dependency: 'required', status: 'open-until-deadline', deadline: BANK_DEADLINE });
  });
  it('Legends: Arceus e Z-A: impossíveis, sem método inventado', () => {
    for (const id of ['path:mew:legends-arceus', 'path:mew:legends-za']) {
      const p = pathById(id);
      expect(p.methodId).toBeUndefined();
      expect(pathAvailabilityAt(p, rulesById, NOW).availability).toBe('impossible');
    }
  });
  it('rota BDSP independe do Bank', () => {
    expect(pathAvailabilityAt(pathById('path:mew:brilliant-diamond'), rulesById, NOW).bank.status).toBe('unaffected');
  });
});

describe('Celebi (Crystal VC): nível mínimo 30 no Transporter', () => {
  const rules = () => rulesOf('path:celebi:crystal-vc');
  const celebi = (level?: number): SpecimenInput => ({ speciesId: 'species:celebi', ...(level !== undefined ? { level } : {}), facts: { isEgg: false, holdsItem: false } });
  it('29 negado; 30 permitido; sem nível ⇒ nao-verificado', () => {
    expect(evaluateRoute(rules(), celebi(29), NOW).verdict).toBe('denied');
    expect(evaluateRoute(rules(), celebi(30), NOW).verdict).toBe('allowed');
    expect(evaluateRoute(rules(), celebi(), NOW).verdict).toBe('unverified');
  });
  it('origem registrada = Crystal VC; Celebi de outras origens é outra meta (outro caminho)', () => {
    expect(evaluateRoute(rules(), celebi(30), NOW).resulting.recordedOriginGameId).toBe('game:crystal-vc');
    expect(catalog.specials.find((s) => s.id === 'special:celebi-crystal-shiny')!.requiresShiny).toBe(true);
  });
});

describe('Spinda: restrições de transferência', () => {
  const spinda: SpecimenInput = { speciesId: 'species:spinda' };
  it.each(['path:spinda:brilliant-diamond', 'path:spinda:shining-pearl', 'path:spinda:pokemon-go'])('%s é negada', (id) => {
    const r = evaluateRoute(rulesOf(id), spinda, NOW);
    expect(r.verdict).toBe('denied');
    expect(r.hops[0]!.reasons[0]!.code).toBe('species-blocked');
    expect(pathAvailabilityAt(pathById(id), rulesById, NOW).availability).toBe('impossible');
  });
  it('a restrição é de Spinda, não de outras espécies', () => {
    expect(evaluateRoute(rulesOf('path:mew:brilliant-diamond'), { speciesId: 'species:mew' }, NOW).verdict).toBe('allowed');
  });
  it('origem possível por exclusão é hipótese (inferred), sem rota verificada', () => {
    const p = pathById('path:spinda:omega-ruby');
    expect(p.evidence.grade).toBe('inferred');
    expect(evaluateRoute(rulesOf(p.id), spinda, NOW).verdict).toBe('unverified');
  });
});

describe('Battle Bond Greninja', () => {
  const rules = () => rulesOf('path:greninja-battle-bond:sun');
  it('rota com elo não verificado ⇒ nao-verificado; origem não é inventada', () => {
    const r = evaluateRoute(rules(), { speciesId: 'species:greninja', facts: { hasDemoSaveData: true } }, NOW);
    expect(r.hops[0]!.verdict).toBe('allowed');
    expect(r.hops[1]!.reasons[0]!.code).toBe('rule-not-verified');
    expect(r.verdict).toBe('unverified');
    expect(r.resulting.recordedOriginGameId).toBeUndefined();
    expect(r.chainGrade).toBe('unverified');
    expect(r.bankDependency).toBe('required');
  });
  it('sem dados da demo, a rota é negada', () => {
    expect(evaluateRoute(rules(), { speciesId: 'species:greninja', facts: { hasDemoSaveData: false } }, NOW).verdict).toBe('denied');
  });
  it('é uma forma distinta, ligada à habilidade, e não vira exemplar de Greninja comum', () => {
    const f = catalog.forms.find((x) => x.id === 'form:greninja:battle-bond')!;
    expect(f.speciesId).toBe('species:greninja');
    expect(catalog.specials.find((s) => s.id === 'special:battle-bond-greninja')!.subjectIds).toContain('ability:battle-bond');
  });
});

describe('Rotas indisponíveis após o encerramento do Bank', () => {
  const bankPaths = catalog.paths.filter((p) => pathAvailabilityAt(p, rulesById, NOW).bank.dependency === 'required');
  it('há rotas dependentes do Bank no seed', () => {
    expect(bankPaths.map((p) => p.id)).toEqual(expect.arrayContaining(['path:caterpie:red-vc', 'path:mew:red-vc', 'path:celebi:crystal-vc', 'path:greninja-battle-bond:sun']));
  });
  it('1 s antes: aberta até o prazo; no instante do prazo: fechada e impossível', () => {
    for (const p of bankPaths) {
      const before = pathAvailabilityAt(p, rulesById, '2027-02-26T02:59:59Z');
      expect(before.bank.status).toBe('open-until-deadline');
      const after = pathAvailabilityAt(p, rulesById, BANK_DEADLINE);
      expect(after.availability).toBe('impossible');
      expect(after.bank.status).toBe('closed');
      expect(after.closedByRuleId).toBe('rule:bank-to-home');
    }
  });
  it('a rota avaliada pelo motor também é negada após o prazo', () => {
    const r = evaluateRoute(rulesOf('path:caterpie:red-vc'), caterpie(), BANK_DEADLINE);
    expect(r.verdict).toBe('denied');
    expect(r.hops[2]!.reasons[0]!.code).toBe('route-closed');
  });
  it('rotas sem Bank não são afetadas; evento com janela própria encerra antes', () => {
    const viv = pathById('path:vivillon-poke-ball:legends-za');
    expect(pathAvailabilityAt(viv, rulesById, '2027-02-26T01:58:59Z').availability).toBe('executable');
    expect(pathAvailabilityAt(viv, rulesById, '2027-02-26T02:00:00Z').availability).toBe('event-ended');
    expect(pathAvailabilityAt(viv, rulesById, '2027-03-01T00:00:00Z').bank.status).toBe('unaffected');
  });
  it('não infere encerramento do Transporter: só o salto Bank → HOME tem prazo', () => {
    expect(catalog.transferRules.filter((r) => r.closesAt).map((r) => r.id)).toEqual(['rule:bank-to-home']);
  });
});
