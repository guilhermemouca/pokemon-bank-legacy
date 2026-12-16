import { validateCatalog } from '../src/catalog/validate';
import { seedCatalogRaw } from '../src/catalog/seed';
import type { Catalog, ObtainPath, TransferRule } from '../src/catalog/schema';

export const BANK_DEADLINE = '2027-02-26T03:00:00Z';
export const NOW = '2026-12-16T12:00:00Z';

const result = validateCatalog(seedCatalogRaw);
if (!result.catalog) throw new Error(`seed inválido: ${JSON.stringify(result.issues.slice(0, 5))}`);
export const catalog: Catalog = result.catalog;
export const rulesById = new Map<string, TransferRule>(catalog.transferRules.map((r) => [r.id, r]));
export const pathById = (id: string): ObtainPath => {
  const p = catalog.paths.find((x) => x.id === id);
  if (!p) throw new Error(`path inexistente: ${id}`);
  return p;
};
export const rulesOf = (id: string): TransferRule[] => pathById(id).hopRuleIds.map((r) => rulesById.get(r)!);
/** Clona o seed bruto para mutação em testes negativos. */
export const cloneRaw = (): Record<string, any[] & Record<string, any>> => structuredClone(seedCatalogRaw) as never;
