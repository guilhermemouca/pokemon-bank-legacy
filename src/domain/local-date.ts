/** Data (AAAA-MM-DD) no calendário do aparelho. `toISOString` é UTC e, no Brasil, já vira o dia às 21h. */
export function localDay(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
