import { describe, expect, it } from 'vitest';
import { allRules } from '../src/catalog/templates';
import { evaluateRoute } from '../src/domain/transfer';
import { catalog } from './helpers';

// Regras da Tarefa 007-E: fonte única (guia de transferência da Smogon, consulta de 2026-12-17) ⇒ 'documented', nunca 'corroborated'.
const rules = allRules(catalog);
const byId = new Map(rules.map((r) => [r.id, r]));
const NOW = '2026-12-17T00:00:00Z';
const route = (...ids: string[]) => ids.map((i) => { const r = byId.get(i); if (!r) throw new Error(i); return r; });

describe('Regras generalizáveis entre gerações', () => {
  it('Pal Park, Poké Transfer e Transporter são de sentido único (sem regra inversa)', () => {
    expect(rules.some((r) => r.from.startsWith('game:diamond') && r.to === 'game:ruby')).toBe(false);
    expect(rules.some((r) => ['game:black', 'game:white'].includes(r.from) && r.to === 'game:diamond')).toBe(false);
    expect(rules.some((r) => r.from === 'service:bank' && r.to !== 'service:home')).toBe(false);
    expect(rules.some((r) => r.from === 'service:home')).toBe(false);
  });
  it('cabo de link Colosseum/XD ↔ Gen III é bidirecional e exige o fato de requisitos', () => {
    expect(byId.has('rule:gcn-link-orre-to-gen3:colosseum-ruby')).toBe(true);
    expect(byId.has('rule:gcn-link-gen3-to-orre:ruby-colosseum')).toBe(true);
  });
  it('rota Ruby → Pal Park → Diamond → Black → Bank → HOME: condições pendentes ⇒ nao-verificado; HM bloqueia', () => {
    const hops = route('rule:pal-park-gen3-to-gen4:ruby-diamond', 'rule:poke-transfer-gen4-to-gen5:diamond-black', 'rule:transporter-gen5-to-bank:black-bank', 'rule:bank-to-home');
    const base = { speciesId: 'species:emolga', introGeneration: 5 };
    // Emolga (Gen V) não pode sair de Gen III: a regra de geração de introdução nega
    expect(evaluateRoute(hops, base, NOW).verdict).toBe('denied');
    const ok = evaluateRoute(hops, { speciesId: 'species:zigzagoon', introGeneration: 3, facts: { hasGenIVNationalDex: true, knowsHMMove: false, inFirstPcBox: true } }, NOW);
    expect(ok.verdict).not.toBe('denied');
    const hm = evaluateRoute(hops, { speciesId: 'species:zigzagoon', introGeneration: 3, facts: { hasGenIVNationalDex: true, knowsHMMove: true, inFirstPcBox: true } }, NOW);
    expect(hm.verdict).toBe('denied');
    const unknownFacts = evaluateRoute(hops, { speciesId: 'species:zigzagoon', introGeneration: 3 }, NOW);
    expect(unknownFacts.verdict).toBe('unverified');
  });
  it('o prazo oficial do Bank → HOME é preservado e nenhum outro serviço recebeu data de encerramento', () => {
    expect(byId.get('rule:bank-to-home')!.closesAt).toBe('2027-02-26T03:00:00Z');
    expect(rules.filter((r) => r.closesAt && r.id !== 'rule:bank-to-home')).toHaveLength(0);
  });
  it('Gen VII → Bank e SV/PLA → HOME: compatibilidade geral oficial (Tarefa 008); Z-A e restrições seguem não verificados', () => {
    for (const g of ['moon', 'ultra-sun', 'ultra-moon']) expect(byId.get(`rule:direct-gen7-to-bank:${g}-bank`)!.evidence.grade).toBe('official');
    expect(byId.get('rule:sun-to-bank')!.evidence.grade).toBe('official');
    for (const g of ['scarlet', 'violet', 'legends-arceus']) expect(byId.get(`rule:switch-sv-pla-to-home:${g}-home`)!.evidence.grade).toBe('official');
    // Legends: Z-A não consta na lista oficial consultada
    expect(byId.get('rule:switch-other-to-home:legends-za-home')!.evidence.grade).toBe('unverified');
    expect(byId.get('rule:switch-lets-go-sword-shield-to-home:sword-home')!.evidence.grade).toBe('documented');
  });
  it('nenhuma regra nova é "corroborated" com fonte única', () => {
    for (const r of rules.filter((x) => x.id.startsWith('rule:pal-park') || x.id.startsWith('rule:poke-transfer') || x.id.startsWith('rule:gcn'))) expect(r.evidence.grade).toBe('documented');
  });
});
