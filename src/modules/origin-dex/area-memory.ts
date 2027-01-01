const KEY = 'pbl-area-game';
const readGame = () => { try { const n = Number(localStorage.getItem(KEY)); return n > 0 ? n : null; } catch { return null; } };
/** Escolhas da visão Por área nesta visita. Só o jogo fica guardado no aparelho entre uma visita e outra. */
export const areaMemory = {
  now: { region: '', details: false, method: '', order: 'missing', grouped: false, focus: null as string | null, game: readGame(), query: '', timeFilter: 'now' },
};
export function rememberArea(next: typeof areaMemory.now) {
  if (next.game !== areaMemory.now.game && next.game !== null) try { localStorage.setItem(KEY, String(next.game)); } catch { /* vale só nesta visita */ }
  areaMemory.now = next;
}
/** Identidade de uma área na visão Por área. */
export const areaId = (slug: string | undefined, name: string) => JSON.stringify([slug, name]);
