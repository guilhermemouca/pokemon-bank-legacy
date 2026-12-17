import { arr, lit, num, obj, opt, str, validate, type Infer } from '../schema/core';
import { evidenceSchema, isoDate } from './schema';

/**
 * Catálogo complementar da Ability Dex (Tarefa 010; carregado sob demanda). NÃO duplica a PokéAPI (existência, associação a
 * espécies/formas, comum/oculta e habilidades antigas vêm de `abilities.json`/`abilitymap.json`). Guarda só o que ela não diz:
 * regras de itens (Capsule/Patch), métodos de obtenção, casos especiais e a tabela documentada de Hidden Abilities do Bank.
 * Todo item tem `Evidence`; fonte comunitária ⇒ no máximo `documented`; dedução do projeto ⇒ `inferred` com nota.
 */
export const AB_BANK = lit('none', 'bank-required', '3ds-bank', 'depends-on-game', 'depends-on-event');
export const AB_SPECIAL_KIND = lit('event-exclusive', 'variant', 'form-bound', 'fused-form');
const textEv = obj({ text: str({ min: 1 }), evidence: evidenceSchema });
const vgList = arr(num({ int: true, min: 1, max: 40 }));

export const abItemSchema = obj({
  id: lit('ability-capsule', 'ability-patch'),
  label: str({ min: 1 }),
  effect: str({ min: 1 }),
  /** O que o item pode conceder: habilidade comum ou Hidden Ability. */
  grants: lit('normal', 'hidden'),
  /** Grupos de versões (ids da PokéAPI) em que o item existe, segundo a fonte. */
  games: vgList,
  /** Só o Patch: grupos de versões em que também volta de Hidden Ability para comum. */
  returnToNormalGames: opt(vgList),
  evidence: evidenceSchema,
});
export type AbItem = Infer<typeof abItemSchema>;

export const abMethodSchema = obj({
  id: str({ pattern: /^[a-z0-9-]+$/ }),
  label: str({ min: 1 }),
  grants: str({ min: 1 }),
  games: vgList,
  bank: AB_BANK,
  note: str({ min: 1 }),
  evidence: evidenceSchema,
});
export type AbMethod = Infer<typeof abMethodSchema>;

export const abRouteSchema = obj({
  id: str({ pattern: /^[a-z0-9-]+$/ }),
  label: str({ min: 1 }),
  games: vgList,
  bank: AB_BANK,
  text: str({ min: 1 }),
  evidence: evidenceSchema,
});
export type AbRoute = Infer<typeof abRouteSchema>;

export const abSpecialSchema = obj({
  /** Identificador PokéAPI da habilidade (id estável; nunca o nome). */
  ability: str({ pattern: /^[a-z0-9-]+$/ }),
  kind: AB_SPECIAL_KIND,
  /** Itens que NÃO podem conceder esta habilidade. */
  forbids: arr(lit('ability-capsule', 'ability-patch')),
  text: str({ min: 1 }),
  routes: arr(abRouteSchema),
  evidence: evidenceSchema,
});
export type AbSpecial = Infer<typeof abSpecialSchema>;

export const abHiddenBankRowSchema = obj({
  target: lit('xy-oras', 'sm-usum'),
  species: str({ pattern: /^[a-z0-9-]+$/ }),
  formNote: opt(str()),
  methods: arr(str()),
});
export type AbHiddenBankRow = Infer<typeof abHiddenBankRowSchema>;

export const abCatalogSchema = obj({
  manifest: obj({ schemaVersion: num({ int: true, min: 1 }), catalogVersion: str({ min: 1 }), consultedAt: isoDate, coverageNote: str({ min: 1 }) }),
  registration: obj({ general: textEv }),
  items: arr(abItemSchema),
  methods: arr(abMethodSchema),
  specials: arr(abSpecialSchema),
  hiddenBank: obj({ note: str({ min: 1 }), evidence: evidenceSchema, rows: arr(abHiddenBankRowSchema) }),
});
export type AbCatalog = Infer<typeof abCatalogSchema>;

export function parseAbCatalog(raw: unknown): AbCatalog {
  const r = validate(abCatalogSchema, raw);
  if (!r.ok) throw new Error(`Catálogo da Ability Dex inválido: ${r.issues.slice(0, 3).map((i) => `${i.path}: ${i.message}`).join('; ')}`);
  const dup = (what: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const i of ids) { if (seen.has(i)) throw new Error(`${what} duplicado no catálogo da Ability Dex: ${i}`); seen.add(i); }
  };
  dup('Item', r.value.items.map((i) => i.id));
  dup('Método', r.value.methods.map((i) => i.id));
  dup('Habilidade especial', r.value.specials.map((i) => i.ability));
  return r.value;
}

let shared: Promise<AbCatalog> | null = null;
/** Importação dinâmica: chunk próprio, baixado só com o módulo. */
export const loadAbCatalog = (): Promise<AbCatalog> => (shared ??= import('./ab/abilities.json').then((m) => parseAbCatalog(m.default)).catch((e) => { shared = null; throw e; }));
