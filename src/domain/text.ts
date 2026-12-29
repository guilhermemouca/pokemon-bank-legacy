/** Texto e números: regras únicas para busca e exibição. */
/** Sem acentos, em minúsculas e sem espaços nas pontas, para comparar buscas. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/** Identificador PokéAPI → nome legível (`thunder-punch` → `Thunder Punch`). */
export const titleCase = (s: string) => s.split('-').map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(' ');
const FORMAT = new Intl.NumberFormat('pt-BR');
export const num = (n: number) => FORMAT.format(n);
/** Contagem com o substantivo no número certo: `1 item`, `1.200 itens`. */
export const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;
/** Porcentagem com uma casa; só mostra 0% ou 100% quando é exato. */
export function percent(done: number, total: number): string {
  if (total <= 0) return '0%';
  const p = (done / total) * 100;
  const shown = done > 0 && done < total ? Math.min(Math.max(p, 0.1), 99.9) : p;
  return `${shown.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}
