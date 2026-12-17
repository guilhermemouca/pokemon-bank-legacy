import { arr, lit, num, obj, opt, str, validate, type Infer } from '../schema/core';
import { BANK_DEPENDENCY, claimed, evidenceSchema, id, isoDate, requirementSchema } from './schema';

/**
 * Catálogo de HOME Challenges (carregado sob demanda; Tarefa 008). Reutiliza `requirementSchema`, `evidenceSchema` e `claimed`.
 * Não reproduz a fonte: guarda rótulo de trabalho, o texto curto da tarefa (identificação) e requisitos factuais.
 * Nome oficial no app, recompensas e imagens NÃO são catalogados.
 */
export const HC_SECTIONS = lit('pokemon', 'trade', 'others', 'legacy');
export const HC_CATEGORIES = lit(
  'bank-action', 'transporter-origin', 'register-origin', 'register-set', 'deposit-origin',
  'dex-completion', 'collection-count', 'transfer-action', 'other',
);
/** active = listado no app · legacy = removido da lista se não concluído, ainda concluível (fonte) · hidden = oculto sem confirmação · unavailable = indisponível (declarado). Ausente = não verificado. */
export const HC_STATUS = lit('active', 'legacy', 'hidden', 'unavailable');
/** direct-bank-action: exige a ação no Bank · existing-specimens: segue concluível com exemplares já transferidos · independent. */
export const HC_CONTINUITY = lit('direct-bank-action', 'existing-specimens', 'independent');

export const hcLevelSchema = obj({ tier: num({ int: true, min: 1 }), target: opt(num({ int: true, min: 1 })) });

export const hcChallengeSchema = obj({
  id: id('challenge'),
  label: str({ min: 1 }),
  taskText: str({ min: 1 }),
  officialName: claimed(str()),
  section: HC_SECTIONS,
  category: HC_CATEGORIES,
  requirement: requirementSchema,
  status: claimed(HC_STATUS),
  /** Opcional: quando ausente, a continuidade é DERIVADA das regras de transferência (hipótese, rotulada). */
  bankContinuity: opt(claimed(HC_CONTINUITY)),
  /** Opcional: dependência do Bank declarada; ausente = derivada. */
  bankAffected: opt(claimed(BANK_DEPENDENCY)),
  levels: arr(hcLevelSchema),
  linkSubjectIds: opt(arr(id('species'))),
  note: opt(str()),
  evidence: evidenceSchema,
});
export type HcChallenge = Infer<typeof hcChallengeSchema>;

export const hcCatalogSchema = obj({
  manifest: obj({ schemaVersion: num({ int: true, min: 1 }), catalogVersion: str({ min: 1 }), consultedAt: isoDate, coverageNote: str({ min: 1 }) }),
  challenges: arr(hcChallengeSchema),
});
export type HcCatalog = Infer<typeof hcCatalogSchema>;

export function parseHcCatalog(raw: unknown): HcCatalog {
  const r = validate(hcCatalogSchema, raw);
  if (!r.ok) throw new Error(`Catálogo de HOME Challenges inválido: ${r.issues.slice(0, 3).map((i) => `${i.path}: ${i.message}`).join('; ')}`);
  const seen = new Set<string>();
  for (const c of r.value.challenges) {
    if (seen.has(c.id)) throw new Error(`ID duplicado no catálogo de HOME Challenges: ${c.id}`);
    seen.add(c.id);
  }
  return r.value;
}

/** Importação dinâmica: o catálogo vira chunk próprio e só é baixado com o módulo. */
let shared: Promise<HcCatalog> | null = null;
export const loadHcCatalog = (): Promise<HcCatalog> => (shared ??= import('./hc/challenges.json').then((m) => parseHcCatalog(m.default)).catch((e) => { shared = null; throw e; }));
