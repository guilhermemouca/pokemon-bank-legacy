/**
 * Especificação CURADA do preset regional clássico de caixas (Origin Living Dex). Não é lido do HOME nem importado:
 * é um plano de organização do usuário, gerado deterministicamente a partir do catálogo (índice de espécies + `forms.json`)
 * e desta especificação. Mudar qualquer valor altera posições: incremente LAYOUT_VERSION e registre em docs/DECISIONS.md.
 *
 * Evidência: faixas regionais e chaves de formas conferem com a PokéAPI (revisão fixada). A armazenabilidade de cada forma
 * no HOME NÃO foi confirmada (Bulbapedia retornou HTTP 403 em 2026-12-16; ver docs/DATA_SOURCES.md): toda forma listada aqui
 * é uma escolha de planejamento `unverified`. Formas fora desta lista aparecem como "não classificadas", nunca como inexistentes.
 */
export const LAYOUT_VERSION = 4;
export const BOX_SIZE = 30;
export const BOX_COLUMNS = 6;
export const BOX_ROWS = 5;

export type RegionId = 'kanto' | 'johto' | 'hoenn' | 'sinnoh' | 'unova' | 'kalos' | 'alola' | 'galar' | 'hisui' | 'paldea';
export interface RegionSpec { id: RegionId; name: string; from: number; to: number; generation: number }

/** Região de introdução da espécie (faixas do número nacional). Hisui = espécies da Pokémon Legends: Arceus (899–905). */
export const REGIONS: readonly RegionSpec[] = [
  { id: 'kanto', name: 'Kanto', from: 1, to: 151, generation: 1 },
  { id: 'johto', name: 'Johto', from: 152, to: 251, generation: 2 },
  { id: 'hoenn', name: 'Hoenn', from: 252, to: 386, generation: 3 },
  { id: 'sinnoh', name: 'Sinnoh', from: 387, to: 493, generation: 4 },
  { id: 'unova', name: 'Unova', from: 494, to: 649, generation: 5 },
  { id: 'kalos', name: 'Kalos', from: 650, to: 721, generation: 6 },
  { id: 'alola', name: 'Alola', from: 722, to: 807, generation: 7 },
  { id: 'galar', name: 'Galar', from: 810, to: 898, generation: 8 },
  { id: 'hisui', name: 'Hisui', from: 899, to: 905, generation: 8 },
  { id: 'paldea', name: 'Paldea', from: 906, to: 1025, generation: 9 },
];

/** Espécies sem região de introdução convencional (Meltan e Melmetal: Pokémon GO / Let's Go). Distinto de exemplar com origem desconhecida. */
export const UNKNOWN_ORIGIN_SPECIES: readonly number[] = [808, 809];

export type KeySel = readonly string[] | { all: true; except?: readonly string[] };
export interface Collection { id: string; name: string; region: RegionId; species: string; keys: KeySel }

/** Coleções com caixa própria. A forma padrão da espécie (`d`) entra como alias do mesmo objetivo da caixa regional (sem duplicar progresso). */
export const COLLECTIONS: readonly Collection[] = [
  { id: 'cap-pikachu', name: 'Cap Pikachu', region: 'kanto', species: 'pikachu', keys: ['original-cap', 'hoenn-cap', 'sinnoh-cap', 'unova-cap', 'kalos-cap', 'alola-cap', 'partner-cap', 'world-cap'] },
  { id: 'unown', name: 'Unown Dex', region: 'johto', species: 'unown', keys: { all: true } },
  { id: 'vivillon', name: 'Vivillon Patt.', region: 'kalos', species: 'vivillon', keys: { all: true } },
  { id: 'alcremie', name: 'Alcremie', region: 'galar', species: 'alcremie', keys: { all: true } },
];

export interface AlternateSpec { species: string; keys: KeySel }
const ALT = (species: string, ...keys: string[]): AlternateSpec => ({ species, keys });
const ALL = (species: string, ...except: string[]): AlternateSpec => ({ species, keys: { all: true, except } });

/** Formas alternativas permanentes (não regionais, não Mega, não só de batalha), por região de introdução da espécie. */
export const ALTERNATES: Record<RegionId, readonly AlternateSpec[]> = {
  kanto: [],
  johto: [ALT('pichu', 'spiky-eared')],
  hoenn: [ALT('deoxys', 'attack', 'defense', 'speed')],
  sinnoh: [
    ALT('burmy', 'sandy', 'trash'), ALT('wormadam', 'sandy', 'trash'), ALT('shellos', 'east'), ALT('gastrodon', 'east'),
    ALT('rotom', 'heat', 'wash', 'frost', 'fan', 'mow'), ALT('dialga', 'origin'), ALT('palkia', 'origin'), ALT('giratina', 'origin'), ALT('shaymin', 'sky'),
    ALL('arceus', 'unknown'),
  ],
  unova: [
    ALT('basculin', 'blue-striped'), ALT('deerling', 'summer', 'autumn', 'winter'), ALT('sawsbuck', 'summer', 'autumn', 'winter'),
    ALT('tornadus', 'therian'), ALT('thundurus', 'therian'), ALT('landorus', 'therian'), ALT('kyurem', 'black', 'white'), ALT('keldeo', 'resolute'),
    ALT('genesect', 'douse', 'shock', 'burn', 'chill'),
  ],
  kalos: [
    ALT('greninja', 'battle-bond'), ALL('furfrou'), ALT('flabebe', 'yellow', 'orange', 'blue', 'white'), ALT('floette', 'yellow', 'orange', 'blue', 'white'), ALT('florges', 'yellow', 'orange', 'blue', 'white'),
    ALT('pumpkaboo', 'small', 'large', 'super'), ALT('gourgeist', 'small', 'large', 'super'), ALT('hoopa', 'unbound'),
  ],
  alola: [
    ALT('minior', 'orange', 'yellow', 'green', 'blue', 'indigo', 'violet'), ALT('oricorio', 'pom-pom', 'pau', 'sensu'), ALT('lycanroc', 'midnight', 'dusk'), ALT('necrozma', 'dusk', 'dawn'), ALT('magearna', 'original'), ALL('silvally'),
  ],
  galar: [
    ALT('sinistea', 'antique'), ALT('polteageist', 'antique'), ALT('toxtricity', 'low-key'), ALT('urshifu', 'rapid-strike'), ALT('zarude', 'dada'), ALT('calyrex', 'ice', 'shadow'),
  ],
  hisui: [ALT('enamorus', 'therian')],
  paldea: [
    ALT('maushold', 'family-of-three'), ALT('squawkabilly', 'blue-plumage', 'yellow-plumage', 'white-plumage'), ALT('tatsugiri', 'droopy', 'stretchy'),
    ALT('dudunsparce', 'three-segment'), ALT('gimmighoul', 'roaming'), ALT('ogerpon', 'wellspring-mask', 'hearthflame-mask', 'cornerstone-mask'),
    ALT('poltchageist', 'artisan'), ALT('sinistcha', 'masterpiece'),
  ],
};

/**
 * Região de introdução da FORMA quando difere da espécie e não há prefixo regional (metadado explícito; não depende do nome).
 * Valores `unverified` salvo Basculin Listrado Branco (exigido pelo produto: Hisui Regional). Bulbapedia não consultada.
 */
export const FORM_INTRO_REGION: Readonly<Record<string, RegionId>> = {
  'basculin/white-striped': 'hisui',
  'ursaluna/bloodmoon': 'paldea',
  'zygarde/10': 'alola',
  'zygarde/10-power-construct': 'alola',
  'zygarde/50-power-construct': 'alola',
};
/** Formas regionais (agrupadas pela região de introdução da FORMA): chave exata ou variante regional documentada na PokéAPI. */
const REGIONAL_FORM = /^(alola|galar|hisui|paldea)(?:-(?:standard|combat-breed|blaze-breed|aqua-breed))?$/;
export const regionalOf = (key: string): RegionId | null => {
  const m = REGIONAL_FORM.exec(key);
  return m ? (m[1] as RegionId) : null;
};
/** Região de introdução da forma (override explícito → prefixo regional → null = a da espécie). */
export const formRegionOf = (speciesIdentifier: string, key: string): RegionId | null => FORM_INTRO_REGION[`${speciesIdentifier}/${key}`] ?? regionalOf(key);

/** Formas excluídas por regra (nunca ocupam posição): Mega/só em batalha vêm do tipo; abaixo, as demais exclusões nomeadas. */
export const EXCLUDED_KEY = /(?:^|-)(?:totem|gmax|mega|primal|eternamax)(?:-|$)|^(?:rock-star|belle|pop-star|phd|libre|cosplay)$/;
