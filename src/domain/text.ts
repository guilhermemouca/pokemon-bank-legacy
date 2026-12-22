/** Texto e números: regras únicas para busca e exibição. */
/** Sem acentos, em minúsculas e sem espaços nas pontas, para comparar buscas. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/** Identificador PokéAPI → nome legível (`thunder-punch` → `Thunder Punch`). */
export const titleCase = (s: string) => s.split('-').map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(' ');
const FORMAT = new Intl.NumberFormat('pt-BR');
export const num = (n: number) => FORMAT.format(n);
