import { expect, it } from 'vitest';
import { loadHcCatalog } from '../src/catalog/hc';
import base from '../src/catalog/hc/challenges.json';
import { toggleCompletion } from '../src/progress/row-completion';
import { RegistryStore, HC_CONFIG, hcKey } from '../src/progress/registry-store';
import { tiersOf } from '../src/domain/challenges';

it('covers all four HOME lists and retains saved tier keys', async () => {
  const {challenges} = await loadHcCatalog();
  expect(['pokemon','trade','others','legacy'].map(s=>challenges.filter(c=>c.section===s).length)).toEqual([213,56,11,6]);
  for (const old of base.challenges) {
    const c = challenges.find(x=>x.id===old.id)!;
    expect(c.label).toBe(old.taskText);
    expect(c.levels).toEqual(old.levels);
  }
  const store = new RegistryStore(HC_CONFIG,null);
  for (const c of challenges) {
    const keys = tiersOf(c).map(t=>hcKey(c.id,t));
    expect(toggleCompletion(store,keys,'pending')).toEqual([]);
    expect(keys.every(k=>store.statusOf(k)==='pending')).toBe(true);
    expect(toggleCompletion(store,keys,'pending')).toEqual([]);
    expect(keys.every(k=>store.statusOf(k)==='registered')).toBe(true);
  }
});
