/** Catálogo compacto de faixas oficiais (gerado por scripts/radio-catalog.mjs; carregado só após a ativação do rádio). */
export interface RadioGame { id: string; name: string; gen: number; videoId: string; duration: number; lang: 'en' | 'ja'; count: number; note: string }
export interface RadioTrack { id: number; game: number; start: number; end: number; title: string; short: boolean }
/** Cobertura pedida: `game` presente = reproduzível por um vídeo oficial verificado; ausente = sem fonte oficial reproduzível localizada. */
export interface RadioCoverage { name: string; gen?: number; game?: string; note?: string }
export interface RadioCatalog { games: RadioGame[]; tracks: RadioTrack[]; coverage: RadioCoverage[]; noSource: string; verifiedOn: string }
export type RawRadio = { games: RadioGame[]; tracks: [number, number, number, string, 1?][]; coverage: RadioCoverage[]; noSource: string; verifiedOn: string };

export function toCatalog(raw: RawRadio): RadioCatalog {
  return { games: raw.games, coverage: raw.coverage, noSource: raw.noSource, verifiedOn: raw.verifiedOn, tracks: raw.tracks.map((t, id) => ({ id, game: t[0], start: t[1], end: t[2], title: t[3], short: t[4] === 1 })) };
}
let cached: Promise<RadioCatalog> | null = null;
export function loadRadioCatalog(): Promise<RadioCatalog> {
  cached ??= import('../catalog/radio/radio.json').then((m) => toCatalog(m.default as unknown as RawRadio));
  return cached;
}
export const watchUrl = (g: RadioGame, start: number) => `https://www.youtube.com/watch?v=${g.videoId}&t=${start}s`;
