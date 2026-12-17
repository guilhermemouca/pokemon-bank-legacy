import type { TransferRule } from '../../catalog/schema';
import type { loadSeed } from '../../data/catalog';

type Seed = Awaited<ReturnType<typeof loadSeed>>;
const cache = new WeakMap<Seed, TransferRule[]>();
/** Regras de transferência (explícitas + modelos expandidos) para derivar dependência do Bank. */
export const allRulesList = (seed: Seed): TransferRule[] => {
  let r = cache.get(seed);
  if (!r) { r = [...seed.rules.values()]; cache.set(seed, r); }
  return r;
};
