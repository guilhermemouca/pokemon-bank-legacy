import type { RegistryStore } from './registry-store';

export function toggleCompletion(store: RegistryStore, keys: string[], target: 'registered' | 'pending' = 'registered') {
  const before = keys.map(key => ({ key, from: store.statusOf(key) }));
  const to = before.every(x => x.from === target) ? (target === 'registered' ? 'pending' : 'registered') : target;
  return store.applyChanges(to === 'registered' ? 'Concluir' : 'Marcar como pendente',
    before.filter(x => x.from !== to).map(x => ({ ...x, to })));
}

