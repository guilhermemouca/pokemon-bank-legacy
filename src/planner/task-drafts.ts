import { levelText, prettify } from '../data/origins-view';
import { BANK_DEP_LABEL, type EncounterInfo, type RouteInfo } from '../domain/planner';
import type { Candidate } from '../domain/planner-candidates';
import { makeSteps, type PlannerTask } from '../progress/planner-store';

type TaskDraft = Pick<PlannerTask, 'title' | 'summary' | 'species' | 'objectiveIds' | 'steps'>;

export function originTaskKey(species: string | null, objectiveIds: readonly string[]): string | null {
  const dexKeys = new Set(objectiveIds.filter((id) => id.startsWith('dex:') && id.length > 4).map((id) => id.slice(4)));
  return dexKeys.size === 1 ? [...dexKeys][0]! : species;
}

export function taskSelectionKey(species: string | null, ids: readonly string[]): string {
  return JSON.stringify([species, [...new Set(ids)].sort()]);
}

export function candidateDraft(candidate: Candidate, titleOf: (id: string) => string): TaskDraft {
  const objectiveIds = [...new Set(candidate.objectiveIds)];
  const steps = [
    candidate.owned ? `Conferir se um ${candidate.name} da sua coleção atende aos requisitos` : `Conferir uma rota de obtenção para ${candidate.name}`,
    ...candidate.moveIds.map((move) => `Verificar como obter e preservar ${prettify(move)} até o HOME`),
    ...(candidate.ability ? [`Verificar como obter ${prettify(candidate.ability)}${candidate.hiddenAbility ? ' (habilidade oculta)' : ''}`] : []),
    ...(candidate.level ? [`Conferir o nível sugerido nos dados (${candidate.level})`] : []),
    ...(candidate.needsBreeding ? ['Conferir as condições de reprodução e herança'] : []),
    'Conferir compatibilidade e confirmar os objetivos nos respectivos módulos',
  ];
  return {
    title: `${candidate.name}: verificar ${objectiveIds.length === 1 ? 'objetivo' : `${objectiveIds.length} objetivos`}`,
    species: candidate.species,
    objectiveIds,
    summary: ['Candidato sugerido pelo Capture Planner.', ...objectiveIds.map(titleOf), `Bank: ${BANK_DEP_LABEL[candidate.bank]}`, ...candidate.caveats],
    steps: makeSteps(steps),
  };
}

export function taskEncounterSummary(route: RouteInfo | undefined, encounter: EncounterInfo | undefined): string[] {
  if (route?.status !== 'resolved' || encounter?.status !== 'ready' || !route.startLabel) return [];
  const lines = new Set(encounter.lines.map((line) => [
    `Local consultado em ${route.startLabel}: ${line.location}`,
    line.area, line.method, `nível ${levelText(line)}`, ...line.conditions,
  ].filter(Boolean).join(' · ')));
  const examples = [...lines].slice(0, 3);
  if (lines.size > examples.length) examples.push('Consulte a oportunidade para ver os demais encontros.');
  return examples;
}
