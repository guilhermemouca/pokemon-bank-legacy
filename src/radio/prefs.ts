/**
 * Preferências do Pokémon Radio (Tarefa 014): `settings['radio-prefs']`, classe A (entram nos backups). Módulo mínimo (no JS inicial).
 * NUNCA guarda estado de reprodução: o rádio sempre inicia descarregado e pausado, mesmo com `enabled` verdadeiro.
 */
export const RADIO_PREFS_KEY = 'radio-prefs';
export interface RadioPrefs {
  version: 1;
  /** Interruptor geral: desligado ⇒ nenhum controle, nenhum chunk, nenhuma requisição. */
  enabled: boolean;
  /** Aviso de privacidade já lido e aceito (não autoriza carregar o player sem novo clique a cada sessão). */
  consent: boolean;
  volume: number;
  shuffle: boolean;
  /** Filtros da playlist: id do jogo e/ou geração (`null` = todos). */
  game: string | null;
  gen: number | null;
  /** Incluir jingles e faixas curtas (< 30 s) no embaralhamento. */
  includeShort: boolean;
}
export const DEFAULT_RADIO_PREFS: RadioPrefs = { version: 1, enabled: true, consent: false, volume: 50, shuffle: true, game: null, gen: null, includeShort: false };
export function normalizeRadioPrefs(raw: unknown): RadioPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof RadioPrefs, unknown>>;
  const d = DEFAULT_RADIO_PREFS;
  const vol = typeof r.volume === 'number' && Number.isFinite(r.volume) ? Math.min(100, Math.max(0, Math.round(r.volume))) : d.volume;
  return {
    version: 1,
    enabled: r.enabled !== false,
    consent: r.consent === true,
    volume: vol,
    shuffle: r.shuffle !== false,
    game: typeof r.game === 'string' ? r.game : null,
    gen: typeof r.gen === 'number' && Number.isInteger(r.gen) ? r.gen : null,
    includeShort: r.includeShort === true,
  };
}
