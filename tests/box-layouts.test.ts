import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOX_SIZE } from '../src/catalog/boxspec';
import { buildLayout, type FormsIndex, type SpeciesRef } from '../src/domain/boxes';
import {
  addBox, deleteBox, exportLayout, fromLayout, locateKey, materialize, moveBox, moveSlots, nationalPreset, normalizeLayoutSetting, optimizedPreset,
  parseLayoutImport, placeKey, renameBox, swapSlots, unplace, type LayoutData,
} from '../src/domain/box-layouts';

// Dados reais importados (public/data) como base; nenhuma fixture sintética de fatos Pokémon.
const read = (p: string) => JSON.parse(readFileSync(new URL(`../public/data/v1/${p}`, import.meta.url), 'utf8'));
const species: SpeciesRef[] = (read('index.json') as { rows: [number, string, string][] }).rows.map(([id, identifier, name]) => ({ id, identifier, name }));
const base = buildLayout(species, read('forms.json') as FormsIndex);
const primaryKeys = (l: typeof base) => [...l.entries.values()].filter((e) => !e.alias).map((e) => e.key).sort();
const placedKeys = (d: LayoutData) => d.boxes.flatMap((b) => b.slots.filter((s): s is string => !!s && !s.startsWith('='))).sort();

describe('Layouts de caixas', () => {
  it('Classic reproduz o layout atual sem alterar posições', () => {
    const m = materialize(fromLayout(base), base);
    expect(m.layout.boxes.map((b) => b.slots.map((s) => s?.key ?? null))).toEqual(base.boxes.map((b) => b.slots.map((s) => s?.key ?? null)));
    expect(m.recovered).toEqual([]);
  });
  it.each([['optimized', optimizedPreset(base)], ['national', nationalPreset(base)]] as const)('%s: 30 posições, todos os objetivos exatamente uma vez', (_n, d) => {
    expect(d.boxes.every((b) => b.slots.length === BOX_SIZE)).toBe(true);
    expect(placedKeys(d)).toEqual(primaryKeys(base).filter((k) => placedKeys(d).includes(k)));
    const m = materialize(d, base);
    expect(m.recovered).toEqual([]);
    expect(new Set(m.layout.boxes.map((b) => b.id)).size).toBe(m.layout.boxes.length);
  });
  it('National Dex Order ordena por número', () => {
    const first = nationalPreset(base).boxes[0]!.slots.slice(0, 3);
    expect(first[0]).toBe('bulbasaur'); expect(first[1]).toBe('ivysaur');
  });
  it('excluir caixa não perde objetivos: ficam recuperáveis e reaparecem ao materializar', () => {
    const d = fromLayout(base);
    const gone = d.boxes[0]!, keys = gone.slots.filter((s): s is string => !!s);
    const next = deleteBox(d, gone.id);
    expect(next.displaced).toEqual(keys);
    const m = materialize(next, base);
    expect(m.recovered).toEqual(expect.arrayContaining(keys));
    expect(m.layout.entries.has(keys[0]!)).toBe(true);
  });
  it('trocar, mover vários e desfazer por imutabilidade', () => {
    const d = fromLayout(base), b = d.boxes[0]!.id;
    const a0 = d.boxes[0]!.slots[0], a1 = d.boxes[0]!.slots[1];
    const sw = swapSlots(d, { box: b, slot: 0 }, { box: b, slot: 1 });
    expect(sw.boxes[0]!.slots.slice(0, 2)).toEqual([a1, a0]);
    expect(d.boxes[0]!.slots[0]).toBe(a0);
    const mv = moveSlots(d, [{ box: b, slot: 0 }, { box: b, slot: 1 }], { box: b, slot: 10 })!;
    expect(placedKeys(mv)).toEqual(placedKeys(d));
    expect(mv.boxes[0]!.slots[10]).toBe(a0); expect(mv.boxes[0]!.slots[11]).toBe(a1);
    expect(moveSlots(d, [{ box: b, slot: 0 }, { box: b, slot: 1 }], { box: b, slot: 29 })).toBeNull();
  });
  it('mover sobre ocupados não duplica nem perde', () => {
    const d = fromLayout(base), b = d.boxes[0]!.id;
    const mv = moveSlots(d, [{ box: b, slot: 0 }, { box: b, slot: 1 }], { box: b, slot: 1 })!;
    expect(placedKeys(mv)).toEqual(placedKeys(d));
  });
  it('retirar e recolocar; caixas novas têm ids estáveis; renomear e reordenar', () => {
    let d = fromLayout(base); const b = d.boxes[0]!.id, k = d.boxes[0]!.slots[0]!;
    d = unplace(d, [{ box: b, slot: 0 }]);
    expect(d.displaced).toContain(k);
    d = placeKey(d, k, { box: b, slot: 0 })!;
    expect(d.displaced).not.toContain(k);
    d = addBox(d, 'Minha caixa'); const id = d.boxes.at(-1)!.id;
    d = deleteBox(d, id); d = addBox(d);
    expect(d.boxes.at(-1)!.id).not.toBe(id);
    d = renameBox(d, b, 'Kanto A'); expect(d.boxes[0]!.name).toBe('Kanto A');
    d = moveBox(d, b, 2); expect(d.boxes[2]!.id).toBe(b);
    expect(locateKey(d, k)).toEqual({ box: b, slot: 0 });
  });
  it('catálogo novo: chaves ausentes do layout vão para caixas de recuperação; chaves desconhecidas são preservadas', () => {
    const d = fromLayout(base);
    d.boxes[0]!.slots[0] = 'especie-inexistente';
    const m = materialize(d, base);
    expect(m.unknown).toEqual(['especie-inexistente']);
    expect(m.recovered).toContain('bulbasaur');
  });
  it('exporta/importa independentemente do backup e rejeita arquivos inválidos', () => {
    const d = addBox(fromLayout(base), 'X');
    const r = parseLayoutImport(exportLayout(d));
    expect(r.ok && r.data.boxes.length).toBe(d.boxes.length);
    expect(parseLayoutImport('{').ok).toBe(false);
    expect(parseLayoutImport(JSON.stringify({ app: 'pokemon-bank-legacy', progress: {} })).ok).toBe(false);
    expect(parseLayoutImport(JSON.stringify({ app: 'pokemon-bank-legacy-layout', layout: { boxes: [{ id: 'a', slots: [] }, { id: 'a', slots: [] }] } })).ok).toBe(false);
    expect(normalizeLayoutSetting({ active: 'custom' }).active).toBe('classic');
  });
});
