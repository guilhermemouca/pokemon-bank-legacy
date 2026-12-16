import { describe, expect, it } from 'vitest';
import { validate } from '../src/schema/core';
import { progressSchema, type Goal, type Progress, type Specimen } from '../src/progress/schema';
import { goalsServedBy, linkSpecimen, originDiverges, reconcileWithCatalog, setDesiredOrigin, transitionGoal } from '../src/progress/rules';
import { catalog } from './helpers';

const T0 = '2026-12-16T12:00:00Z';
const T1 = '2026-12-17T09:00:00Z';
// Fixtures SINTÉTICAS (progresso pessoal fictício de teste).
const goal = (id: string, desired?: string): Goal => ({
  id: `goal:${id}`, module: 'origin-living-dex', kind: 'specimen', subjectId: 'species:caterpie',
  ...(desired ? { desiredOriginId: desired } : {}), state: 'pending', updatedAt: T0,
});
const specimen: Specimen = {
  id: 'specimen:caterpie-1', subjectId: 'species:caterpie', captureGameId: 'game:crystal-vc',
  recordedOriginGameId: 'game:red-vc', routeRuleIds: ['rule:time-capsule-crystal-vc-to-red-vc', 'rule:transporter-red-vc-to-bank'],
  createdAt: T0,
};
const progress = (): Progress => ({
  meta: { schemaVersion: 1, catalogVersion: 'seed-0.1.0' },
  ownedGames: [{ gameId: 'game:crystal-vc', owned: true }],
  goals: [goal('caterpie-red', 'game:red-vc'), goal('caterpie-crystal', 'game:crystal-vc'), goal('caterpie-any')],
  specimens: [specimen], goalLinks: [], registrations: [], personalActions: [],
});

describe('Schema do progresso', () => {
  it('fixture válida; chave desconhecida e ID de tipo errado são rejeitados', () => {
    expect(validate(progressSchema, progress()).ok).toBe(true);
    const bad = { ...progress(), extra: 1 };
    expect(validate(progressSchema, bad).ok).toBe(false);
    const wrongId = progress(); wrongId.goals[0]!.id = 'species:x';
    expect(validate(progressSchema, wrongId).ok).toBe(false);
  });
  it('referencia IDs; não copia dados do catálogo', () => {
    expect(JSON.stringify(progress())).not.toMatch(/Caterpie|Crystal Version/);
  });
});

describe('Estado por objetivo', () => {
  it('transferred exige jogo ou rota de transferência', () => {
    const g = goal('a');
    expect(transitionGoal(g, 'transferred', T1).ok).toBe(false);
    const ok = transitionGoal(g, 'transferred', T1, { transferRouteRuleIds: ['rule:bank-to-home'] });
    expect(ok.ok && ok.goal.state).toBe('transferred');
    expect(transitionGoal(g, 'transferred', T1, { transferGameId: 'game:red-vc' }).ok).toBe(true);
  });
  it('transições não lineares são permitidas (ex.: registro confirmado sem posse)', () => {
    const r = transitionGoal(goal('a'), 'registration_confirmed', T1);
    expect(r.ok && r.goal.state).toBe('registration_confirmed');
  });
  it('origem desejada × obtida são independentes; alterar a desejada não toca estado nem sujeito', () => {
    const g: Goal = { ...goal('a', 'game:red-vc'), obtainedOriginId: 'game:crystal-vc', state: 'obtained' };
    expect(originDiverges(g)).toBe(true);
    const g2 = setDesiredOrigin(g, 'game:crystal-vc', T1);
    expect(g2).toMatchObject({ desiredOriginId: 'game:crystal-vc', obtainedOriginId: 'game:crystal-vc', state: 'obtained', subjectId: 'species:caterpie' });
    expect(originDiverges(g2)).toBe(false);
    expect(g.desiredOriginId).toBe('game:red-vc'); // imutável
  });
});

describe('Uma obtenção, vários objetivos', () => {
  it('sinaliza objetivos compatíveis sem concluir nenhum', () => {
    const p = progress();
    const c = goalsServedBy(p, specimen);
    expect(c.map((x) => [x.goal.id, x.origin])).toEqual([
      ['goal:caterpie-red', 'match'], ['goal:caterpie-crystal', 'differs'], ['goal:caterpie-any', 'unspecified'],
    ]);
    expect(c.every((x) => !x.linked)).toBe(true);
  });
  it('vincula a vários objetivos (idempotente) e mantém estados inalterados', () => {
    let p = progress();
    p = linkSpecimen(p, specimen.id, 'goal:caterpie-red', T1);
    p = linkSpecimen(p, specimen.id, 'goal:caterpie-any', T1);
    const again = linkSpecimen(p, specimen.id, 'goal:caterpie-red', T1);
    expect(again).toBe(p);
    expect(p.goalLinks).toHaveLength(2);
    expect(p.goals.every((g) => g.state === 'pending')).toBe(true);
    expect(() => linkSpecimen(p, 'specimen:nope', 'goal:caterpie-red', T1)).toThrow();
  });
});

describe('Progresso preservado independentemente do catálogo', () => {
  it('atualização que remove IDs relata órfãos e devolve o mesmo progresso, intacto', () => {
    const p = progress();
    const before = structuredClone(p);
    const smaller = { ...catalog, games: catalog.games.filter((g) => g.id !== 'game:red-vc'), species: catalog.species.filter((s) => s.id !== 'species:caterpie') };
    const { progress: after, orphans } = reconcileWithCatalog(p, smaller);
    expect(after).toBe(p);
    expect(after).toEqual(before);
    expect(orphans.map((o) => o.ref)).toEqual(expect.arrayContaining(['species:caterpie', 'game:red-vc']));
  });
  it('catálogo completo do seed: sem órfãos', () => {
    expect(reconcileWithCatalog(progress(), catalog).orphans).toEqual([]);
  });
});
