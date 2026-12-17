import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeCandidates, encounterLines, chanceCell, type Cand } from '../src/data/origins-view';
import { ORIGIN_GROUPS, acceptedGroups, evaluateOrigin, groupOf } from '../src/domain/origin-equivalence';
import { MARKS, markStatus } from '../src/domain/origin-marks';
import { bestChance, buildGuide, sortGuide, categoryOf } from '../src/domain/guide';
import { DEFAULT_METHOD_PREFS, normalizeMethodPrefs, type MethodPrefs } from '../src/progress/method-prefs';
import { isExecutableNow, isMethodShown, setMany } from '../src/progress/method-visibility';
import { METHODS, methodById, methodsOfHops } from '../src/catalog/acquisition-methods';
import { makeBackup, parseBackup } from '../src/progress/backup';
import { SCHEMA_VERSION } from '../src/progress/db';
import { goalSchema } from '../src/progress/schema';
import { validate } from '../src/schema/core';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../public/data/v1/${p}`, import.meta.url), 'utf8'));
const origins = read('origins/s00.json') as { species: Record<string, any[]> };
const caterpie = decodeCandidates(origins.species.caterpie as never) as Cand[];
const prefs = (p: Partial<MethodPrefs> = {}): MethodPrefs => ({ ...DEFAULT_METHOD_PREFS, ...p });
const KANTO_VC = 'group:kanto-vc';

describe('Grupos de origem equivalentes (domínio)', () => {
  it('Red, Blue e Yellow VC satisfazem Kanto VC; Crystal VC, FireRed GBA e Switch não', () => {
    for (const o of ['game:red-vc', 'game:blue-vc', 'game:yellow-vc']) expect(evaluateOrigin(KANTO_VC, o).verdict, o).toBe('satisfied');
    expect(evaluateOrigin(KANTO_VC, 'game:crystal-vc').verdict).toBe('different');
    expect(evaluateOrigin(KANTO_VC, 'game:firered').verdict).toBe('different');
    expect(evaluateOrigin(KANTO_VC, 'game:firered-switch').verdict).toBe('different');
  });
  it('valor legado game:red-vc é normalizado ao grupo sem reescrita; Kanto VC ≠ Johto VC mesmo com a mesma marca', () => {
    expect(evaluateOrigin('game:red-vc', 'game:yellow-vc').verdict).toBe('satisfied');
    expect(groupOf('game:gold-vc').id).toBe('group:johto-vc');
    expect(evaluateOrigin(KANTO_VC, 'game:gold-vc').verdict).toBe('different');
    expect(groupOf('game:red-vc').mark).toBe(groupOf('game:gold-vc').mark);
    expect(markStatus('game-boy', 'game-boy')).toBe('match'); // marca igual NÃO decide a origem
  });
  it('distingue relançamento Switch (marca GBA, não verificada) de cartucho GBA (ausência legítima de marca)', () => {
    expect(groupOf('game:firered').mark).toBe('none');
    expect(groupOf('game:firered-switch').mark).toBe('game-boy-advance');
    expect(MARKS.none.evidence).toBe('rule');
    expect(MARKS['game-boy-advance'].evidence).toBe('unverified');
    expect(groupOf('game:firered').kind).toBe('remake');
    expect(groupOf('game:firered-switch').kind).toBe('rerelease');
  });
  it('estados de marca: só desejada, igual, divergente, desconhecida', () => {
    expect(markStatus('pentagon', null)).toBe('desired-only');
    expect(markStatus('pentagon', 'clover')).toBe('divergent');
    expect(markStatus('unknown', 'clover')).toBe('unknown');
    expect(markStatus('none', 'none')).toBe('match');
  });
  it('origem não mapeada nunca é descartada; grupos têm ids únicos e membros disjuntos', () => {
    expect(groupOf('version:inexistente').kind).toBe('other');
    expect(new Set(ORIGIN_GROUPS.map((g) => g.id)).size).toBe(ORIGIN_GROUPS.length);
    const members = ORIGIN_GROUPS.flatMap((g) => g.members.filter((m) => !m.includes(' ')));
    expect(new Set(members).size).toBe(members.length);
  });
});

describe('Equivalência personalizada Orre ≈ Hoenn Gen III', () => {
  const on = { enabled: ['eq:orre-as-hoenn-gen3'], includeGifts: false };
  it('desligada por padrão; ligada, Colosseum e XD satisfazem Hoenn Gen III sem alterar a origem registrada', () => {
    expect(evaluateOrigin('group:hoenn-gen3', 'game:colosseum').verdict).toBe('different');
    const e = evaluateOrigin('group:hoenn-gen3', 'version:colosseum', on);
    expect(e).toMatchObject({ verdict: 'satisfied', via: 'custom-equivalence', obtainedGroup: 'group:orre-colosseum', desiredGroup: 'group:hoenn-gen3' });
    expect(evaluateOrigin('group:hoenn-gen3', 'version:xd', on).verdict).toBe('satisfied');
    expect(groupOf('version:xd').id).toBe('group:orre-xd'); // metadados efetivos preservados
    expect(evaluateOrigin('group:hoenn-gen3', 'version:ruby', on).via).toBe('same-group');
    expect(evaluateOrigin('group:kalos', 'version:xd', on).verdict).toBe('different'); // só afeta o grupo-alvo
  });
  it('presentes/distribuições com origem específica (Ho-Oh de Mt. Battle, Jirachi dos discos) exigem opt-in à parte', () => {
    expect(evaluateOrigin('group:hoenn-gen3', 'version:colosseum', on, true).verdict).toBe('different');
    expect(evaluateOrigin('group:hoenn-gen3', 'version:colosseum', { ...on, includeGifts: true }, true).verdict).toBe('satisfied');
  });
  it('acceptedGroups reflete as equivalências ativas e é reversível', () => {
    expect(acceptedGroups('group:hoenn-gen3')).toEqual(['group:hoenn-gen3']);
    expect(acceptedGroups('group:hoenn-gen3', on)).toEqual(['group:hoenn-gen3', 'group:orre-colosseum', 'group:orre-xd']);
  });
  it('não altera HOME Challenges: a avaliação de origem não recebe nem modifica requisitos de desafio', () => {
    // o desafio compara jogo/versão exatos (originRef) — nunca passa por evaluateOrigin/equivalências
    expect(groupOf('version:colosseum').members).toEqual(['colosseum']);
    expect(groupOf('version:colosseum').id).not.toBe('group:hoenn-gen3');
  });
});

describe('Guia de obtenção pela origem resultante (Caterpie, Kanto VC)', () => {
  const guide = buildGuide(caterpie, { desired: KANTO_VC, prefs: prefs() });
  const starts = guide.entries.map((e) => e.start);
  it('inclui encontros de Red, Blue e Yellow VC e elegíveis de Gold, Silver e Crystal VC', () => {
    for (const s of ['game:red-vc', 'game:blue-vc', 'game:yellow-vc', 'game:gold-vc', 'game:crystal-vc']) expect(starts, s).toContain(s);
    // Silver VC: a fonte importada não tem encontro de Caterpie em Silver (lacuna/ausência real, não inventada)
    expect(starts).not.toContain('game:silver-vc');
  });
  it('Gen I = obtenção direta; Gen II = obtenção indireta via Time Capsule → Transporter → Bank → HOME', () => {
    const red = guide.entries.find((e) => e.start === 'game:red-vc')!;
    expect(red.directness).toBe('direct');
    expect(red.methodIds).not.toContain('amethod:time-capsule');
    const gold = guide.entries.find((e) => e.start === 'game:gold-vc')!;
    expect(gold.directness).toBe('indirect');
    expect(gold.methodIds).toEqual(expect.arrayContaining(['amethod:time-capsule', 'amethod:poke-transporter']));
    expect(gold.hops.at(-1)).toBe('rule:bank-to-home');
    expect(gold.hops[0]).toContain('time-capsule');
    expect(groupOf(gold.origin).id).toBe(KANTO_VC); // origem RESULTANTE é Kanto VC
  });
  it('captura "wild" complementar (Crystal VC) é categorizada pela rota: obtenção indireta, não distribuição', () => {
    expect(guide.entries.find((e) => e.start === 'game:crystal-vc')!.category).toBe('indirect');
    expect(guide.entries.find((e) => e.start === 'game:red-vc')!.category).toBe('direct');
  });
  it('não gera ida-e-volta redundante (início em Gen I voltando à Gen I), nem cartuchos nem jogos sem rota', () => {
    expect(guide.entries.filter((e) => e.directness === 'direct').every((e) => !e.methodIds.includes('amethod:time-capsule'))).toBe(true);
    expect(starts).not.toContain('game:red'); // cartucho original não resulta em Kanto VC
    expect(guide.entries.filter((e) => e.start === 'game:crystal-vc')).toHaveLength(1); // complementar prevalece sobre o equivalente do motor
  });
  it('regra geral, não exceção de Caterpie: outra espécie de Gen I também recebe rotas de Gen II', () => {
    const oddish = decodeCandidates(read('origins/s00.json').species.oddish as never);
    const g = buildGuide(oddish, { desired: KANTO_VC, prefs: prefs() });
    expect(g.entries.some((e) => e.start === 'game:gold-vc' && e.directness === 'indirect')).toBe(true);
  });
  it('não generaliza a mudança de origem do VC: origem de Sun continua Sun (alvo Alola ≠ Kanto VC)', () => {
    expect(buildGuide(caterpie, { desired: 'group:alola', prefs: prefs() }).entries.every((e) => groupOf(e.origin).id === 'group:alola')).toBe(true);
    expect(guide.entries.some((e) => groupOf(e.origin).id === 'group:alola')).toBe(false);
  });
  it('Time Capsule exige regras de condição: rotas com fatos pendentes ficam sinalizadas, nunca presumidas', () => {
    const gold = guide.entries.find((e) => e.start === 'game:gold-vc')!;
    expect(['unverified', 'allowed']).toContain(gold.best.verdict);
    expect(gold.best.pendingFacts.every((f) => typeof f === 'string')).toBe(true);
  });
  it('métodos: rota por regras identifica Time Capsule e Transporter pela convenção de ids', () => {
    expect(methodsOfHops(['rule:time-capsule-gen2-to-gen1:gold-vc-red-vc', 'rule:transporter-red-vc-to-bank', 'rule:bank-to-home'])).toEqual(['amethod:time-capsule', 'amethod:poke-transporter']);
  });
});

describe('Filtros, ordenação e preferências do guia', () => {
  const all = buildGuide(caterpie, { desired: KANTO_VC, prefs: prefs() }).entries;
  it('ordenar por obtenção direta, etapas e posse (estável e determinístico)', () => {
    const d = sortGuide(all, 'direct');
    const firstIndirect = d.findIndex((e) => e.directness === 'indirect');
    expect(d.slice(0, firstIndirect).every((e) => e.directness === 'direct')).toBe(true);
    const s = sortGuide(all, 'steps');
    for (let i = 1; i < s.length; i++) expect(s[i]!.steps).toBeGreaterThanOrEqual(s[i - 1]!.steps);
    const owned = buildGuide(caterpie, { desired: KANTO_VC, prefs: prefs({ ownedGames: ['game:crystal-vc'] }) }).entries;
    expect(sortGuide(owned, 'owned')[0]!.start).toBe('game:crystal-vc');
    expect(sortGuide(owned, 'direct', { prioritizeOwned: true })[0]!.start).toBe('game:crystal-vc');
    expect(sortGuide(all, 'direct').map((e) => e.id)).toEqual(sortGuide([...all].reverse(), 'direct').map((e) => e.id));
  });
  it('ordenar por maior chance: nulos por último, sem somar jogos, métodos, locais ou condições', () => {
    const chance = new Map(all.map((e, i) => [e.id, e.start === 'game:yellow-vc' ? 50 : e.start === 'game:blue-vc' ? 45 : e.start === 'game:red-vc' ? 5 : i % 2 ? null : 1] as const));
    const s = sortGuide(all, 'chance', { chance });
    expect(s.slice(0, 3).map((e) => e.start)).toEqual(['game:yellow-vc', 'game:blue-vc', 'game:red-vc']);
    expect(bestChance([{ wild: true, chance: 10 }, { wild: true, chance: 30 }, { wild: false, chance: 100 }, { wild: true, chance: null }])).toBe(30);
    expect(bestChance([{ wild: false, chance: 100 }])).toBeNull();
  });
  it('desativar métodos é só exibição: Time Capsule desativada oculta rotas indiretas, mas nada é apagado', () => {
    const off = buildGuide(caterpie, { desired: KANTO_VC, prefs: setMany(prefs(), ['amethod:time-capsule'], false) });
    expect(off.entries.every((e) => e.directness === 'direct')).toBe(true);
    expect(off.hidden.byPrefs).toBeGreaterThan(0);
    expect(buildGuide(caterpie, { desired: KANTO_VC, prefs: prefs() }).entries.length).toBe(all.length); // reversível
    expect(METHODS.length).toBeGreaterThan(20); // catálogo intacto
  });
  it('jogos possuídos: "ocultar não possuídos" filtra; não possuir ≠ impossível', () => {
    const only = buildGuide(caterpie, { desired: KANTO_VC, prefs: prefs({ ownedGames: ['game:red-vc'], showUnowned: false }) });
    expect(only.entries.map((e) => e.start)).toEqual(['game:red-vc']);
    expect(buildGuide(caterpie, { desired: KANTO_VC, prefs: prefs({ ownedGames: ['game:red-vc'] }) }).entries.find((e) => e.start === 'game:blue-vc')!.owned).toBe(false);
  });
});

describe('Dream World × Dream Radar e métodos históricos', () => {
  const dw = methodById('amethod:dream-world')!, dr = methodById('amethod:dream-radar')!;
  it('Dream World permanece no catálogo como serviço histórico indisponível; Dream Radar é método distinto', () => {
    expect(dw).toMatchObject({ availability: 'ended', historical: true });
    expect(isExecutableNow(dw)).toBe(false);
    expect(dr.id).not.toBe(dw.id);
    expect(dr.historical).toBe(false);
    expect(dr.availability).not.toBe('ended');
  });
  it('históricos ficam ocultos por padrão e aparecem com a opção; compatibilidade, disponibilidade, acesso e exibição são dimensões separadas', () => {
    expect(isMethodShown(dw, prefs())).toBe(false);
    expect(isMethodShown(dw, prefs({ showHistorical: true }))).toBe(true);
    expect(isMethodShown(dw, prefs({ showHistorical: true, onlyExecutable: true }))).toBe(false);
    const p = prefs({ access: { [dr.id]: false } }); // sem acesso pessoal NÃO oculta nem torna impossível
    expect(isMethodShown(dr, p)).toBe(true);
    expect(METHODS.every((m) => m.id.startsWith('amethod:') && m.evidence.sources.length > 0)).toBe(true);
    expect(new Set(METHODS.map((m) => m.id)).size).toBe(METHODS.length);
  });
  it('catálogo cobre os métodos previstos e todos têm geração/jogos/receptores/origem/disponibilidade/Bank/evidência', () => {
    for (const s of ['time-capsule', 'colosseum', 'xd', 'colosseum-bonus-disc', 'pokemon-channel', 'pokemon-box-rs', 'e-reader', 'pokewalker', 'pokemon-ranger', 'pokemon-battle-revolution', 'my-pokemon-ranch', 'dual-slot', 'dream-world', 'dream-radar', 'friend-safari', 'dexnav', 'pokemon-link', 'island-scan', 'ultra-warp-ride', 'qr-scanner', 'pokemon-go', 'evolution', 'breeding', 'npc-trade', 'fossils', 'special-demos']) expect(methodById(`amethod:${s}`), s).toBeDefined();
    for (const m of METHODS) for (const k of ['generation', 'relatedGames', 'receivers', 'originRule', 'availability', 'bankDependency', 'evidence'] as const) expect(m[k], `${m.id}.${k}`).not.toBeUndefined();
  });
});

describe('Persistência das preferências, backup e preservação de progresso', () => {
  it('normalização tolera dados ausentes/corrompidos e preserva valores válidos', () => {
    expect(normalizeMethodPrefs(undefined)).toEqual(DEFAULT_METHOD_PREFS);
    expect(normalizeMethodPrefs({ showHistorical: true, enabled: { 'amethod:x': false, bad: 3 }, sort: 'nope', equivalences: { enabled: ['eq:orre-as-hoenn-gen3'] } })).toMatchObject({
      showHistorical: true, enabled: { 'amethod:x': false }, sort: 'direct', equivalences: { enabled: ['eq:orre-as-hoenn-gen3'], includeGifts: false },
    });
  });
  it('preferências entram no backup e voltam na restauração; progresso de exemplares obtidos permanece intacto', () => {
    const mp = prefs({ showHistorical: true, ownedGames: ['game:red-vc'], equivalences: { enabled: ['eq:orre-as-hoenn-gen3'], includeGifts: true } });
    const goal = { id: 'goal:old-caterpie', module: 'origin-living-dex', kind: 'specimen', subjectId: 'species:caterpie', state: 'obtained', desiredOriginId: KANTO_VC, obtainedOriginId: 'game:crystal-vc', updatedAt: '2026-12-16T12:00:00Z' };
    expect(validate(goalSchema, goal).ok).toBe(true); // origem desejada em grupo é aceita pelo contrato
    const progress = { meta: { schemaVersion: SCHEMA_VERSION, catalogVersion: 'v' }, ownedGames: [], goals: [goal], specimens: [], goalLinks: [], registrations: [], personalActions: [] } as never;
    const file = makeBackup(progress, { 'method-prefs': mp, prefs: { view: 'boxes' } });
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(normalizeMethodPrefs(parsed.backup.settings['method-prefs'])).toEqual(mp);
    expect(parsed.backup.data.goals[0]).toMatchObject({ obtainedOriginId: 'game:crystal-vc', state: 'obtained' });
  });
  it('desativar um método ou uma equivalência não altera o exemplar nem o objetivo: a avaliação usa o dado efetivo', () => {
    const obtained = 'game:crystal-vc';
    const before = evaluateOrigin(KANTO_VC, obtained);
    const after = evaluateOrigin(KANTO_VC, obtained, { enabled: [], includeGifts: false });
    expect(after).toEqual(before);
    expect(before.verdict).toBe('different'); // Crystal VC capturado: origem registrada Johto VC ≠ Kanto VC
    // …mas o resultado de uma rota válida por Red VC satisfaz o objetivo
    expect(evaluateOrigin(KANTO_VC, 'game:red-vc').verdict).toBe('satisfied');
  });
});

describe('Encontros: Viridian Forest (Caterpie) e probabilidades', () => {
  const core = read('core.json'), loc = read('locations.json');
  const rows = read('encounters/g1.json')['10'] as never[];
  const lines = (version: number) => encounterLines(rows, version, core, loc).filter((l) => l.location === 'Viridian Forest');
  it('tabelas importadas: 5% Red, 45% Blue, 50% Yellow (versões ocidentais; encontros do VC assumidos iguais aos do cartucho = inferência)', () => {
    const pct = (v: number) => lines(v).filter((l) => l.pokemonId === 10).map((l) => l.chance);
    expect(pct(1)).toEqual([5]);
    expect(pct(2)).toEqual([45]); // 15% (Lv3) + 20% (Lv4) + 10% (Lv5): slots exclusivos do mesmo grupo
    expect(pct(3)).toEqual([50]); // 20 + 15 + 10 + 5
    expect(lines(2)[0]).toMatchObject({ minLevel: 3, maxLevel: 5 });
    expect(caterpie.find((c) => c.start === 'game:red-vc')!.notes).toContain('encounter-assumed-same-as-cartridge');
  });
  it('presentes/únicos nunca exibem 100% de aparição; desconhecido não vira 0', () => {
    expect(chanceCell({ method: 'Gift', chance: 100 })).not.toMatch(/100/);
    expect(chanceCell({ method: 'Only One', chance: 100 })).toMatch(/Não se aplica/);
    expect(chanceCell({ method: 'Walk', chance: null })).toBe('Desconhecida');
  });
  it('categoria: evolução, presente, evento e indireta são distintas', () => {
    const base = caterpie[0]!;
    expect(categoryOf({ ...base, acquisition: 'evolution' }, 'direct', false)).toBe('evolution');
    expect(categoryOf({ ...base, acquisition: 'encounter', methods: ['gift'] }, 'direct', false)).toBe('gift');
    expect(categoryOf({ ...base, acquisition: 'encounter', methods: ['walk'] }, 'indirect', false)).toBe('indirect');
    expect(categoryOf(base, 'direct', true)).toBe('historical');
  });
});
