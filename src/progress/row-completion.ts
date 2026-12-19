import type { RegistryStore } from './registry-store';

export function toggleCompletion(store: RegistryStore, keys: string[]) {
  const before = keys.map(key => ({ key, from: store.statusOf(key) }));
  const to = before.every(x => x.from === 'registered') ? 'pending' : 'registered';
  return store.applyChanges(to === 'registered' ? 'Concluir' : 'Marcar como pendente',
    before.filter(x => x.from !== to).map(x => ({ ...x, to })));
}

