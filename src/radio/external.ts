import { watchUrl, type RadioCatalog } from './catalog';
import { eligibleTracks } from './queue';

/**
 * Reprodução em aba externa: abre um vídeo OFICIAL do YouTube (no instante de uma faixa sorteada entre os jogos habilitados) numa nova aba.
 * É um link comum: este site não carrega nada do YouTube, não controla essa aba e, depois da faixa, o vídeo segue sequencialmente.
 */
export function pickExternal(c: RadioCatalog, disabled: readonly string[], rng: () => number = Math.random): { url: string; title: string; game: string } | null {
  const ids = eligibleTracks(c, { disabled });
  if (!ids.length) return null;
  const t = c.tracks[ids[Math.floor(rng() * ids.length)]!]!;
  const g = c.games[t.game]!;
  return { url: watchUrl(g, t.start), title: t.title, game: g.name };
}
