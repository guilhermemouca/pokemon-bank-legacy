import { expect, it } from 'vitest';
import { toggleCompletion } from '../src/progress/row-completion';
import { RegistryStore, HC_CONFIG, MOVE_DEX_CONFIG, ABILITY_DEX_CONFIG } from '../src/progress/registry-store';

for (const config of [MOVE_DEX_CONFIG, ABILITY_DEX_CONFIG]) {
  it(config.module + ' toggles actual completion independently of display mode', () => {
    const store = new RegistryStore(config, null);
    expect(toggleCompletion(store, ['1'])).toEqual([]);
    expect(store.statusOf('1')).toBe('registered');
    toggleCompletion(store, ['1']);
    expect(store.statusOf('1')).toBe('pending');
    expect(store.statusOf('2')).toBe('unassessed');
  });
}
it('groups challenge tiers and restores partial progress in a single undo', () => {
  const store = new RegistryStore(HC_CONFIG, null);
  const keys = ['challenge:test#1','challenge:test#2','challenge:test#3'];
  store.set(keys[0]!, 'registered');
  expect(toggleCompletion(store, keys)).toEqual([]);
  expect(keys.map(store.statusOf)).toEqual(['registered','registered','registered']);
  store.undo();
  expect(keys.map(store.statusOf)).toEqual(['registered','unassessed','unassessed']);
  store.redo();
  toggleCompletion(store, keys);
  expect(keys.map(store.statusOf)).toEqual(['pending','pending','pending']);
});
