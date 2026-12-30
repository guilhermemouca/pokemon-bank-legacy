import { describe, expect, it } from 'vitest';
import { placeNear } from '../src/domain/reorder';

const list = [...'abcd'].map((id) => ({ id }));
const text = (l: { id: string }[]) => l.map((x) => x.id).join('');

describe('Reordenar', () => {
  it('coloca antes ou depois do item indicado', () => {
    expect(text(placeNear(list, list[0]!, { near: 'c', after: true }))).toBe('bcad');
    expect(text(placeNear(list, list[3]!, { near: 'a', after: false }))).toBe('dabc');
    expect(text(placeNear(list, list[1]!, { near: 'b', after: true }))).toBe('abcd');
  });
  it('aceita item de outra lista e põe no fim sem referência', () => {
    expect(text(placeNear(list, { id: 'x' }, { near: 'b', after: true }))).toBe('abxcd');
    expect(text(placeNear(list, { id: 'x' }, { near: 'sumiu', after: false }))).toBe('abcdx');
    expect(text(placeNear([], { id: 'x' }, { after: false }))).toBe('x');
    expect(text(list)).toBe('abcd');
  });
});
