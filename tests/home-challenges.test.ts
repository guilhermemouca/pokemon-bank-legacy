import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import hcRaw from '../src/catalog/hc/challenges.json';
import { parseHcCatalog, type HcChallenge } from '../src/catalog/hc';
import { allRules } from '../src/catalog/templates';
import {
  availabilityOf, bankInfoOf, bankRouteOf, buildContexts, challengeNeedsBank, completionOf, evaluateChallenge, exactGameOf, filterChallenges, gamesOf, leavesOf, lifecycleOf,
  NO_FILTERS, progressBy, progressOf, type DexGoal, type FilterEnv,
} from '../src/domain/challenges';
import { openProgressDb } from '../src/progress/db';
import { ProgressStore } from '../src/progress/store';
import { ChallengeStore, tierGoalId } from '../src/progress/challenge-store';
import { makeBackup, parseBackup } from '../src/progress/backup';
import { catalog } from './helpers';

const cat = parseHcCatalog(hcRaw);
const byId = (slug: string): HcChallenge => cat.challenges.find((c) => c.id === `challenge:${slug}`)!;
const rules = allRules(catalog);
const ruleOf = (id: string) => rules.find((r) => r.id === id);
const NOW = '2026-12-17T12:00:00Z';
// Fixtures SINTÉTICAS de progresso (não são fatos Pokémon): objetivos da Living Dex.
const goal = (key: string, state: DexGoal['state'], origin?: string, extra: Partial<DexGoal> = {}): DexGoal =>
  ({ subjectId: `species:${key}`, state, ...(origin ? { obtainedOriginId: origin } : {}), ...extra });
const ctxOf = (goals: DexGoal[], actions = [] as { id: string; actionId: string; doneAt: string }[]) => buildContexts(goals, ruleOf, actions);

describe('Catálogo de HOME Challenges', () => {
  it('é válido, sem IDs duplicados, e as referências existem (jogos, espécies, ações, serviços, fontes)', () => {
    expect(cat.challenges.length).toBeGreaterThanOrEqual(60);
    const games = new Set(catalog.games.map((g) => g.id)), sources = new Set(catalog.sources.map((s) => s.id));
    const index = JSON.parse(readFileSync('public/data/v1/index.json', 'utf8')) as { rows: [number, string][] };
    const species = new Set(index.rows.map((r) => `species:${r[1]}`));
    const actions = new Set(catalog.actions.map((a) => a.id)), services = new Set(catalog.services.map((s) => s.id));
    const walk = (r: HcChallenge['requirement']): void => {
      if (r.kind === 'all' || r.kind === 'any') return r.items.forEach(walk);
      if (r.kind === 'registered') {
        expect(species.has(r.subjectId), r.subjectId).toBe(true);
        r.originGameIds?.forEach((g) => expect(games.has(g), g).toBe(true));
        if (r.viaServiceId) expect(services.has(r.viaServiceId)).toBe(true);
      }
      if (r.kind === 'action') expect(actions.has(r.actionId)).toBe(true);
    };
    for (const c of cat.challenges) {
      walk(c.requirement);
      c.evidence.sources.forEach((s) => expect(sources.has(s), s).toBe(true));
      c.linkSubjectIds?.forEach((s) => expect(species.has(s), s).toBe(true));
      expect(c.levels.map((l) => l.tier)).toEqual(c.levels.map((_, i) => i + 1));
    }
  });
  it('nome oficial nunca é inventado e níveis existem onde a fonte os lista', () => {
    expect(cat.challenges.every((c) => 'missing' in c.officialName)).toBe(true);
    expect(byId('deposit-pokemon').levels.map((l) => l.target)).toEqual([30, 100, 300]);
    expect(byId('register-alcremie').levels).toHaveLength(3);
  });
  it('distingue ativos, legacy e não verificados (Altissimo só: status ausente)', () => {
    expect(lifecycleOf(byId('move-from-bank'))).toBe('legacy');
    expect(lifecycleOf(byId('diancie-xy'))).toBe('legacy');
    expect(lifecycleOf(byId('oras-groudon'))).toBe('active');
    expect(lifecycleOf(byId('bw-zekrom'))).toBe('unverified');
    expect(byId('frlg-venusaur').evidence.grade).toBe('unverified'); // GBA × Switch ambíguo
  });
});

describe('Requisitos: origens específicas, combinados e exatidão', () => {
  it('Ho-Oh de Johto VC exige origem exata; HGSS é outro desafio e não satisfaz o VC', () => {
    const vc = byId('johto-vc-ho-oh'), hgss = byId('hgss-ho-oh');
    const g = [goal('ho-oh', 'registration_confirmed', 'game:heartgold')];
    expect(evaluateChallenge(vc, ctxOf(g)).registered.status).toBe('unsatisfied');
    expect(evaluateChallenge(hgss, ctxOf(g)).registered.status).toBe('satisfied');
    expect(evaluateChallenge(vc, ctxOf([goal('ho-oh', 'registration_confirmed', 'game:crystal-vc')])).registered.status).toBe('satisfied');
  });
  it('versão importada (`version:`) equivale ao jogo exato; grupo, desconhecida e ausente não satisfazem', () => {
    const c = byId('xy-xerneas');
    expect(exactGameOf('version:x')).toBe('game:x');
    expect(exactGameOf('group:kalos')).toBeUndefined();
    for (const [origin, want] of [['version:y', 'satisfied'], ['group:kalos', 'unsatisfied'], ['unknown', 'unsatisfied'], [undefined, 'unsatisfied'], ['game:omega-ruby', 'unsatisfied']] as const) {
      expect(evaluateChallenge(c, ctxOf([goal('xerneas', 'registration_confirmed', origin)])).registered.status, String(origin)).toBe(want);
    }
  });
  it('não aplica equivalência Orre ≈ Hoenn nem OT: Groudon de Colosseum/XD não vale para Ruby/Sapphire/Emerald', () => {
    const c = byId('rse-groudon');
    expect(evaluateChallenge(c, ctxOf([goal('groudon', 'registration_confirmed', 'game:colosseum')])).registered.status).toBe('unsatisfied');
    // OT de terceiros/evento (campos do objetivo) é irrelevante para o requisito oficial
    const g = { ...goal('groudon', 'registration_confirmed', 'game:emerald'), otKind: 'third-party' } as DexGoal;
    expect(evaluateChallenge(c, ctxOf([g])).registered.status).toBe('satisfied');
  });
  it('requisito combinado: trio de Sinnoh só satisfeito com os três; progresso parcial por folha', () => {
    const c = byId('dppt-trio');
    const two = ctxOf([goal('dialga', 'registration_confirmed', 'game:diamond'), goal('palkia', 'registration_confirmed', 'game:pearl')]);
    const ev = evaluateChallenge(c, two);
    expect(ev.registered.status).toBe('unsatisfied');
    expect(ev.progress).toEqual({ done: 2, total: 3 });
    const three = ctxOf([goal('dialga', 'registration_confirmed', 'game:diamond'), goal('palkia', 'registration_confirmed', 'game:pearl'), goal('giratina', 'registration_confirmed', 'game:platinum')]);
    expect(evaluateChallenge(c, three).registered.status).toBe('satisfied');
    // origem trocada em uma folha invalida o conjunto (cada folha usa a lista de jogos do desafio)
    expect(evaluateChallenge(c, ctxOf([goal('dialga', 'registration_confirmed', 'game:diamond'), goal('palkia', 'registration_confirmed', 'game:pearl'), goal('giratina', 'registration_confirmed', 'game:heartgold')])).registered.status).toBe('unsatisfied');
  });
  it('rota via Poké Transporter: só vale com a rota declarada; sem rota é insatisfeito (não confirma por posse)', () => {
    const c = byId('eevee-transporter');
    expect(evaluateChallenge(c, ctxOf([goal('eevee', 'registration_confirmed', 'game:red-vc')])).registered.status).toBe('unsatisfied');
    const via = goal('eevee', 'registration_confirmed', 'game:red-vc', { transferRouteRuleIds: ['rule:transporter-red-vc-to-bank'] });
    expect(evaluateChallenge(c, ctxOf([via])).registered.status).toBe('satisfied');
  });
  it('requisitos não verificados ficam desconhecidos, nunca satisfeitos nem negados', () => {
    expect(evaluateChallenge(byId('unown-28'), ctxOf([])).registered.status).toBe('unknown');
    expect(leavesOf(byId('meloetta').requirement, ctxOf([]))[0]!.registered).toBe('unknown');
  });
});

describe('Possuir × satisfazer o requisito × concluir', () => {
  const c = byId('xy-xerneas');
  it('posse declarada não registra; registro declarado não conclui; conclusão é confirmação manual separada', () => {
    const owned = evaluateChallenge(c, ctxOf([goal('xerneas', 'obtained', 'game:x')]));
    expect(owned.possession.status).toBe('satisfied');
    expect(owned.registered.status).toBe('unsatisfied');
    const transferred = evaluateChallenge(c, ctxOf([goal('xerneas', 'transferred', 'game:x')]));
    expect(transferred.possession.status).toBe('satisfied');
    expect(transferred.registered.status).toBe('unsatisfied'); // transferir ≠ registrar
    const reg = evaluateChallenge(c, ctxOf([goal('xerneas', 'registration_confirmed', 'game:x')]));
    expect(reg.registered.status).toBe('satisfied');
    expect(completionOf(c, new Set())).toBe('pending'); // requisito satisfeito não conclui
    expect(completionOf(c, new Set([1]))).toBe('completed');
  });
  it('objetivo apenas planejado/pendente não conta como posse', () => {
    for (const s of ['pending', 'planned'] as const) expect(evaluateChallenge(c, ctxOf([goal('xerneas', s, 'game:x')])).possession.status).toBe('unsatisfied');
  });
});

describe('Legacy, ocultos, Bank e prazos', () => {
  it('ação direta do Bank: depende de prazo oficial; vencido e não cumprido = fechado; cumprido = aberto; legacy não é impossível', () => {
    const c = byId('move-from-bank');
    const deadlines = { 'action:bank-to-home-transfer': '2027-02-26T03:00:00Z' };
    expect(lifecycleOf(c)).toBe('legacy');
    expect(availabilityOf(c, deadlines, () => false, new Date('2026-12-17T00:00:00Z'))).toBe('open-until-deadline');
    expect(availabilityOf(c, deadlines, () => false, new Date('2027-03-01T00:00:00Z'))).toBe('closed');
    expect(availabilityOf(c, deadlines, () => true, new Date('2027-03-01T00:00:00Z'))).toBe('open');
    expect(availabilityOf(byId('xy-xerneas'), deadlines, () => false, new Date('2030-01-01T00:00:00Z'))).toBe('unknown'); // sem inferir indisponibilidade
    const done = ctxOf([], [{ id: 'personalaction:bank-to-home-transfer', actionId: 'action:bank-to-home-transfer', doneAt: NOW }]);
    expect(evaluateChallenge(c, done).registered.status).toBe('satisfied');
    expect(evaluateChallenge(c, ctxOf([])).registered.status).toBe('unsatisfied');
  });
  it('distingue exigir o Bank diretamente de poder continuar com exemplares já transferidos', () => {
    expect(bankInfoOf(byId('move-from-bank'), rules)).toMatchObject({ continuity: 'direct-bank-action', dependency: 'required' });
    const old = bankInfoOf(byId('kanto-vc-venusaur'), rules);
    expect(old).toMatchObject({ continuity: 'existing-specimens', basis: 'declared' });
    expect(old.dependency).toBe('required');
    // sem dado declarado, a continuidade é HIPÓTESE derivada das regras
    const stripped = { ...byId('xy-xerneas'), bankContinuity: undefined } as HcChallenge;
    expect(bankInfoOf(stripped, rules)).toMatchObject({ continuity: 'existing-specimens', basis: 'derived' });
    // jogos modernos com HOME direto: independente do Bank
    expect(bankInfoOf(byId('bdsp-dialga'), rules)).toMatchObject({ continuity: 'independent', dependency: 'none' });
    // ausência de dados não vira impossibilidade
    expect(bankInfoOf(byId('meloetta'), rules).continuity).toBe('unknown');
    expect(['move-from-bank', 'kanto-vc-venusaur', 'bdsp-dialga', 'meloetta'].map((id) => challengeNeedsBank(bankInfoOf(byId(id), rules)))).toEqual([true, true, false, false]);
  });
  it('rota Gen VII → HOME usa regra oficial atualizada (Bank) e SV/PLA → HOME é oficial; Z-A segue não verificado', () => {
    const sun = bankRouteOf('game:ultra-sun', rules);
    expect(sun.dependency).toBe('required');
    expect(sun.grade).toBe('official'); // Ultra Sun → Bank (oficial) → HOME (oficial)
    expect(bankRouteOf('game:scarlet', rules)).toEqual({ dependency: 'none', grade: 'official' });
    expect(bankRouteOf('game:legends-za', rules).grade).toBe('unverified');
  });
  it('Pulverizing Snorlax e outros não verificados têm requisito desconhecido e evidência declarada', () => {
    const c = byId('pulverizing-snorlax');
    expect(c.requirement.kind).toBe('unverified');
    expect(lifecycleOf(c)).toBe('legacy');
  });
});

describe('Progresso, filtros e busca', () => {
  const confirmed = new Map<string, Set<number>>([['challenge:deposit-pokemon', new Set([1, 2])], ['challenge:xy-xerneas', new Set([1])]]);
  const conf = (id: string) => confirmed.get(id) ?? new Set<number>();
  it('níveis contam como unidades: 3 níveis = 3 unidades; por categoria', () => {
    const all = progressOf(cat.challenges, conf);
    const singles = cat.challenges.filter((c) => c.levels.length === 0).length;
    expect(all.total).toBe(singles + 9);
    expect(all.done).toBe(3);
    const by = progressBy(cat.challenges, (c) => c.category, conf);
    expect(by.get('collection-count')!.done).toBe(2);
    expect(by.get('register-origin')!.done).toBe(1);
    expect(completionOf(byId('deposit-pokemon'), conf('challenge:deposit-pokemon'))).toBe('partial');
  });
  const env: FilterEnv = {
    gameGeneration: (g) => catalog.games.find((x) => x.id === g)?.generation,
    speciesName: (s) => s.replace('species:', ''), confirmedOf: conf, bank: (c) => bankInfoOf(c, rules),
  };
  const ids = (f: Partial<typeof NO_FILTERS>) => filterChallenges(cat.challenges, { ...NO_FILTERS, ...f }, env).map((c) => c.id.replace('challenge:', ''));
  it('filtra por geração, jogo, categoria, situação, conclusão e Bank; busca por espécie', () => {
    expect(ids({ generation: 6, game: 'game:x' })).toEqual(expect.arrayContaining(['xy-xerneas', 'xy-yveltal', 'diancie-xy']));
    expect(ids({ generation: 6, game: 'game:x' })).not.toContain('oras-groudon');
    expect(ids({ lifecycle: 'legacy' }).sort()).toEqual(['diancie-xy', 'eevee-transporter', 'litwick-transporter', 'move-from-bank', 'pulverizing-snorlax']);
    expect(ids({ continuity: 'direct-bank-action' })).toEqual(['move-from-bank']);
    expect(ids({ completion: 'partial' })).toEqual(['deposit-pokemon']);
    expect(ids({ completion: 'completed' })).toEqual(['xy-xerneas']);
    expect(ids({ query: 'litwick' })).toContain('litwick-transporter');
    expect(ids({ category: 'transporter-origin' }).sort()).toEqual(['eevee-transporter', 'litwick-transporter']);
    expect(ids({ query: 'xyzzy' })).toEqual([]);
    expect(gamesOf(byId('dppt-trio').requirement)).toEqual(['game:diamond', 'game:pearl', 'game:platinum']);
  });
});

describe('Integração com a Origin Living Dex', () => {
  it('os objetivos reais do ProgressStore alimentam posse e registro; o link usa a chave da espécie', async () => {
    const db = await openProgressDb(new IDBFactory()); // banco isolado
    const store = new ProgressStore(db, () => NOW);
    store.setState('xerneas', 'obtained', { defaultObtainedOrigin: 'game:x' });
    const goals = () => [...store.entries()].map(([, g]) => g);
    const c = byId('xy-xerneas');
    let ev = evaluateChallenge(c, buildContexts(goals(), ruleOf));
    expect(ev.possession.status).toBe('satisfied');
    expect(ev.registered.status).toBe('unsatisfied');
    store.setState('xerneas', 'registration_confirmed');
    ev = evaluateChallenge(c, buildContexts(goals(), ruleOf));
    expect(ev.registered.status).toBe('satisfied');
    // chave usada no link `#/origin-living-dex?open=<chave>` = identificador da espécie
    const leaf = leavesOf(c.requirement, buildContexts(goals(), ruleOf))[0]!.requirement;
    expect(leaf.kind === 'registered' && leaf.subjectId.replace('species:', '')).toBe('xerneas');
    expect(store.get('xerneas')).toBeDefined();
  });
});

describe('Persistência e backup', () => {
  const mk = async (factory = new IDBFactory()) => { // banco ISOLADO (fake-indexeddb): nenhum progresso real é tocado
    const db = await openProgressDb(factory);
    const store = new ChallengeStore(db, () => NOW);
    await store.load();
    return { factory, db, store };
  };
  it('confirmações por nível e ações pessoais persistem após reabrir o banco', async () => {
    const { factory, db, store } = await mk();
    expect(store.setConfirmed('challenge:deposit-pokemon', 2, true)).toEqual({ ok: true });
    store.setActionDone('action:bank-to-home-transfer', true);
    await store.flush(); db.close();
    const again = await mk(factory);
    expect([...again.store.confirmedTiers('challenge:deposit-pokemon')]).toEqual([2]);
    expect(again.store.confirmedAt('challenge:deposit-pokemon', 2)).toBe('2026-12-17');
    expect(again.store.isActionDone('action:bank-to-home-transfer')).toBe(true);
    again.store.setConfirmed('challenge:deposit-pokemon', 2, false);
    await again.store.flush();
    expect(again.store.isConfirmed('challenge:deposit-pokemon', 2)).toBe(false);
  });
  it('entra no backup, restaura de forma idêntica e não interfere nos objetivos da Living Dex', async () => {
    const { db, store } = await mk();
    store.setConfirmed('challenge:xy-xerneas', 1, true);
    await db.put('goals', { id: 'goal:old-abra', module: 'origin-living-dex', kind: 'specimen', subjectId: 'species:abra', state: 'obtained', updatedAt: NOW }); // fixture sintética
    await store.flush();
    const snap = await db.snapshot('seed-0.1.0');
    const parsed = parseBackup(JSON.stringify(makeBackup(snap.progress, snap.settings)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.data.goals.map((g) => g.id).sort()).toEqual([tierGoalId('challenge:xy-xerneas', 1), 'goal:old-abra'].sort());
    const other = await mk();
    await other.db.replaceAll(parsed.backup.data, parsed.backup.settings);
    await other.store.reload();
    expect(other.store.isConfirmed('challenge:xy-xerneas', 1)).toBe(true);
    expect((await other.db.getAll<{ id: string }>('goals')).length).toBe(2);
  });
  it('confirmar a conclusão não altera a Living Dex', async () => {
    const { db, store } = await mk();
    store.setConfirmed('challenge:xy-xerneas', 1, true);
    await store.flush();
    const goals = await db.getAll<{ module: string }>('goals');
    expect(goals.every((g) => g.module === 'home-challenges')).toBe(true);
  });
});
