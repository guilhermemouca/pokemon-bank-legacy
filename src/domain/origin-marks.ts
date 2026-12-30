/**
 * Origin Marks. A marca é função da ORIGEM REGISTRADA do exemplar (jogo/plataforma de origem), nunca da geração da espécie,
 * da região de introdução, do jogo de captura nem do último jogo visitado. Rotas indiretas usam a origem RESULTANTE.
 *
 * Símbolos (Tarefa 016): 8 das marcas têm imagem no repositório msikma/pokesprite (`misc/origin-marks/home`, commit fixado; código MIT, imagens ©
 * Nintendo/Creatures/GAME FREAK — apenas REFERENCIADAS por URL, carregadas sob demanda e nunca redistribuídas, como os sprites). Lumiose e
 * Game Boy Advance não têm imagem verificada: mantêm o identificador textual (fallback discreto). Nada foi desenhado ou inventado.
 * Origin Marks da Bulbagarden Archives não foram consultadas (mesma política de Bulbapedia; imagens sem licença livre).
 *
 * Procedência: o mapeamento vem do conhecimento do mantenedor e do enunciado da tarefa; a página Bulbapedia "Origin mark"
 * NÃO foi consultada nesta sessão (acesso não autorizado/403). Logo, `evidence: 'unverified'` em todas as marcas com símbolo.
 * Não há recurso gráfico com procedência e licença verificadas: usa-se identificador textual compacto + nome acessível
 * (nunca um símbolo inventado que possa ser confundido com a marca oficial).
 */
import { cdnUrl } from './mirror';

export type MarkId = 'game-boy' | 'game-boy-advance' | 'pentagon' | 'clover' | 'lets-go' | 'galar' | 'sinnoh' | 'hisui' | 'paldea' | 'lumiose' | 'go' | 'none' | 'unknown';
export interface MarkInfo { id: MarkId; name: string; short: string; description: string; evidence: 'unverified' | 'rule' }

export const MARKS: Readonly<Record<MarkId, MarkInfo>> = {
  'game-boy': { id: 'game-boy', name: 'Marca Game Boy', short: 'GB', description: 'Pokémon de jogos Virtual Console de Game Boy (Gerações I e II). Kanto VC e Johto VC compartilham a marca, mas são origens distintas.', evidence: 'unverified' },
  'game-boy-advance': { id: 'game-boy-advance', name: 'Marca Game Boy Advance', short: 'GBA', description: 'Citada no enunciado para relançamentos de Switch; distinta da ausência de marca dos cartuchos originais de GBA. Não verificada.', evidence: 'unverified' },
  pentagon: { id: 'pentagon', name: 'Marca Pentágono', short: 'PEN', description: 'Pokémon de jogos da Geração VI (Kalos e Hoenn remake).', evidence: 'unverified' },
  clover: { id: 'clover', name: 'Marca Trevo', short: 'TRE', description: 'Pokémon de jogos da Geração VII em Alola.', evidence: 'unverified' },
  'lets-go': { id: 'lets-go', name: 'Marca Let’s Go', short: 'LG', description: 'Pokémon de Let’s Go, Pikachu! / Let’s Go, Eevee!.', evidence: 'unverified' },
  galar: { id: 'galar', name: 'Marca Galar', short: 'GAL', description: 'Pokémon de Sword / Shield.', evidence: 'unverified' },
  sinnoh: { id: 'sinnoh', name: 'Marca Sinnoh', short: 'SIN', description: 'Pokémon de Brilliant Diamond / Shining Pearl.', evidence: 'unverified' },
  hisui: { id: 'hisui', name: 'Marca Hisui', short: 'HIS', description: 'Pokémon de Pokémon Legends: Arceus.', evidence: 'unverified' },
  paldea: { id: 'paldea', name: 'Marca Paldea', short: 'PAL', description: 'Pokémon de Scarlet / Violet.', evidence: 'unverified' },
  lumiose: { id: 'lumiose', name: 'Marca Lumiose', short: 'LUM', description: 'Pokémon de Pokémon Legends: Z-A.', evidence: 'unverified' },
  go: { id: 'go', name: 'Marca GO', short: 'GO', description: 'Pokémon originados no Pokémon GO.', evidence: 'unverified' },
  none: { id: 'none', name: 'Sem marca (ausência legítima)', short: '—', description: 'Origens sem Origin Mark (por exemplo, jogos das Gerações III a V). Ausência de marca é um valor legítimo, não um dado faltando.', evidence: 'rule' },
  unknown: { id: 'unknown', name: 'Marca desconhecida', short: '?', description: 'A origem não está mapeada a uma marca verificada.', evidence: 'rule' },
};

export type MarkStatus = 'desired-only' | 'match' | 'divergent' | 'unknown';
/**
 * Marca desejada × obtida. `match` só indica igualdade de MARCA; a satisfação do objetivo usa a origem (grupo), nunca só a marca
 * (Kanto VC e Johto VC têm a mesma marca e origens diferentes).
 */
export function markStatus(desired: MarkId, obtained: MarkId | null): MarkStatus {
  if (obtained === null) return 'desired-only';
  if (desired === 'unknown' || obtained === 'unknown') return 'unknown';
  return desired === obtained ? 'match' : 'divergent';
}
export const markLabel = (m: MarkId) => `${MARKS[m].short} · ${MARKS[m].name}`;

export const MARK_ICON_REVISION = 'c5aaa610ff2acdf7fd8e2dccd181bca8be9fcb3e';
export const GIGANTAMAX_ICON = cdnUrl(`https://raw.githubusercontent.com/msikma/pokesprite/${MARK_ICON_REVISION}/misc/special-attribute/gigantamax-icon.png`);
const MARK_ICON_FILE: Partial<Record<MarkId, string>> = { 'game-boy': 'game-boy', pentagon: 'pentagon', clover: 'clover', 'lets-go': 'lets-go', galar: 'galar', sinnoh: 'sinnoh-gen8', hisui: 'hisui', go: 'go' };
/** URL do símbolo (pokesprite, commit fixado) ou `null` quando não há imagem verificada. */
export const markIconUrl = (m: MarkId): string | null => m === 'paldea'
  ? cdnUrl('https://raw.githubusercontent.com/kwsch/PKHeX/64cacb530903be80f5048c866e042cd58bc814ba/PKHeX.WinForms/Resources/img/Markings/gen_sv.png')
  : (MARK_ICON_FILE[m] ? cdnUrl(`https://raw.githubusercontent.com/msikma/pokesprite/${MARK_ICON_REVISION}/misc/origin-marks/home/${MARK_ICON_FILE[m]}.png`) : null);
