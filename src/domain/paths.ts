import type { Availability, BankDependency, ObtainPath, TransferRule } from '../catalog/schema';
import { combineBankDependency } from './transfer';

/** Impacto do encerramento do Bank sobre uma rota — eixo separado de evidência e disponibilidade. */
export type BankEndStatus = 'unaffected' | 'open-until-deadline' | 'closed' | 'unknown';

export interface PathAvailability {
  availability: Availability;
  reasons: string[];
  closedByRuleId?: string;
  bank: { dependency: BankDependency; status: BankEndStatus; deadline?: string };
}

export function pathRules(path: ObtainPath, rulesById: ReadonlyMap<string, TransferRule>): TransferRule[] {
  return path.hopRuleIds.map((id) => {
    const r = rulesById.get(id);
    if (!r) throw new Error(`regra inexistente: ${id}`);
    return r;
  });
}

/** Disponibilidade da rota em `instant` (ISO UTC): combina o estado declarado, janelas e encerramentos de salto. */
export function pathAvailabilityAt(
  path: ObtainPath,
  rulesById: ReadonlyMap<string, TransferRule>,
  instant: string,
): PathAvailability {
  const rules = pathRules(path, rulesById);
  const dependency = combineBankDependency(rules.map((r) => r.bankDependency));
  const deadlines = rules.filter((r) => r.closesAt && r.bankDependency !== 'none').map((r) => r.closesAt!).sort();
  const deadline = deadlines[0];
  const closedRule = rules.find((r) => r.closesAt && instant >= r.closesAt);

  let status: BankEndStatus;
  if (dependency === 'none') status = 'unaffected';
  else if (closedRule && closedRule.bankDependency !== 'none') status = 'closed';
  else if (deadline) status = 'open-until-deadline';
  else status = 'unknown';

  const bank = { dependency, status, ...(deadline ? { deadline } : {}) };
  if (closedRule) {
    return { availability: 'impossible', reasons: [`salto ${closedRule.id} encerrado em ${closedRule.closesAt}`], closedByRuleId: closedRule.id, bank };
  }
  if (path.window?.closesAt && instant >= path.window.closesAt) {
    return { availability: 'event-ended', reasons: [`janela encerrada em ${path.window.closesAt}`], bank };
  }
  if (path.window?.opensAt && instant < path.window.opensAt) {
    return { availability: 'conditional', reasons: [`janela só abre em ${path.window.opensAt}`], bank };
  }
  return { availability: path.availability.status, reasons: [], bank };
}

/** Alternativas ordenadas por `rank` (RF-OLD-07: origem anterior / próxima). */
export function alternatives(paths: readonly ObtainPath[], subjectId: string): ObtainPath[] {
  return paths.filter((p) => p.subjectId === subjectId).sort((a, b) => a.rank - b.rank);
}

export function stepAlternative(
  paths: readonly ObtainPath[], subjectId: string, currentPathId: string, direction: 1 | -1,
): ObtainPath | null {
  const list = alternatives(paths, subjectId);
  const i = list.findIndex((p) => p.id === currentPathId);
  if (i < 0) return null;
  return list[i + direction] ?? null;
}
