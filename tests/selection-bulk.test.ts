import { readFileSync } from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { buildLayout, type FormsIndex, type SpeciesRef } from '../src/domain/boxes';
import { BOX_SIZE } from '../src/catalog/boxspec';
import { EMPTY_SELECTION, applyPick, boxKeys, extendTo, rangeKeys, replaceKeys, selectionOrder, toggleKey } from '../src/domain/selection';
import { keysToApply, planBulk, type BulkTarget } from '../src/domain/bulk';
import { openProgressDb } from '../src/progress/db';
import { ProgressStore } from '../src/progress/store';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../public/data/v1/${p}`, import.meta.url), 'utf8'));
const index = read('index.json') as { rows: [number, string, string, number][] };
const species: SpeciesRef[] = index.rows.map(([id, identifier, name]) => ({ id, identifier, name }));
const layout = buildLayout(species, read('forms.json') as FormsIndex);
const order = selectionOrder(layout);
const NOW = '2026-12-17T00:00:00Z';
const mk = async () => { const db = await openProgressDb(new IDBFactory()); const s = new ProgressStore(db, () => NOW); await s.load(); return { db, s }; };

describe('Seleção', () => {
  it('ordem física única, sem posições reservadas; caixa tem no máx. 30 chaves', () => {
    expect(new Set(order).size).toBe(order.length);
    expect(boxKeys(layout, 0)).toHaveLength(30);
    const last = layout.boxes.find((b) => b.slots.some((s) => s === null));
    if (last) expect(boxKeys(layout, last.index).length).toBeLessThan(BOX_SIZE);
    expect(order.length).toBe(layout.entries.size - [...layout.entries.values()].filter((e) => e.alias && !order.includes(e.key)).length);
  });
  it('Ctrl alterna; Shift seleciona intervalo, inclusive entre caixas; clique simples não altera', () => {
    const a = order[2]!, b = order[40]!; // cruza a caixa 1 para a 2
    let sel = toggleKey(EMPTY_SELECTION, a);
    expect(sel.keys.has(a)).toBe(true);
    sel = applyPick(sel, order, b, { ctrl: false, shift: true });
    expect(sel.keys.size).toBe(39);
    expect(sel.anchor).toBe(a);
    expect(applyPick(sel, order, order[5]!, { ctrl: false, shift: false })).toBe(sel);
    sel = applyPick(sel, order, a, { ctrl: true, shift: false });
    expect(sel.keys.has(a)).toBe(false);
    expect(rangeKeys(order, b, a)).toEqual(rangeKeys(order, a, b));
  });
  it('Shift+setas amplia a partir da âncora; seleção usa chaves e sobrevive a filtros', () => {
    let sel = replaceKeys([order[10]!]);
    sel = extendTo(sel, order, order[10]!, order[12]!);
    expect([...sel.keys]).toEqual(order.slice(10, 13));
    sel = extendTo(sel, order, order[12]!, order[9]!);
    expect([...sel.keys]).toEqual(order.slice(9, 11));
  });
});

describe('Edição em massa', () => {
  const t = (key: string, goal?: any): BulkTarget => ({ key, goal });
  const g = (state: string, extra: object = {}) => ({ id: 'goal:x', module: 'origin-living-dex', kind: 'specimen', subjectId: 'species:x', state, updatedAt: NOW, ...extra });
  it('resumo por item: altera, ignora e incompatível (sem sobrescrever metadados)', () => {
    const plan = planBulk({ kind: 'ot', otKind: 'own' }, [t('a', g('obtained')), t('b', g('pending')), t('c', g('obtained', { otKind: 'third-party' })), t('d', g('obtained', { otKind: 'own' }))]);
    expect(plan.items.map((i) => i.status)).toEqual(['change', 'incompatible', 'incompatible', 'skip']);
    expect(keysToApply(plan)).toEqual(['a']);
    expect(keysToApply(planBulk({ kind: 'ot', otKind: 'own' }, [t('c', g('obtained', { otKind: 'third-party' }))], { overwrite: true }), { overwrite: true })).toEqual(['c']);
  });
  it('origem desejada valida cada espécie individualmente', () => {
    const plan = planBulk({ kind: 'desired', group: 'group:alola' }, [{ key: 'a', goal: undefined, candidateGroups: new Set(['group:alola']) }, { key: 'b', goal: undefined, candidateGroups: new Set(['group:kalos']) }, { key: 'c', goal: undefined, candidateGroups: null }]);
    expect(plan.items.map((i) => i.status)).toEqual(['change', 'incompatible', 'incompatible']);
  });
  it('origem obtida: sem exemplar é incompatível; declarada diferente é preservada', () => {
    const plan = planBulk({ kind: 'obtained-origin', origin: 'group:kalos' }, [t('a', g('pending')), t('b', g('obtained', { obtainedOriginId: 'group:alola', obtainedOriginSource: 'declared' })), t('c', g('obtained', { obtainedOriginId: 'group:alola', obtainedOriginSource: 'auto' }))]);
    expect(plan.items.map((i) => i.status)).toEqual(['incompatible', 'incompatible', 'change']);
  });
  it('transferência: não obtido incompatível; jogo diferente do de origem incompatível', () => {
    const plan = planBulk({ kind: 'transfer', gameId: 'game:red-vc' }, [t('a', g('pending')), t('b', g('obtained', { obtainedOriginId: 'game:gold-vc' })), t('c', g('obtained', { obtainedOriginId: 'game:blue-vc' }))]);
    expect(plan.items.map((i) => i.status)).toEqual(['incompatible', 'incompatible', 'change']);
  });
});

describe('Desfazer e refazer', () => {
  it('operação em massa é UMA ação; undo restaura, redo reaplica, persistência acompanha', async () => {
    const { s, db } = await mk();
    s.setState('bulbasaur', 'obtained'); // edição prévia, ação própria
    const failed = s.applyBulk({ kind: 'state', state: 'obtained' }, ['ivysaur', 'venusaur', 'charmander'], 'Registrar obtenção (3)');
    expect(failed).toEqual([]);
    expect(['ivysaur', 'venusaur', 'charmander'].map(s.stateOf)).toEqual(['obtained', 'obtained', 'obtained']);
    expect(s.nextUndo()).toBe('Registrar obtenção (3)');
    s.undo();
    expect(['ivysaur', 'venusaur', 'charmander'].map(s.stateOf)).toEqual(['pending', 'pending', 'pending']);
    expect(s.stateOf('bulbasaur')).toBe('obtained'); // ação anterior intacta
    s.redo();
    expect(s.stateOf('venusaur')).toBe('obtained');
    await s.flush();
    const again = new ProgressStore(db, () => NOW); await again.load();
    expect(again.stateOf('charmander')).toBe('obtained');
    s.undo(); await s.flush();
    const third = new ProgressStore(db, () => NOW); await third.load();
    expect(third.stateOf('charmander')).toBe('pending');
    expect(third.stateOf('bulbasaur')).toBe('obtained');
  });
  it('nova edição limpa o refazer; histórico é limitado; metadados preservados no undo', async () => {
    const { s } = await mk();
    s.setState('abra', 'obtained'); s.undo();
    expect(s.canRedo()).toBe(true);
    s.setState('abra', 'planned');
    expect(s.canRedo()).toBe(false);
    s.setSpecimen('mew', { otKind: 'own', obtainedDate: '2023-08-08' });
    s.applyBulk({ kind: 'ot', otKind: 'third-party' }, ['mew'], 'OT'); s.undo();
    expect(s.get('mew')).toMatchObject({ otKind: 'own', obtainedDate: '2023-08-08' });
    for (let i = 0; i < 120; i++) s.setState('abra', i % 2 ? 'obtained' : 'planned');
    let n = 0; while (s.undo()) n++;
    expect(n).toBe(ProgressStore.HISTORY_LIMIT);
  });
});

it('Gigantamax começa desligado, é independente de posse e preserva marcações anteriores', async () => {
  const {s,db} = await mk();
  expect(s.hasGigantamax('venusaur')).toBe(false);
  expect(s.setGigantamax('venusaur',true).ok).toBe(true);
  expect(s.stateOf('venusaur')).toBe('pending');
  expect(s.hasGigantamax('venusaur')).toBe(true);
  s.undo();
  expect(s.hasGigantamax('venusaur')).toBe(false);
  s.redo();
  s.setState('urshifu/rapid-strike-gigantamax-factor','obtained');
  expect(s.hasGigantamax('urshifu')).toBe(true);
  s.setGigantamax('urshifu',false);
  await s.flush();
  const again = new ProgressStore(db, () => NOW);
  await again.load();
  expect(again.hasGigantamax('venusaur')).toBe(true);
  expect(again.hasGigantamax('urshifu')).toBe(false);
  expect(again.stateOf('urshifu/rapid-strike-gigantamax-factor')).toBe('obtained');
});
