import type { Catalog } from './schema';

export function catalogIds(c: Catalog): Set<string> {
  const ids = new Set<string>();
  for (const k of ['sources', 'games', 'services', 'species', 'forms', 'abilities', 'moves', 'methods', 'transferRules', 'ruleTemplates', 'paths', 'registrationRules', 'challenges', 'actions', 'specials'] as const) {
    for (const e of c[k]) ids.add(e.id);
  }
  return ids;
}
