import { arr, lit, num, obj, opt, str, validate, type Infer } from '../schema/core';
import { evidenceSchema, id, isoDate } from './schema';

/**
 * Catálogo do módulo Special Pokémon (Tarefa 011; carregado sob demanda, chunk próprio). Cada objetivo separa:
 *  - `kind` (o que é): exemplar físico armazenável · registro exclusivo da Pokédex · forma temporária;
 *  - `acquisition` (como se obtém): distribuição histórica · ainda obtenível · depende de troca · alternativa anunciada · possibilidade teórica;
 *  - `availability` (quando): disponível · encerrado · anunciado · não verificado, com datas;
 *  - `bank` (dependência do Pokémon Bank).
 * Existência de forma na PokéAPI NÃO é evidência de armazenabilidade; todo objetivo tem `Evidence`; dado ausente fica ausente.
 */
export const SP_CATEGORY = lit('species-forms', 'shiny-exclusive', 'dex-registration', 'ns-pokemon', 'purified-orre', 'event-distribution', 'spinoff-gifts', 'jmashtv-checklist', 'exclusive-combos');
export type SpCategory = Infer<typeof SP_CATEGORY>;
export const SP_KIND = lit('physical', 'registration-only', 'temporary-form');
export type SpKind = Infer<typeof SP_KIND>;
export const SP_ACQUISITION = lit('historical-distribution', 'still-obtainable', 'trade-dependent', 'announced-alternative', 'theoretical');
export type SpAcquisition = Infer<typeof SP_ACQUISITION>;
export const SP_STATUS = lit('available', 'ended', 'announced', 'unverified');
export type SpStatus = Infer<typeof SP_STATUS>;
export const SP_BANK = lit('required', 'optional', 'none', 'unknown');
export type SpBank = Infer<typeof SP_BANK>;

const instant = str({ pattern: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/ });

export const spEntrySchema = obj({
  /** Slug estável; vira `special:<id>` (sujeito) e `goal:sp-<id>` (progresso). Nunca reutilizado. */
  id: str({ pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ }),
  category: SP_CATEGORY,
  name: str({ min: 1 }),
  /** Número da Pokédex Nacional da espécie (busca, sprite, vínculo com a Origin Living Dex). */
  dex: opt(num({ int: true, min: 1 })),
  form: opt(str({ pattern: /^[a-z0-9-]+$/ })),
  kind: SP_KIND,
  acquisition: SP_ACQUISITION,
  generation: opt(num({ int: true, min: 1 })),
  games: arr(str({ min: 1 })),
  /** Jogos do catálogo semente que satisfazem a origem exigida (associação de exemplares). */
  gameIds: arr(id('game')),
  availability: obj({ status: SP_STATUS, asOf: isoDate, opensOn: opt(isoDate), closesAt: opt(instant), note: opt(str()) }),
  bank: SP_BANK,
  bankNote: opt(str()),
  /** `unverified`: lista de trabalho, fora do denominador e nunca alterada em massa. */
  verification: lit('verified', 'unverified'),
  /** Opcional: pode ser marcado, mas fica fora do denominador principal. */
  optional: lit(true, false),
  requires: obj({
    shiny: opt(lit(true, false)), ball: opt(str()), level: opt(num({ int: true, min: 1, max: 100 })), ribbon: opt(str()), name: opt(str()),
    ability: opt(str()), move: opt(str()), nature: opt(str()), originGameIds: opt(arr(id('game'))),
  }),
  /** OT: `fixed` preserva o OT característico; nunca existe exigência universal de OT próprio. */
  ot: obj({ policy: lit('any', 'fixed', 'unknown'), name: opt(str()), tid: opt(str()), note: opt(str()) }),
  qr: opt(obj({
    status: lit('functional-documented', 'theoretical-no-known-code'),
    /** Link direto para o QR Code SOMENTE quando houver fonte acessível e verificável; nunca código gerado/fictício. */
    url: opt(str({ pattern: /^https:\/\// })),
    infoUrl: opt(str({ pattern: /^https:\/\// })),
    note: str({ min: 1 }),
    what: str({ min: 1 }),
  })),
  howTo: arr(str({ min: 1 })),
  conditions: arr(str({ min: 1 })),
  /** Vínculos com outros módulos (identificadores PokéAPI/nomes), usados só para navegação. */
  links: obj({ originDex: opt(str()), ability: opt(str()), move: opt(str()), homeChallenge: opt(str()) }),
  gaps: arr(str({ min: 1 })),
  evidence: evidenceSchema,
});
export type SpEntry = Infer<typeof spEntrySchema>;

export const spCategoryDefSchema = obj({ id: SP_CATEGORY, label: str({ min: 1 }), description: str({ min: 1 }), defaultEnabled: lit(true, false) });
export const spCatalogSchema = obj({
  manifest: obj({ schemaVersion: num({ int: true, min: 1 }), catalogVersion: str({ min: 1 }), consultedAt: isoDate, coverageNote: str({ min: 1 }) }),
  categories: arr(spCategoryDefSchema),
  entries: arr(spEntrySchema),
});
export type SpCatalog = Infer<typeof spCatalogSchema>;

export function parseSpCatalog(raw: unknown): SpCatalog {
  const r = validate(spCatalogSchema, raw);
  if (!r.ok) throw new Error(`Catálogo do Special Pokémon inválido: ${r.issues.slice(0, 3).map((i) => `${i.path}: ${i.message}`).join('; ')}`);
  const seen = new Set<string>();
  for (const e of r.value.entries) {
    if (seen.has(e.id)) throw new Error(`Objetivo duplicado no catálogo do Special Pokémon: ${e.id}`);
    seen.add(e.id);
    if (e.qr?.status === 'theoretical-no-known-code' && e.qr.url) throw new Error(`QR teórico não pode ter link: ${e.id}`);
    if (e.kind === 'registration-only' && !e.qr) throw new Error(`Registro exclusivo da Pokédex sem dados de QR: ${e.id}`);
  }
  return r.value;
}

let shared: Promise<SpCatalog> | null = null;
/** Importação dinâmica: chunk próprio, baixado só com o módulo. */
export const loadSpCatalog = (): Promise<SpCatalog> => (shared ??= import('./sp/special.json').then((m) => parseSpCatalog(m.default)).catch((e) => { shared = null; throw e; }));
