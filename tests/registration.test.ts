import { describe, expect, it } from 'vitest';
import type { RegistrationRule } from '../src/catalog/schema';
import {
  canRegisterWithoutPossession, checkRegistrationRecord, evaluateRequirement,
  indirectAbilityCandidates, moveDexScope, requirementProgress,
} from '../src/domain/registration';
import type { PersonalAction, Registration } from '../src/progress/schema';
import { catalog } from './helpers';

const T = '2026-12-16T12:00:00Z';
// Fixtures SINTÉTICAS de progresso (não são fatos Pokémon).
const reg = (subjectId: string, extra: Partial<Registration> = {}): Registration =>
  ({ id: `registration:${subjectId.replace(/:/g, '-')}`, kind: 'dex', subjectId, declaredAt: T, ...extra });
const ruleOf = (id: string) => catalog.registrationRules.find((r) => r.id === id)!;
const challengeOf = (id: string) => catalog.challenges.find((c) => c.id === id)!;
const ctx = (registrations: Registration[], personalActions: PersonalAction[] = []) => ({ registrations, personalActions });

describe('Registro indireto de habilidades', () => {
  const rules = catalog.registrationRules;
  it('Shadow Tag é candidato ao depositar Gengar — o app não registra sozinho', () => {
    const c = indirectAbilityCandidates(rules, [reg('species:gengar')]);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ abilityId: 'ability:shadow-tag', viaSubjectId: 'species:gengar' });
  });
  it('sem Gengar ou com a habilidade já registrada, não há candidato', () => {
    expect(indirectAbilityCandidates(rules, [reg('species:eevee')])).toEqual([]);
    expect(indirectAbilityCandidates(rules, [reg('species:gengar'), reg('ability:shadow-tag', { kind: 'ability' })])).toEqual([]);
  });
  it('habilidade atual × oculta × atribuída: registrabilidade ausente permanece ausente', () => {
    expect(catalog.abilities.find((a) => a.id === 'ability:battle-bond')!.registrable).toMatchObject({ missing: true });
    expect(catalog.abilities.find((a) => a.id === 'ability:embody-aspect')!.registrable).toMatchObject({ value: false });
  });
  it('Neuroforce: requisito combinado (Ultra Necrozma + Necrozma + Solgaleo ou Lunala)', () => {
    const req = ruleOf('regrule:ability:neuroforce').requirement!;
    const base = [reg('form:necrozma:ultra'), reg('species:necrozma')];
    expect(evaluateRequirement(req, ctx(base)).status).toBe('unsatisfied');
    expect(evaluateRequirement(req, ctx([...base, reg('species:lunala')])).status).toBe('satisfied');
    expect(evaluateRequirement(req, ctx([...base, reg('species:solgaleo')])).status).toBe('satisfied');
    expect(evaluateRequirement(req, ctx([reg('species:lunala'), reg('species:necrozma')])).status).toBe('unsatisfied');
  });
  it('Battle Bond: critério não verificado ⇒ desconhecido, nunca satisfeito', () => {
    const r = evaluateRequirement(ruleOf('regrule:ability:battle-bond').requirement!, ctx([reg('form:greninja:battle-bond')]));
    expect(r.status).toBe('unknown');
  });
});

describe('Movimentos legados (Move Dex)', () => {
  const scope = moveDexScope(catalog.moves);
  it('não inclui todos os endpoints no denominador: só registráveis confirmados', () => {
    expect(scope.registrable).toEqual([]); // nenhum confirmado ainda
    expect(scope.excluded.map((m) => m.id)).toEqual(['move:struggle']);
    expect(scope.unverified).toHaveLength(catalog.moves.length - 1);
  });
  it('candidatos ao Bank são lista de trabalho; rotas alternativas seguem não verificadas', () => {
    const cand = (id: string) => catalog.moves.find((m) => m.id === id)!.bankCandidate;
    expect(cand('move:assist')).toMatchObject({ value: true });
    expect(cand('move:frustration')).toMatchObject({ value: true });
    for (const id of ['move:pursuit', 'move:flame-burst', 'move:nightmare', 'move:refresh']) expect(cand(id)).toMatchObject({ missing: true });
  });
  it('existência ≠ aprendizagem ≠ registro: registrabilidade verificada muda o denominador', () => {
    const moves = structuredClone(catalog.moves);
    moves.find((m) => m.id === 'move:assist')!.registrable = { value: true, evidence: { grade: 'documented', sources: ['src:altissimo-bank-exclusives'], verifiedAt: '2026-12-16' } };
    expect(moveDexScope(moves).registrable.map((m) => m.id)).toEqual(['move:assist']);
  });
});

describe('Conquistas: requisitos individuais e combinados', () => {
  it('individual: Diancie exige origem X/Y', () => {
    const req = challengeOf('challenge:wip:diancie-xy').requirement;
    expect(evaluateRequirement(req, ctx([reg('species:diancie', { originGameId: 'game:x' })])).status).toBe('satisfied');
    expect(evaluateRequirement(req, ctx([reg('species:diancie', { originGameId: 'game:sun' })])).status).toBe('unsatisfied');
    expect(evaluateRequirement(req, ctx([reg('species:diancie')])).status).toBe('unsatisfied'); // origem desconhecida não satisfaz
  });
  it('combinada: Eevee e Litwick via Transporter — progresso parcial', () => {
    const req = challengeOf('challenge:wip:eevee-litwick-transporter').requirement;
    const via = { viaServiceId: 'service:poke-transporter' };
    const partial = evaluateRequirement(req, ctx([reg('species:eevee', via)]));
    expect(partial.status).toBe('unsatisfied');
    expect(requirementProgress(partial)).toEqual({ done: 1, total: 2 });
    expect(evaluateRequirement(req, ctx([reg('species:eevee'), reg('species:litwick', via)])).status).toBe('unsatisfied'); // Eevee sem Transporter
    expect(evaluateRequirement(req, ctx([reg('species:eevee', via), reg('species:litwick', via)])).status).toBe('satisfied');
  });
  it('ação pessoal (transferência do Bank) é distinta de registro e tem prazo', () => {
    const req = challengeOf('challenge:wip:bank-to-home-transfer').requirement;
    expect(evaluateRequirement(req, ctx([])).status).toBe('unsatisfied');
    const done: PersonalAction = { id: 'personalaction:1', actionId: 'action:bank-to-home-transfer', doneAt: T };
    expect(evaluateRequirement(req, ctx([], [done])).status).toBe('satisfied');
    expect(catalog.actions[0]!.deadline).toBe('2027-02-26T03:00:00Z');
  });
  it('nomes oficiais ausentes não são inventados; status oculto/ativo não verificado', () => {
    for (const c of catalog.challenges) {
      expect(c.officialName).toMatchObject({ missing: true });
      expect(c.status).toMatchObject({ missing: true });
    }
  });
});

describe('Registro shiny sem posse efetiva', () => {
  const ash = ruleOf('regrule:shiny:ash-greninja');
  const record = (extra: Partial<Registration> = {}): Registration =>
    reg('form:greninja:ash', { kind: 'shiny-registration', ruleId: ash.id, ...extra });
  // Regras SINTÉTICAS derivadas do seed, só para os casos negativos.
  const withPossession = (value: RegistrationRule['requiresPossession']): RegistrationRule => ({ ...ash, requiresPossession: value });

  it('permitido onde a regra declara posse desnecessária (evidência utilizável)', () => {
    expect(canRegisterWithoutPossession(ash)).toBe(true);
    expect(checkRegistrationRecord(record(), ash)).toEqual([]);
  });
  it('registro não cria nem exige exemplar; com exemplar vinculado nada a verificar', () => {
    expect(record().specimenId).toBeUndefined();
    expect(checkRegistrationRecord(record({ specimenId: 'specimen:1' }), undefined)).toEqual([]);
  });
  it('exceção não verificada ou ausente é recusada', () => {
    expect(checkRegistrationRecord(record(), withPossession({ missing: true }))[0]!.code).toBe('possession-exception-unverified');
    const unverified = withPossession({ value: false, evidence: { grade: 'unverified', sources: [] } });
    expect(checkRegistrationRecord(record(), unverified)[0]!.code).toBe('possession-exception-unverified');
  });
  it('regra que exige posse, regra ausente ou de outro sujeito: recusado', () => {
    const needs = withPossession({ value: true, evidence: { grade: 'documented', sources: ['src:altissimo-bank-exclusives'], verifiedAt: '2026-12-16' } });
    expect(checkRegistrationRecord(record(), needs)[0]!.code).toBe('possession-required');
    expect(checkRegistrationRecord(record(), undefined)[0]!.code).toBe('possession-required');
    expect(checkRegistrationRecord(reg('species:gengar', { kind: 'shiny-registration' }), ash)[0]!.code).toBe('rule-subject-mismatch');
  });
  it('registro shiny e exemplar shiny são metas distintas no catálogo', () => {
    const byId = (id: string) => catalog.specials.find((s) => s.id === id)!;
    expect(byId('special:ash-greninja-shiny-registration').goalKind).toBe('registration');
    expect(byId('special:celebi-crystal-shiny').goalKind).toBe('specimen');
  });
});
