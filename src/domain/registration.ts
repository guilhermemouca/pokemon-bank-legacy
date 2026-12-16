import type { Move, RegistrationRule, Requirement } from '../catalog/schema';
import type { PersonalAction, Registration } from '../progress/schema';
import { isUsableGrade } from './evidence';
import { isMissing } from './evidence';

export interface RegistrationContext {
  registrations: readonly Registration[];
  personalActions: readonly PersonalAction[];
}

export type ReqStatus = 'satisfied' | 'unsatisfied' | 'unknown';
export interface ReqResult {
  status: ReqStatus;
  requirement: Requirement;
  children?: ReqResult[];
}

/** Avalia requisitos individuais (folhas) e combinados (all/any). Folha `unverified` ⇒ `unknown`. */
export function evaluateRequirement(req: Requirement, ctx: RegistrationContext): ReqResult {
  switch (req.kind) {
    case 'registered': {
      const ok = ctx.registrations.some((r) =>
        r.subjectId === req.subjectId
        && (!req.originGameIds || (r.originGameId !== undefined && req.originGameIds.includes(r.originGameId)))
        && (!req.viaServiceId || r.viaServiceId === req.viaServiceId));
      return { status: ok ? 'satisfied' : 'unsatisfied', requirement: req };
    }
    case 'action':
      return { status: ctx.personalActions.some((a) => a.actionId === req.actionId) ? 'satisfied' : 'unsatisfied', requirement: req };
    case 'unverified':
      return { status: 'unknown', requirement: req };
    case 'all':
    case 'any': {
      const children = req.items.map((i) => evaluateRequirement(i, ctx));
      const has = (s: ReqStatus) => children.some((c) => c.status === s);
      let status: ReqStatus;
      if (req.kind === 'all') status = has('unsatisfied') ? 'unsatisfied' : has('unknown') ? 'unknown' : 'satisfied';
      else status = has('satisfied') ? 'satisfied' : has('unknown') ? 'unknown' : 'unsatisfied';
      return { status, requirement: req, children };
    }
  }
}

/** Folhas satisfeitas / total — progresso parcial de requisitos combinados. */
export function requirementProgress(r: ReqResult): { done: number; total: number } {
  if (!r.children) return { done: r.status === 'satisfied' ? 1 : 0, total: 1 };
  return r.children.map(requirementProgress).reduce((a, b) => ({ done: a.done + b.done, total: a.total + b.total }), { done: 0, total: 0 });
}

/** Registro sem posse só é aceito onde a regra o declara, com evidência utilizável. */
export function canRegisterWithoutPossession(rule: RegistrationRule | undefined): boolean {
  if (!rule || isMissing(rule.requiresPossession)) return false;
  return rule.requiresPossession.value === false && isUsableGrade(rule.requiresPossession.evidence.grade);
}

export interface RecordIssue { code: string; message: string }

export function checkRegistrationRecord(record: Registration, rule: RegistrationRule | undefined): RecordIssue[] {
  if (record.specimenId) return [];
  if (!rule) return [{ code: 'possession-required', message: 'sem exemplar vinculado e sem regra que permita registro sem posse' }];
  if (rule.subjectId !== record.subjectId) return [{ code: 'rule-subject-mismatch', message: 'regra de outro sujeito' }];
  if (canRegisterWithoutPossession(rule)) return [];
  const unknown = isMissing(rule.requiresPossession) || !isUsableGrade(rule.requiresPossession.evidence.grade);
  return [unknown
    ? { code: 'possession-exception-unverified', message: 'exceção de registro sem posse não verificada para este sujeito' }
    : { code: 'possession-required', message: 'a regra exige posse efetiva' }];
}

export interface IndirectCandidate { abilityId: string; ruleId: string; viaSubjectId: string; description: string }

/**
 * Registros indiretos de habilidade (ex.: Shadow Tag ao depositar Gengar). Retorna **candidatos**:
 * o app não infere registro (HOME_REGISTRATION §4); o usuário confirma.
 */
export function indirectAbilityCandidates(
  rules: readonly RegistrationRule[], registrations: readonly Registration[],
): IndirectCandidate[] {
  const out: IndirectCandidate[] = [];
  for (const rule of rules) {
    if (rule.kind !== 'ability') continue;
    if (registrations.some((r) => r.kind === 'ability' && r.subjectId === rule.subjectId)) continue;
    for (const via of rule.indirectVia) {
      if (registrations.some((r) => r.kind === 'dex' && r.subjectId === via.viaSubjectId)) {
        out.push({ abilityId: rule.subjectId, ruleId: rule.id, viaSubjectId: via.viaSubjectId, description: via.description });
      }
    }
  }
  return out;
}

/** Denominador da Move Dex: só registrável confirmado; ausentes e não registráveis ficam fora e visíveis. */
export function moveDexScope(moves: readonly Move[]) {
  const registrable: Move[] = [], excluded: Move[] = [], unverified: Move[] = [];
  for (const m of moves) {
    if (isMissing(m.registrable)) unverified.push(m);
    else if (!isUsableGrade(m.registrable.evidence.grade)) unverified.push(m);
    else (m.registrable.value ? registrable : excluded).push(m);
  }
  return { registrable, excluded, unverified };
}
