/**
 * Elegibilidade de formas no Pokémon HOME (D-022). Diferencia quatro conceitos que NUNCA se confundem:
 *   compatibilidade com o Bank ≠ possibilidade de transferir ao HOME ≠ armazenamento físico (caixa) ≠ registro na Pokédex.
 * A existência de uma variedade na PokéAPI NÃO é evidência de armazenabilidade.
 *
 * Fonte efetivamente consultada: PokéPC, "Pokémon and Forms That Cannot Be Stored in HOME" (verificada pela fonte em
 * 2026-09-24; lida nesta sessão em 2026-12-16). Bulbapedia (Pokédex (HOME), Pokémon HOME) NÃO foi consultada (HTTP 403 /
 * acesso não autorizado). Forma fora da lista de bloqueio NÃO é prova de armazenabilidade: recebe `storable` com evidência
 * `not-on-blocklist`; forma sem classificação vai à área de revisão (`unknown`).
 */
export type HomeStatus =
  | 'storable' // pode ocupar posição física (ver `evidence`)
  | 'not-transferable' // não entra no HOME
  | 'reverts' // reverte à forma base na transferência (a forma alterada não é armazenada)
  | 'combined' // fusão que exige separação no jogo de origem antes da transferência
  | 'temporary' // transformação de batalha/temporária; pode ser registrável na Pokédex, sem armazenamento individual
  | 'unknown'; // compatibilidade não verificada
export type HomeEvidence = 'pokepc-2026-09-24' | 'not-on-blocklist' | 'rule' | 'none';
export interface HomeClass { status: HomeStatus; evidence: HomeEvidence; reason: string; dexRegistrable: boolean }

export const HOME_STATUS_LABEL: Record<HomeStatus, string> = {
  storable: 'Armazenável (não consta na lista de bloqueio)',
  'not-transferable': 'Não transferível ao HOME',
  reverts: 'Reverte à forma base na transferência',
  combined: 'Fusão: exige separação antes da transferência',
  temporary: 'Transformação temporária (sem armazenamento individual)',
  unknown: 'Compatibilidade não verificada',
};

const K = 'pokepc-2026-09-24' as const;
const NOT_TRANSFERABLE: Record<string, readonly string[]> = {
  pichu: ['spiky-eared'],
  pikachu: ['starter', 'rock-star', 'belle', 'pop-star', 'phd', 'libre', 'cosplay'],
  eevee: ['starter'],
};
const REVERTS: Record<string, readonly string[] | '*'> = {
  dialga: ['origin'], palkia: ['origin'], giratina: ['origin'],
  genesect: ['douse', 'shock', 'burn', 'chill'],
  ogerpon: ['wellspring-mask', 'hearthflame-mask', 'cornerstone-mask'],
  zacian: ['crowned'], zamazenta: ['crowned'],
};
/** Arceus (exceto `unknown`, não listado) e Silvally (exceto a forma Normal): formas por Plate/Memory revertem. */
const REVERTS_ALL_BUT: Record<string, readonly string[]> = { arceus: ['unknown', 'normal'], silvally: ['normal'] };
const COMBINED: Record<string, readonly string[]> = { kyurem: ['black', 'white'], necrozma: ['dusk', 'dawn'], calyrex: ['ice', 'shadow'] };
const TEMPORARY_O = /^(?:(?:red|orange|yellow|green|blue|indigo|violet)-meteor)$/; // Minior (Meteor Form)
const RULE_EXCLUDED = /(?:^|-)(?:totem|gmax|mega|primal|eternamax)(?:-|$)/;

/** Classifica uma forma. `kind`: 'o' permanente (PokéAPI), 'b' só de batalha, 'm' mega. */
export function classifyForm(speciesIdentifier: string, formKey: string, kind: string): HomeClass {
  if (NOT_TRANSFERABLE[speciesIdentifier]?.includes(formKey)) return { status: 'not-transferable', evidence: K, reason: 'Listada como variante que não pode entrar no HOME.', dexRegistrable: false };
  const rv = REVERTS[speciesIdentifier];
  if (rv && rv !== '*' && rv.includes(formKey)) return { status: 'reverts', evidence: K, reason: 'Reverte à forma base ao transferir (itens ficam no jogo de origem).', dexRegistrable: false };
  const ex = REVERTS_ALL_BUT[speciesIdentifier];
  if (ex && !ex.includes(formKey)) return { status: 'reverts', evidence: K, reason: 'Forma por Plate/Memory reverte ao transferir.', dexRegistrable: false };
  if (COMBINED[speciesIdentifier]?.includes(formKey)) return { status: 'combined', evidence: K, reason: 'Fusão: separar no jogo de origem e transferir cada componente.', dexRegistrable: false };
  if (kind === 'b' || kind === 'm' || TEMPORARY_O.test(formKey) || (speciesIdentifier === 'minior' && formKey.endsWith('-meteor'))) {
    return { status: 'temporary', evidence: K, reason: 'Transformação de batalha/temporária: o corpo transformado não é armazenado; a Pokédex pode registrar a forma temporária.', dexRegistrable: true };
  }
  if (RULE_EXCLUDED.test(formKey)) return { status: 'not-transferable', evidence: 'rule', reason: 'Totem/Gigantamax/Mega/Primal/Eternamax: não ocupam posição (regra de planejamento).', dexRegistrable: false };
  return { status: 'storable', evidence: 'not-on-blocklist', reason: 'Não consta na lista de formas não armazenáveis; armazenabilidade individual não confirmada.', dexRegistrable: false };
}
export const isBlocked = (c: HomeClass) => c.status !== 'storable' && c.status !== 'unknown';
