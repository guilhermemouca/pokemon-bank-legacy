import type { BankDependency, Condition, EvidenceGrade, TransferRule } from '../catalog/schema';
import { isUsableGrade, weakestGrade } from './evidence';

/** Exemplar para avaliação; fatos ausentes ficam `undefined` (⇒ resultado nao-verificado, nunca palpite). */
export interface SpecimenInput {
  speciesId: string;
  level?: number;
  /** Geração de introdução da espécie (dado importado), p.ex. para elegibilidade em Time Capsule. */
  introGeneration?: number;
  facts?: Record<string, boolean>;
}

export type Verdict = 'allowed' | 'denied' | 'unverified';

export interface Reason {
  code: string;
  message: string;
}

export interface HopResult {
  ruleId: string;
  verdict: Verdict;
  reasons: Reason[];
}

export interface RouteResult {
  verdict: Verdict;
  hops: HopResult[];
  /** Metadados resultantes, em ordem. Com veredito `unverified` por fatos ausentes, valem "se o exemplar for elegível". */
  resulting: { recordedOriginGameId?: string; originMarkId?: string; heldItemRemoved: boolean };
  /** Qualidade da evidência = elo mais fraco da cadeia. Independente do veredito. */
  chainGrade: EvidenceGrade;
  bankDependency: BankDependency;
  notes: string[];
}

export function combineBankDependency(deps: readonly BankDependency[]): BankDependency {
  if (deps.includes('required')) return 'required';
  if (deps.includes('unknown')) return 'unknown';
  if (deps.includes('optional')) return 'optional';
  return 'none';
}

type CondOutcome = { status: 'pass' } | { status: 'fail' | 'unknown'; reason: Reason };

function evalCondition(c: Condition, s: SpecimenInput): CondOutcome {
  const applies = (list?: string[]) => !list || list.includes(s.speciesId);
  switch (c.kind) {
    case 'species-only':
      return c.speciesIds.includes(s.speciesId)
        ? { status: 'pass' }
        : { status: 'fail', reason: { code: 'species-not-eligible', message: `${s.speciesId} não consta entre as espécies elegíveis` } };
    case 'species-blocked':
      return c.speciesIds.includes(s.speciesId)
        ? { status: 'fail', reason: { code: 'species-blocked', message: c.reason } }
        : { status: 'pass' };
    case 'intro-generation': {
      if (s.introGeneration === undefined) return { status: 'unknown', reason: { code: 'missing-intro-generation', message: 'geração de introdução não informada' } };
      const ok = (c.min === undefined || s.introGeneration >= c.min) && (c.max === undefined || s.introGeneration <= c.max);
      return ok ? { status: 'pass' } : { status: 'fail', reason: { code: 'generation-not-eligible', message: c.reason } };
    }
    case 'min-level':
      if (!applies(c.appliesTo)) return { status: 'pass' };
      if (s.level === undefined) return { status: 'unknown', reason: { code: 'missing-level', message: 'nível do exemplar não informado' } };
      return s.level >= c.level
        ? { status: 'pass' }
        : { status: 'fail', reason: { code: 'level-too-low', message: c.reason } };
    case 'fact': {
      if (!applies(c.appliesTo)) return { status: 'pass' };
      const v = s.facts?.[c.key];
      if (v === undefined) return { status: 'unknown', reason: { code: `missing-fact:${c.key}`, message: `fato do exemplar não informado: ${c.key}` } };
      return v === c.equals
        ? { status: 'pass' }
        : { status: 'fail', reason: { code: `fact-failed:${c.key}`, message: c.reason } };
    }
  }
}

/** `now` (ISO UTC) é opcional; sem ele o encerramento do salto não é avaliado. */
export function evaluateHop(rule: TransferRule, s: SpecimenInput, now?: string): HopResult {
  const reasons: Reason[] = [];
  if (!isUsableGrade(rule.evidence.grade)) {
    return {
      ruleId: rule.id,
      verdict: 'unverified',
      reasons: [{ code: 'rule-not-verified', message: `regra com evidência ${rule.evidence.grade}` }],
    };
  }
  if (now && rule.closesAt && now >= rule.closesAt) {
    return { ruleId: rule.id, verdict: 'denied', reasons: [{ code: 'route-closed', message: `salto encerrado em ${rule.closesAt}` }] };
  }
  let failed = false;
  let unknown = false;
  for (const c of rule.conditions) {
    const o = evalCondition(c, s);
    if (o.status === 'fail') { failed = true; reasons.push(o.reason); }
    else if (o.status === 'unknown') { unknown = true; reasons.push(o.reason); }
  }
  return { ruleId: rule.id, verdict: failed ? 'denied' : unknown ? 'unverified' : 'allowed', reasons };
}

export function evaluateRoute(rules: readonly TransferRule[], s: SpecimenInput, now?: string): RouteResult {
  const hops: HopResult[] = [];
  const notes: string[] = [];
  const resulting: RouteResult['resulting'] = { heldItemRemoved: false };
  let verdict: Verdict = rules.length === 0 ? 'unverified' : 'allowed';

  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i]!;
    const prev = rules[i - 1];
    if (prev && prev.to !== rule.from) {
      hops.push({ ruleId: rule.id, verdict: 'denied', reasons: [{ code: 'discontinuous-route', message: `${prev.to} ≠ ${rule.from}` }] });
      verdict = 'denied';
      break;
    }
    const hop = evaluateHop(rule, s, now);
    hops.push(hop);
    if (hop.verdict === 'denied') { verdict = 'denied'; break; }
    if (hop.verdict === 'unverified') verdict = 'unverified';
    // Efeitos valem se o salto for permitido ou se só faltarem fatos do exemplar (resultado "se elegível"); nunca para regra não verificada.
    if (hop.verdict === 'allowed' || (hop.verdict === 'unverified' && hop.reasons.every((r) => r.code.startsWith('missing-')))) {
      for (const m of rule.metadataChanges) {
        if (m.kind === 'recorded-origin') {
          resulting.recordedOriginGameId = m.gameId === 'from' ? rule.from : m.gameId === 'to' ? rule.to : m.gameId;
        } else if (m.kind === 'origin-mark') resulting.originMarkId = m.markId;
        else if (m.kind === 'held-item-removed') resulting.heldItemRemoved = true;
        else notes.push(m.text);
      }
    }
  }
  // Metadados de rota não permitida/nao-verificada não são conclusivos.
  if (verdict === 'denied') {
    delete resulting.recordedOriginGameId;
    delete resulting.originMarkId;
  }
  return {
    verdict,
    hops,
    resulting,
    chainGrade: weakestGrade(rules.map((r) => r.evidence.grade)),
    bankDependency: combineBankDependency(rules.map((r) => r.bankDependency)),
    notes,
  };
}
