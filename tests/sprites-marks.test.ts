import { describe, expect, it } from 'vitest';
import { FEMALE_SPRITE_IDS } from '../src/catalog/sprite-variants';
import { spriteSource } from '../src/modules/origin-dex/Sprite';
import { MARKS } from '../src/domain/origin-marks';
import { groupOf } from '../src/domain/origin-equivalence';

describe('Sprites de variantes', () => {
  const ids = new Set([25, 26, 10080]);
  it('sexo feminino usa sprite próprio quando listado; senão substituto identificado (nunca silencioso)', () => {
    expect(FEMALE_SPRITE_IDS.has(25)).toBe(true);
    expect(spriteSource(ids, 25, 25, true, true)).toBe('own');
    expect(spriteSource(ids, 26, 26, true, true)).toBe('own'); // Raichu fêmea
    expect(spriteSource(new Set([1]), 1, 1, true, true)).toBe('species-fallback');
  });
  it('forma que compartilha o id da espécie é substituto; variedade com id próprio é sprite próprio', () => {
    expect(spriteSource(ids, 25, 25, true)).toBe('species-fallback');
    expect(spriteSource(ids, 10080, 25, true)).toBe('own');
    expect(spriteSource(new Set(), 10, 10, true)).toBe('none');
  });
});
describe('Origin Marks', () => {
  it('ausência legítima (Gen III–V) ≠ marca desconhecida; marca vem da origem, não da espécie', () => {
    expect(groupOf('version:black').mark).toBe('none');
    expect(groupOf('version:inexistente').mark).toBe('unknown');
    expect(MARKS.none.evidence).toBe('rule');
    expect(groupOf('group:paldea').mark).toBe('paldea');
  });
});
