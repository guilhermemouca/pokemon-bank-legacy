import type { Catalog } from './schema';

const sortKeys = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys((v as Record<string, unknown>)[k])]));
  }
  return v;
};

/** Forma canônica: coleções de entidades ordenadas por `id`, chaves ordenadas. Arrays ordenados por semântica (rotas, condições) são preservados. */
export function canonicalize(c: Catalog): string {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(c)) {
    out[k] = Array.isArray(v) ? [...v].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) : v;
  }
  return JSON.stringify(sortKeys(out));
}

export async function catalogDigest(c: Catalog): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalize(c));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
