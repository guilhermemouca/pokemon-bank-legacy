import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import raw from '../src/catalog/sp/special.json';
import { parseSpCatalog, type SpEntry } from '../src/catalog/sp';
import { openProgressDb } from '../src/progress/db';
import { makeBackup, parseBackup } from '../src/progress/backup';
import { RegistryStore, SPECIAL_CONFIG, SPECIAL_REGISTRATION_PREFIX } from '../src/progress/registry-store';
import { SpecialLinks, spGoalId, spSpecimenId } from '../src/progress/special-links';
import { normalizeFillPrefs } from '../src/progress/fill-prefs';
import { fillProgress, planFill, planInitializeRegistered, nextStatus } from '../src/domain/fill';
import {
  BANK_DEADLINE, availabilityAt, candidatesFor, checkOt, enabledCategories, fillItemsOf, filterEntries, groupOf, isEligible, isMarkable, matchSpecimen,
  normalizeSpecialPrefs, progressByCategory, toggleCategory, urgencyOf, NO_SP_FILTERS, DEFAULT_SPECIAL_PREFS,
} from '../src/domain/special';

const NOW = '2026-12-17T12:00:00Z';
const cat = parseSpCatalog(raw);
const by = (id: string): SpEntry => { const e = cat.entries.find((x) => x.id === id); if (!e) throw new Error(`sem ${id}`); return e; };
const seedSources = new Set((JSON.parse(readFileSync(new URL('../src/catalog/seed/sources.json', import.meta.url), 'utf8')) as { id: string }[]).map((s) => s.id));
const seedGames = new Set((JSON.parse(readFileSync(new URL('../src/catalog/seed/games.json', import.meta.url), 'utf8')) as { id: string }[]).map((g) => g.id));
const ctx = (over: Partial<Parameters<typeof filterEntries>[2]> = {}) => ({ now: NOW, statusOf: () => 'unassessed' as const, enabled: new Set(cat.categories.map((c) => c.id)), onlyMissing: false, ...over });
const open = async (f = new IDBFactory()) => ({ f, db: await openProgressDb(f) });

describe('catálogo do Special Pokémon', () => {
  it('é válido, sem ids duplicados, e todas as fontes e jogos existem no catálogo semente', () => {
    expect(cat.entries.length).toBeGreaterThan(150);
    for (const e of cat.entries) {
      for (const s of e.evidence.sources) expect(seedSources.has(s), `${e.id}: ${s}`).toBe(true);
      for (const g of [...e.gameIds, ...(e.requires.originGameIds ?? [])]) expect(seedGames.has(g), `${e.id}: ${g}`).toBe(true);
    }
  });
  it('invariante: registro exclusivo da Pokédex ⇔ id com prefixo de registro (tipo do goal)', () => {
    for (const e of cat.entries) expect(e.kind === 'registration-only', e.id).toBe(e.id.startsWith(SPECIAL_REGISTRATION_PREFIX));
  });
  it('cobre as categorias e casos prioritários', () => {
    const ids = new Set(cat.entries.map((e) => e.id));
    for (const id of ['spinda', 'battle-bond-greninja', 'shiny-partner-cap-pikachu', 'shiny-type-null-silvally-gen7', 'shiny-poipole-naganadel-gen7', 'vivillon-poke-ball-legacy', 'vivillon-poke-ball-za', 'shiny-celebi-crystal-vc',
      'dex-shiny-victini', 'dex-shiny-ash-greninja', 'dex-shiny-eternal-flower-floette', 'dex-shiny-hoopa-confined', 'dex-shiny-hoopa-unbound', 'ns-zorua', 'purified-colosseum-entei', 'purified-xd-snorlax', 'partner-pikachu-lets-go']) expect(ids.has(id), id).toBe(true);
    expect(new Set(cat.entries.map((e) => e.category)).size).toBe(cat.categories.length);
  });
  it('rejeita QR teórico com link e registro da Pokédex sem QR', () => {
    const bad = structuredClone(raw) as { entries: Record<string, unknown>[] };
    const th = bad.entries.find((e) => (e.qr as { status?: string } | undefined)?.status === 'theoretical-no-known-code')!;
    (th.qr as Record<string, unknown>).url = 'https://exemplo.invalid/qr.png';
    expect(() => parseSpCatalog(bad)).toThrow(/QR teórico/);
    const bad2 = structuredClone(raw) as { entries: Record<string, unknown>[] };
    delete bad2.entries.find((e) => e.kind === 'registration-only')!.qr;
    expect(() => parseSpCatalog(bad2)).toThrow(/sem dados de QR/);
  });
  it('nunca apresenta QR Code inventado: nenhum registro traz url de imagem/código', () => {
    for (const e of cat.entries) if (e.qr) expect(e.qr.url, e.id).toBeUndefined();
  });
});

describe('natureza e elegibilidade', () => {
  it('forma temporária, não verificado e opcional ficam fora do denominador; só não verificado/temporária não são marcáveis', () => {
    const ash = by('ash-greninja-form'), lg = by('partner-pikachu-lets-go'), tgo = by('shiny-type-null-go-announced'), bb = by('battle-bond-greninja');
    expect([isEligible(ash), isMarkable(ash)]).toEqual([false, false]);
    expect([isEligible(lg), isMarkable(lg)]).toEqual([false, false]);
    expect([isEligible(tgo), isMarkable(tgo)]).toEqual([false, true]);
    expect([isEligible(bb), isMarkable(bb)]).toEqual([true, true]);
  });
  it('separa grupos: registro exclusivo da Pokédex, teórico (não verificado), opcional e principal', () => {
    expect(groupOf(by('dex-shiny-victini'))).toBe('dex-only');
    expect(groupOf(by('dex-shiny-magearna'))).toBe('unverified');
    expect(groupOf(by('shiny-poipole-go-announced'))).toBe('optional');
    expect(groupOf(by('spinda'))).toBe('core');
  });
  it('registros por QR: funcionais documentados ≠ teóricos; nenhum é exemplar físico', () => {
    for (const id of ['victini', 'ash-greninja', 'eternal-flower-floette', 'hoopa-confined', 'hoopa-unbound']) {
      const e = by(`dex-shiny-${id}`);
      expect(e.kind).toBe('registration-only');
      expect(e.qr?.status).toBe('functional-documented');
      expect(e.bank).toBe('required');
      expect(isEligible(e)).toBe(true);
    }
    const th = cat.entries.filter((e) => e.qr?.status === 'theoretical-no-known-code');
    expect(th.length).toBe(11);
    for (const e of th) { expect(e.acquisition).toBe('theoretical'); expect(isEligible(e)).toBe(false); }
  });
  it('existência na PokéAPI não vira armazenabilidade: Ash-Greninja é forma temporária e o exemplar é o Battle Bond', () => {
    expect(by('ash-greninja-form').kind).toBe('temporary-form');
    expect(by('battle-bond-greninja').kind).toBe('physical');
  });
  it('Partner Cap Pikachu (Ultra Sun/Moon) é distinto do Partner Pikachu de Let\'s Go', () => {
    const cap = by('shiny-partner-cap-pikachu'), lg = by('partner-pikachu-lets-go');
    expect(cap.requires.originGameIds).toEqual(['game:ultra-sun', 'game:ultra-moon']);
    expect(lg.requires.originGameIds).toEqual(['game:lets-go-pikachu']);
    expect(candidatesFor([cap], { dex: 25, shiny: true, originGameId: 'game:lets-go-pikachu' })).toHaveLength(0);
  });
});

describe('OT fixo', () => {
  it('N\'s Pokémon preservam OT fixo; Spinda e purificados nunca exigem OT próprio', () => {
    const z = by('ns-zorua');
    expect(z.ot).toMatchObject({ policy: 'fixed', name: 'N', tid: '00002' });
    expect(by('spinda').ot.policy).toBe('any');
    expect(cat.entries.filter((e) => e.category === 'purified-orre').every((e) => e.ot.policy === 'any')).toBe(true);
    expect(cat.entries.filter((e) => e.ot.policy === 'fixed').every((e) => e.category === 'ns-pokemon')).toBe(true);
  });
  it('checkOt: OT próprio diverge do fixo; fixo do evento confere; desconhecido não presume; exceção aceita; política livre sempre ok', () => {
    const z = by('ns-zorua');
    expect(checkOt(z, { otKind: 'own' })).toBe('mismatch');
    expect(checkOt(z, { otKind: 'event-fixed', otName: 'N' })).toBe('ok');
    expect(checkOt(z, { otKind: 'event-fixed', otName: 'Outro' })).toBe('mismatch');
    expect(checkOt(z, {})).toBe('unknown');
    expect(checkOt(z, { otKind: 'own', otAccepted: true })).toBe('ok');
    expect(checkOt(by('spinda'), { otKind: 'third-party' })).toBe('ok');
  });
});

describe('disponibilidade temporal e Bank', () => {
  it('alternativa anunciada não vira disponível: antes é anunciada; depois da data, não verificada', () => {
    const e = by('shiny-type-null-go-announced');
    expect(availabilityAt(e, NOW).status).toBe('announced');
    expect(availabilityAt(e, '2027-02-27T12:00:00Z').status).toBe('unverified');
    expect(availabilityAt(e, '2030-01-01T00:00:00Z').status).not.toBe('available');
    expect(by('shiny-poipole-go-announced').acquisition).toBe('announced-alternative');
    // não substitui a origem histórica
    expect(by('shiny-type-null-silvally-gen7').requires.originGameIds).not.toContain('game:pokemon-go');
  });
  it('janela de método encerra no instante declarado (Poké Ball Vivillon de Z-A)', () => {
    const e = by('vivillon-poke-ball-za');
    expect(availabilityAt(e, '2027-02-26T01:58:59Z').status).toBe('available');
    expect(availabilityAt(e, '2027-02-26T01:59:00Z').status).toBe('ended');
  });
  it('método encerrado não impede registrar exemplar: continua marcável', () => {
    const e = by('battle-bond-greninja');
    expect(availabilityAt(e, NOW).status).toBe('ended');
    expect(isMarkable(e)).toBe(true);
  });
  it('dependência do Bank: prazo preservado e urgência prioriza o Bank', () => {
    expect(BANK_DEADLINE).toBe('2027-02-26T03:00:00Z');
    expect(availabilityAt(by('spinda'), NOW).bankClosed).toBe(false);
    expect(availabilityAt(by('spinda'), BANK_DEADLINE).bankClosed).toBe(true);
    expect(availabilityAt(by('vivillon-poke-ball-za'), BANK_DEADLINE).bankClosed).toBe(false);
    expect(urgencyOf(by('spinda'), NOW)).toBeLessThan(urgencyOf(by('vivillon-poke-ball-za'), NOW));
    expect(urgencyOf(by('shiny-type-null-go-announced'), NOW)).toBeGreaterThan(urgencyOf(by('spinda'), NOW));
    expect(urgencyOf(by('spinda'), '2027-03-01T00:00:00Z')).toBeGreaterThan(urgencyOf(by('spinda'), NOW));
  });
  it('filtros por disponibilidade e Bank', () => {
    const av = filterEntries(cat.entries, { ...NO_SP_FILTERS, availability: 'announced' }, ctx());
    expect(av.map((e) => e.id).sort()).toEqual(['shiny-poipole-go-announced', 'shiny-type-null-go-announced']);
    expect(filterEntries(cat.entries, { ...NO_SP_FILTERS, bank: 'none' }, ctx()).every((e) => e.bank === 'none')).toBe(true);
    const sorted = filterEntries(cat.entries, NO_SP_FILTERS, ctx());
    expect(sorted[0]!.bank).toBe('required');
    expect(filterEntries(cat.entries, { ...NO_SP_FILTERS, query: 'hoopa' }, ctx()).length).toBeGreaterThan(2);
    expect(filterEntries(cat.entries, { ...NO_SP_FILTERS, sort: 'name' }, ctx()).length).toBe(cat.entries.length);
  });
});

describe('categorias da coleção', () => {
  it('ativar/desativar categorias altera a lista e o denominador, sem apagar progresso', () => {
    const p = toggleCategory(DEFAULT_SPECIAL_PREFS, 'purified-orre', false);
    const en = enabledCategories(cat, p);
    expect(en.has('purified-orre')).toBe(false);
    expect(filterEntries(cat.entries, NO_SP_FILTERS, ctx({ enabled: en })).some((e) => e.category === 'purified-orre')).toBe(false);
    const all = fillProgress(fillItemsOf(cat.entries, () => 'unassessed', enabledCategories(cat, DEFAULT_SPECIAL_PREFS))).eligible;
    expect(fillProgress(fillItemsOf(cat.entries, () => 'unassessed', en)).eligible).toBeLessThan(all);
    expect(toggleCategory(p, 'purified-orre', true).disabledCategories).toEqual([]);
    expect(normalizeSpecialPrefs({ disabledCategories: ['x', 3, 'x'] }).disabledCategories).toEqual(['x']);
    expect(normalizeSpecialPrefs(null)).toEqual(DEFAULT_SPECIAL_PREFS);
  });
  it('progresso por categoria usa só elegíveis; opcionais registrados ficam à parte', () => {
    const reg = new Set(['shiny-poipole-go-announced', 'spinda']);
    const p = progressByCategory(cat.entries, (id) => (reg.has(id) ? 'registered' : 'unassessed'), ['species-forms', 'shiny-exclusive']);
    expect(p[0]!.registered).toBe(1);
    expect(p[1]!.registered).toBe(0);
    expect(p[1]!.optionalRegistered).toBe(1);
  });
});

describe('associação de exemplares aos objetivos', () => {
  it('um exemplar pode satisfazer vários objetivos; Pokémon comum não é contado automaticamente', () => {
    const shinyCelebi = { dex: 251, shiny: true, originGameId: 'game:crystal-vc' };
    const ids = candidatesFor(cat.entries, shinyCelebi).map((m) => m.entryId);
    expect(ids).toContain('shiny-celebi-crystal-vc');
    expect(ids).toContain('celebi-colosseum-bonus-disc-jp'); // sem origem exigida: depende da conferência (Poké Ball)
    expect(candidatesFor(cat.entries, { dex: 251, shiny: false, originGameId: 'game:crystal-vc' }).map((m) => m.entryId)).not.toContain('shiny-celebi-crystal-vc');
    expect(candidatesFor(cat.entries, { dex: 251, shiny: true, originGameId: 'game:sword' }).map((m) => m.entryId)).not.toContain('shiny-celebi-crystal-vc');
    // a candidatura só sugere; nada foi marcado
    const store = new RegistryStore(SPECIAL_CONFIG, null);
    expect(store.statusOf('shiny-celebi-crystal-vc')).toBe('unassessed');
  });
  it('registros exclusivos da Pokédex nunca são satisfeitos por exemplar; critérios ausentes são listados', () => {
    expect(matchSpecimen(by('dex-shiny-victini'), { dex: 494, shiny: true }).verdict).toBe('incompatible');
    const m = matchSpecimen(by('ns-zorua'), { dex: 570 });
    expect(m.verdict).toBe('candidate');
    expect(m.missing).toEqual(expect.arrayContaining(['origem', 'OT']));
    expect(matchSpecimen(by('ns-zorua'), { dex: 570, originGameId: 'game:black-2', ot: { otKind: 'own' } }).verdict).toBe('incompatible');
    expect(matchSpecimen(by('ns-zorua'), { dex: 570, originGameId: 'game:black-2', ot: { otKind: 'event-fixed', otName: 'N' } }).verdict).toBe('candidate');
  });
  it('persiste vínculos, mantém exemplar compartilhado e remove órfãos ao desassociar', async () => {
    const { f, db } = await open();
    const l = new SpecialLinks(db, () => NOW);
    const ref = { originKey: 'celebi', subjectId: 'species:celebi', shiny: true, recordedOriginGameId: 'game:crystal-vc' };
    expect(l.link('shiny-celebi-crystal-vc', ref).ok).toBe(true);
    expect(l.link('celebi-colosseum-bonus-disc-jp', ref).ok).toBe(true);
    expect(l.link('celebi-colosseum-bonus-disc-jp', ref).ok).toBe(true); // idempotente
    await l.flush();
    const again = new SpecialLinks(await openProgressDb(f), () => NOW);
    await again.load();
    expect(again.entryIdsOf(spSpecimenId('celebi'))).toEqual(['celebi-colosseum-bonus-disc-jp', 'shiny-celebi-crystal-vc']);
    again.unlink('celebi-colosseum-bonus-disc-jp', spSpecimenId('celebi'));
    expect(again.specimen(spSpecimenId('celebi'))).toBeDefined();
    again.unlink('shiny-celebi-crystal-vc', spSpecimenId('celebi'));
    expect(again.specimen(spSpecimenId('celebi'))).toBeUndefined();
    expect(again.isOrphanEntry('shiny-celebi-crystal-vc')).toBe(true);
    await again.flush();
    expect(await db.getAll('goalLinks')).toEqual([]);
    expect(await db.getAll('specimens')).toEqual([]);
  });
});

describe('preenchimento reutilizado e inverso', () => {
  const items = () => fillItemsOf(cat.entries, () => 'unassessed', new Set(cat.categories.map((c) => c.id)));
  it('inicializar como registrado só afeta elegíveis; opcionais, não verificados e temporários ficam intactos', () => {
    const plan = planInitializeRegistered(items());
    expect(plan.changes.length).toBe(items().filter((i) => i.eligible).length);
    const touched = new Set(plan.changes.map((c) => c.key));
    for (const id of ['partner-pikachu-lets-go', 'ash-greninja-form', 'shiny-type-null-go-announced', 'dex-shiny-magearna']) expect(touched.has(id), id).toBe(false);
    expect(plan.counts.ineligible).toBeGreaterThan(0);
  });
  it('preenchimento inverso: inicializar tudo como registrado e marcar só os faltantes como pendentes; inverter alterna', async () => {
    const { db } = await open();
    const s = new RegistryStore(SPECIAL_CONFIG, db, () => '2026-12-17T12:00:00Z');
    s.applyChanges('Inicializar', planInitializeRegistered(items()).changes);
    const missing = new Set(['spinda', 'ns-zorua']);
    const cur = fillItemsOf(cat.entries, s.statusOf, new Set(cat.categories.map((c) => c.id)));
    s.applyChanges('Faltantes', planFill('mark-pending', cur, missing).changes);
    expect(s.statusOf('spinda')).toBe('pending');
    expect(s.statusOf('ns-zorua')).toBe('pending');
    expect(s.statusOf('ns-purrloin')).toBe('registered');
    expect(s.statusOf('partner-pikachu-lets-go')).toBe('unassessed');
    const p = fillProgress(fillItemsOf(cat.entries, s.statusOf, new Set(cat.categories.map((c) => c.id))));
    expect(p.pending).toBe(2);
    s.applyChanges('Inverter', planFill('toggle', fillItemsOf(cat.entries, s.statusOf, new Set(cat.categories.map((c) => c.id))), missing).changes);
    expect(s.statusOf('spinda')).toBe('registered');
    expect(s.undo()).toBe('Inverter');
    expect(s.statusOf('spinda')).toBe('pending');
    expect(nextStatus('unassessed', 'missing')).toBe('pending');
  });
});

describe('persistência e backup', () => {
  it('objetivos persistem com tipo certo (exemplar × registro) e sobrevivem a recarga e backup/restauração', async () => {
    const { f, db } = await open();
    const s = new RegistryStore(SPECIAL_CONFIG, db, () => '2026-12-17T12:00:00Z');
    s.set('spinda', 'registered');
    s.set('dex-shiny-victini', 'registered');
    s.set('ns-zorua', 'pending');
    await s.flush();
    const goals = await db.getAll<{ id: string; kind: string; module: string; subjectId: string }>('goals');
    expect(goals.find((g) => g.id === 'goal:sp-spinda')).toMatchObject({ kind: 'specimen', module: 'special-pokemon', subjectId: 'special:spinda' });
    expect(goals.find((g) => g.id === 'goal:sp-dex-shiny-victini')?.kind).toBe('registration');
    const l = new SpecialLinks(db, () => NOW);
    l.link('spinda', { originKey: 'spinda', subjectId: 'species:spinda' });
    await l.flush();
    const snap = await db.snapshot('x');
    const parsed = parseBackup(JSON.stringify(makeBackup(snap.progress, { 'special-prefs': { version: 1, disabledCategories: ['purified-orre'] } })));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const target = await open();
    await target.db.replaceAll(parsed.backup.data, parsed.backup.settings);
    const s2 = new RegistryStore(SPECIAL_CONFIG, target.db, () => NOW);
    await s2.load();
    expect(s2.statusOf('spinda')).toBe('registered');
    expect(s2.statusOf('dex-shiny-victini')).toBe('registered');
    expect(s2.statusOf('ns-zorua')).toBe('pending');
    const l2 = new SpecialLinks(target.db, () => NOW);
    await l2.load();
    expect(l2.isLinked('spinda', spSpecimenId('spinda'))).toBe(true);
    expect(l2.entryIdsOf(spSpecimenId('spinda'))).toEqual(['spinda']);
    expect(await target.db.getSetting('special-prefs')).toEqual({ version: 1, disabledCategories: ['purified-orre'] });
    expect(spGoalId('spinda')).toBe('goal:sp-spinda');
    expect(normalizeFillPrefs(null).modules['special-pokemon']).toEqual({ mode: 'registered', onlyMissing: false });
  });
  it('não toca nos goals dos outros módulos nem de outro módulo com ids parecidos', async () => {
    const { db } = await open();
    await db.put('goals', { id: 'goal:md-tackle', module: 'move-dex', kind: 'registration', subjectId: 'move:tackle', state: 'registration_confirmed', updatedAt: NOW });
    const s = new RegistryStore(SPECIAL_CONFIG, db, () => NOW);
    await s.load();
    expect([...s.keys()]).toEqual([]);
  });

  it('todo objetivo tem sprite (espécie com imagem) e a lista do vídeo JmashTV está presente e fora do denominador', () => {
    const ids = new Set((JSON.parse(readFileSync(new URL('../public/data/v1/sprites.json', import.meta.url), 'utf8')) as { defaultFront: number[] }).defaultFront);
    for (const e of cat.entries.filter((x) => x.dex !== undefined)) expect(ids.has(e.dex!), `${e.id}: sem sprite da espécie #${e.dex}`).toBe(true);
    const v = cat.entries.filter((e) => e.category === 'jmashtv-checklist');
    expect(v.length).toBeGreaterThanOrEqual(50);
    for (const n of ['video-rby-charizard', 'video-johto-lugia', 'video-sinnoh-giratina', 'video-b2w2-kyurem', 'video-xy-yveltal', 'video-volcanion-mystery-gift', 'video-alola-fini', 'video-hidden-litwick', 'video-no-switch-simipour']) expect(by(n).evidence.sources).toEqual(['src:jmashtv-100-home']);
    for (const e of v) { expect(isEligible(e), e.id).toBe(false); expect(isMarkable(e), e.id).toBe(true); expect(e.evidence.grade).toBe('documented'); }
  });
});
