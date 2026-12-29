import { describe, expect, it } from 'vitest';
import { percent, plural } from '../src/domain/text';
import { RegistryStore, MOVE_DEX_CONFIG } from '../src/progress/registry-store';

describe('Textos comuns da interface', () => {
  it('usa o número certo e o separador de milhar', () => {
    expect(plural(1, 'item', 'itens')).toBe('1 item');
    expect(plural(0, 'item', 'itens')).toBe('0 itens');
    expect(plural(1200, 'item', 'itens')).toBe('1.200 itens');
  });
  it('só mostra 0% e 100% quando é exato', () => {
    expect(percent(0, 1000)).toBe('0%');
    expect(percent(1, 5000)).toBe('0,1%');
    expect(percent(4999, 5000)).toBe('99,9%');
    expect(percent(5000, 5000)).toBe('100%');
    expect(percent(0, 0)).toBe('0%');
  });
});

describe('Histórico dos registros', () => {
  it('informa o rótulo da próxima ação a desfazer e a refazer', () => {
    const s = new RegistryStore(MOVE_DEX_CONFIG, null);
    expect(s.nextUndo()).toBeUndefined();
    s.applyChanges('Marcar como registrados (1)', [{ key: 'pound', from: 'unassessed', to: 'registered' }]);
    expect(s.nextUndo()).toBe('Marcar como registrados (1)');
    s.undo();
    expect(s.nextUndo()).toBeUndefined();
    expect(s.nextRedo()).toBe('Marcar como registrados (1)');
  });
});
