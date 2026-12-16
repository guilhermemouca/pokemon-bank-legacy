import type { Claimed, EvidenceGrade } from '../catalog/schema';

/** Ordem de força; `conflicting` é o mais fraco porque impede qualquer conclusão. */
const RANK: Record<EvidenceGrade, number> = {
  conflicting: 0, unverified: 1, inferred: 2, documented: 3, corroborated: 4, official: 5,
};

export function weakestGrade(grades: readonly EvidenceGrade[]): EvidenceGrade {
  if (grades.length === 0) return 'unverified';
  return grades.reduce((a, b) => (RANK[b] < RANK[a] ? b : a));
}

/** Regra/fato utilizável para um veredito (documented ou melhor). inferred/unverified/conflicting ⇒ nao-verificado. */
export function isUsableGrade(grade: EvidenceGrade): boolean {
  return RANK[grade] >= RANK.documented;
}

/** Rótulos para a UI (sempre texto, nunca só cor). `missing` = dado ausente. */
export function evidenceLabel(grade: EvidenceGrade | 'missing'): string {
  switch (grade) {
    case 'official':
    case 'corroborated': return 'Confirmado';
    case 'documented': return 'Documentado';
    case 'inferred': return 'Hipótese';
    case 'unverified': return 'Não verificado';
    case 'conflicting': return 'Conflitante';
    case 'missing': return 'Ausente';
  }
}

export const isMissing = <T>(c: Claimed<T>): c is { missing: true; note?: string } => 'missing' in c;

/** Valor conhecido de um dado `Claimed`, ou `undefined` se ausente. Nunca devolve valor padrão. */
export function knownValue<T>(c: Claimed<T> | undefined): T | undefined {
  return c && !isMissing(c) ? c.value : undefined;
}
