/**
 * Catálogo estrutural de MÉTODOS e RECURSOS de obtenção (D-023). Cada entrada tem identificador estável e separa, rigorosamente:
 *   1. compatibilidade com a origem desejada (calculada pelo motor, NÃO está aqui);
 *   2. disponibilidade atual do método (`availability`);
 *   3. acesso pessoal ao recurso (preferência do usuário; ver progress/method-prefs);
 *   4. preferência de exibição (idem);
 *   5. dependência do Pokémon Bank (`bankDependency`).
 * Dados ausentes ficam ausentes: nenhuma tabela de encontro, origem ou requisito foi inventado. A maioria dos campos detalhados é
 * `unverified` (fonte: enunciado da tarefa); importadores/complementos futuros preenchem sem mudar este contrato.
 */
export type MethodGroup = 'main-game' | 'parallel-game' | 'app' | 'accessory' | 'service' | 'event' | 'mechanic';
export type GuideCategory = 'direct' | 'indirect' | 'evolution' | 'breeding' | 'form-change' | 'gift' | 'trade' | 'event' | 'distribution' | 'accessory' | 'historical';
export type MethodAvailability = 'executable' | 'conditional' | 'ended' | 'unknown';
export type BankDep = 'none' | 'required' | 'optional' | 'unknown';

export interface MethodDef {
  /** Estável: `amethod:<slug>`. */
  id: string;
  name: string;
  /** Geração em que o método surgiu (`null` = transversal). */
  generation: number | null;
  group: MethodGroup;
  category: GuideCategory;
  platform: string;
  relatedGames: readonly string[];
  /** Requisitos específicos (horários, passos, Watts, acessórios, versões, eventos, serviços). Vazio = não informado. */
  requirements: readonly string[];
  /** Jogos receptores (ids de jogo/versão). Vazio = não verificado. */
  receivers: readonly string[];
  /** Regra da origem resultante: NÃO presumir que um aplicativo dê a mesma origem a todos os Pokémon. */
  originRule: 'recorded-by-route-rules' | 'per-case' | 'unverified';
  /** Origem desejada/resultante pertence a quais marcas: sempre derivada da origem resultante, nunca do método. */
  availability: MethodAvailability;
  availabilityNote: string;
  bankDependency: BankDep;
  /** Método encerrado/histórico: só recomendado como executável se `availability` ≠ `ended`. */
  historical: boolean;
  evidence: { grade: 'unverified' | 'documented'; sources: readonly string[]; note: string };
}

const BRIEF = 'src:task-brief-009';
const U = (note: string) => ({ grade: 'unverified' as const, sources: [BRIEF], note });
const M = (id: string, name: string, generation: number | null, group: MethodGroup, category: GuideCategory, platform: string, extra: Partial<MethodDef> = {}): MethodDef => ({
  id: `amethod:${id}`, name, generation, group, category, platform, relatedGames: [], requirements: [], receivers: [], originRule: 'unverified',
  availability: 'unknown', availabilityNote: 'não verificada', bankDependency: 'unknown', historical: false, evidence: U('Previsto no enunciado da Tarefa 006-B; detalhes não verificados.'), ...extra,
});

export const METHODS: readonly MethodDef[] = [
  // Gerações I e II
  M('time-capsule', 'Time Capsule (Gen I ↔ Gen II, Virtual Console)', 2, 'service', 'indirect', 'Virtual Console (3DS)', {
    relatedGames: ['game:red-vc', 'game:blue-vc', 'game:yellow-vc', 'game:gold-vc', 'game:silver-vc', 'game:crystal-vc'], originRule: 'recorded-by-route-rules', availability: 'conditional',
    availabilityNote: 'Depende de possuir os dois jogos VC; o eShop do 3DS foi encerrado (não verificado nesta sessão).', bankDependency: 'none',
    requirements: ['Espécie de Gen I para ir à Gen I', 'Sem golpes de Gen II, Mail ou Pokémon/ovos exclusivos de Gen II na equipe (ao voltar à Gen I)'],
    evidence: { grade: 'documented', sources: ['src:bulbapedia-time-capsule', 'src:smogon-transfer-guide'], note: 'Regras de transferência do catálogo complementar (ruletpl:time-capsule-*).' },
  }),
  M('trade-versions', 'Troca entre versões', null, 'mechanic', 'trade', 'varia', { availability: 'conditional', availabilityNote: 'Exige segundo jogador/jogo.' }),
  M('historical-events', 'Eventos e distribuições históricas', null, 'event', 'event', 'varia', { availability: 'ended', historical: true, availabilityNote: 'Eventos encerrados; só como registro histórico.' }),
  // Geração III
  M('colosseum', 'Pokémon Colosseum', 3, 'parallel-game', 'gift', 'GameCube', { availability: 'conditional', originRule: 'per-case', relatedGames: ['game:colosseum'], receivers: ['game:ruby', 'game:sapphire', 'game:emerald', 'game:firered', 'game:leafgreen'], availabilityNote: 'Exige o jogo e hardware/rota própria de transferência (não verificado).' }),
  M('xd', 'Pokémon XD: Gale of Darkness', 3, 'parallel-game', 'gift', 'GameCube', { availability: 'conditional', originRule: 'per-case', relatedGames: ['game:xd'], receivers: ['game:ruby', 'game:sapphire', 'game:emerald', 'game:firered', 'game:leafgreen'] }),
  M('colosseum-bonus-disc', 'Colosseum Bonus Disc', 3, 'parallel-game', 'distribution', 'GameCube', { originRule: 'per-case' }),
  M('pokemon-channel', 'Pokémon Channel', 3, 'parallel-game', 'distribution', 'GameCube', { originRule: 'per-case' }),
  M('pokemon-box-rs', 'Pokémon Box: Ruby & Sapphire', 3, 'parallel-game', 'accessory', 'GameCube', { originRule: 'per-case' }),
  M('e-reader', 'e-Reader', 3, 'accessory', 'distribution', 'Game Boy Advance', { historical: true, availability: 'ended', availabilityNote: 'Hardware descontinuado; não verificado como executável.' }),
  // Geração IV
  M('pokewalker', 'Pokéwalker', 4, 'accessory', 'accessory', 'Pokéwalker (HG/SS)', { relatedGames: ['game:heartgold', 'game:soulsilver'], receivers: ['game:heartgold', 'game:soulsilver'], requirements: ['Acessório Pokéwalker', 'Passos/Watts (valores não verificados)'], originRule: 'per-case' }),
  M('pokemon-ranger', 'Pokémon Ranger e distribuições', 4, 'parallel-game', 'distribution', 'Nintendo DS', { originRule: 'per-case' }),
  M('pokemon-battle-revolution', 'Pokémon Battle Revolution', 4, 'parallel-game', 'gift', 'Wii', { originRule: 'per-case' }),
  M('my-pokemon-ranch', 'My Pokémon Ranch', 4, 'app', 'accessory', 'Wii', { availability: 'ended', historical: true, originRule: 'per-case' }),
  M('dual-slot', 'Dual-slot mode', 4, 'mechanic', 'direct', 'Nintendo DS / GBA', { availability: 'conditional', availabilityNote: 'Exige console DS/DS Lite com slot GBA (não verificado).' }),
  // Geração V
  M('dream-world', 'Pokémon Dream World (original)', 5, 'service', 'historical', 'Web (serviço encerrado)', {
    availability: 'ended', historical: true, availabilityNote: 'Serviço oficial encerrado: permanece no catálogo histórico e NÃO é recomendado como executável.', originRule: 'per-case',
  }),
  M('dream-radar', 'Pokémon Dream Radar', 5, 'app', 'direct', 'Nintendo 3DS', { relatedGames: ['game:black', 'game:white', 'game:black-2', 'game:white-2'], receivers: ['game:black', 'game:white', 'game:black-2', 'game:white-2'], availability: 'conditional', availabilityNote: 'Aplicativo distinto do Dream World; disponibilidade atual (eShop encerrada) não verificada.', originRule: 'per-case' }),
  // Geração VI
  M('friend-safari', 'Friend Safari', 6, 'mechanic', 'direct', 'Pokémon X/Y', { requirements: ['Códigos de amigo'], originRule: 'per-case' }),
  M('dexnav', 'DexNav', 6, 'mechanic', 'direct', 'Omega Ruby / Alpha Sapphire', { originRule: 'per-case' }),
  M('pokemon-link', 'Pokémon Link', 6, 'app', 'distribution', 'varia', { originRule: 'per-case' }),
  M('special-demos', 'Demonstrações especiais', null, 'event', 'distribution', 'Nintendo 3DS', { availability: 'ended', historical: true, originRule: 'per-case' }),
  // Geração VII
  M('island-scan', 'Island Scan', 7, 'mechanic', 'direct', 'Sun / Moon / Ultra', { originRule: 'per-case' }),
  M('qr-scanner', 'QR Scanner / distribuições por QR Code', 7, 'mechanic', 'distribution', 'Nintendo 3DS', { originRule: 'per-case' }),
  M('ultra-warp-ride', 'Ultra Warp Ride', 7, 'mechanic', 'direct', 'Ultra Sun / Ultra Moon', { originRule: 'per-case' }),
  // Transversais
  M('pokemon-go', 'Pokémon GO', null, 'service', 'direct', 'Mobile', { availability: 'executable', bankDependency: 'none', originRule: 'per-case', availabilityNote: 'Transferência ao HOME tem restrições próprias (não verificadas aqui).' }),
  M('evolution', 'Evolução', null, 'mechanic', 'evolution', 'varia', { availability: 'executable', originRule: 'recorded-by-route-rules' }),
  M('breeding', 'Reprodução', null, 'mechanic', 'breeding', 'varia', { availability: 'executable' }),
  M('npc-trade', 'Troca com NPC', null, 'mechanic', 'trade', 'varia', { availability: 'executable' }),
  M('player-trade', 'Troca entre jogadores', null, 'mechanic', 'trade', 'varia', { availability: 'conditional' }),
  M('fossils', 'Fósseis', null, 'mechanic', 'gift', 'varia', { availability: 'executable' }),
  M('gifts', 'Presentes', null, 'mechanic', 'gift', 'varia', { availability: 'executable' }),
  M('special-distributions', 'Distribuições especiais', null, 'event', 'distribution', 'varia', { availability: 'unknown' }),
  // Serviços de transferência (dimensão: dependência do Bank)
  M('poke-transporter', 'Poké Transporter', 7, 'service', 'indirect', 'Nintendo 3DS', {
    relatedGames: ['game:red-vc', 'game:crystal-vc'], originRule: 'recorded-by-route-rules', bankDependency: 'required', availability: 'conditional',
    availabilityNote: 'Leva ao Bank; o Bank é um serviço em encerramento (ver docs).',
    evidence: { grade: 'documented', sources: ['src:bulbapedia-poke-transporter'], note: 'Regras de transferência do catálogo complementar.' },
  }),
];
export const methodById = (id: string): MethodDef | undefined => METHODS.find((m) => m.id === id);

/** Métodos do catálogo implicados pelos saltos de uma rota (convenção de ids de regra; nunca inferido por texto livre). */
export function methodsOfHops(hopRuleIds: readonly string[]): string[] {
  const out = new Set<string>();
  for (const r of hopRuleIds) {
    if (r.includes('time-capsule')) out.add('amethod:time-capsule');
    if (r.includes('transporter')) out.add('amethod:poke-transporter');
  }
  return [...out];
}
