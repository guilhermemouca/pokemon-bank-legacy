import { arr, lit, num, obj, opt, str, validate, type Infer } from '../schema/core';
import { evidenceSchema, isoDate } from './schema';

/**
 * Catálogo complementar da Move Dex (Tarefa 009; carregado sob demanda). NÃO duplica a PokéAPI: guarda apenas o que ela não diz —
 * dependência do Bank documentada, rotas atribuídas na transferência (FRLG Switch/GO), regras de moveset e a regra geral de registro.
 * Todo item tem `Evidence`; fonte comunitária ⇒ no máximo `documented` ("documentado pela comunidade", não oficial).
 */
export const MV_BANK = lit('bank-required', 'alt-frlg-switch', 'alt-go');
export const MV_ROUTE_SOURCE = lit('frlg-switch', 'go');
export const MV_MOVESET_MODE = lit('preserved', 'replaced', 'replaced-change-moves');

export const mvRouteSchema = obj({
  source: MV_ROUTE_SOURCE,
  /** Identificador de espécie da PokéAPI (sem prefixo). */
  species: str({ pattern: /^[a-z0-9-]+$/ }),
  formNote: opt(str()),
  minLevel: num({ int: true, min: 1, max: 100 }),
  /** Ausente = "e acima" (ex.: nível 58+). */
  maxLevel: opt(num({ int: true, min: 1, max: 100 })),
});
export type MvRoute = Infer<typeof mvRouteSchema>;

export const mvEntrySchema = obj({
  /** Identificador do movimento na PokéAPI. */
  move: str({ pattern: /^[a-z0-9-]+$/ }),
  bank: MV_BANK,
  routes: arr(mvRouteSchema),
  note: opt(str()),
  evidence: evidenceSchema,
});
export type MvEntry = Infer<typeof mvEntrySchema>;

const textEv = obj({ text: str({ min: 1 }), evidence: evidenceSchema });
export const mvCatalogSchema = obj({
  manifest: obj({ schemaVersion: num({ int: true, min: 1 }), catalogVersion: str({ min: 1 }), consultedAt: isoDate, coverageNote: str({ min: 1 }) }),
  registration: obj({ general: textEv, changeMovesNote: textEv }),
  movesets: arr(obj({ id: str({ min: 1 }), label: str({ min: 1 }), mode: MV_MOVESET_MODE, text: str({ min: 1 }), evidence: evidenceSchema })),
  sketch: textEv,
  entries: arr(mvEntrySchema),
});
export type MvCatalog = Infer<typeof mvCatalogSchema>;

export function parseMvCatalog(raw: unknown): MvCatalog {
  const r = validate(mvCatalogSchema, raw);
  if (!r.ok) throw new Error(`Catálogo da Move Dex inválido: ${r.issues.slice(0, 3).map((i) => `${i.path}: ${i.message}`).join('; ')}`);
  const seen = new Set<string>();
  for (const e of r.value.entries) {
    if (seen.has(e.move)) throw new Error(`Movimento duplicado no catálogo da Move Dex: ${e.move}`);
    seen.add(e.move);
  }
  return r.value;
}

let shared: Promise<MvCatalog> | null = null;
/** Importação dinâmica: chunk próprio, baixado só com o módulo. */
export const loadMvCatalog = (): Promise<MvCatalog> => (shared ??= import('./mv/moves.json').then((m) => parseMvCatalog(m.default)).catch((e) => { shared = null; throw e; }));
