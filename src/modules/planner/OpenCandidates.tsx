import { Badge } from '@react-spectrum/s2/Badge';
import { Button } from '@react-spectrum/s2/Button';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { BANK_DEP_LABEL, type Objective } from '../../domain/planner';
import type { FaceOf } from '../../ui/useFace';
import type { Candidate } from '../../domain/planner-candidates';

const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const list = style({ margin: 0, padding: 0, listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: 12 });
const SIM_LABEL = { preliminary: 'Compatibilidade preliminar (grupo de versões comum; não confirma moveset legal)', single: 'Um objetivo', unverified: 'Simultaneidade não verificada' } as const;

/** Candidatos compatíveis para um objetivo aberto; sempre com as ressalvas dos dados (nunca como garantia). */
export function CandidateList({ candidates, titleOf, face, isSaved, onSave }: {
  candidates: readonly Candidate[]; titleOf: (id: string) => string; face: FaceOf; isSaved: (candidate: Candidate) => boolean; onSave: (candidate: Candidate) => void;
}) {
  if (!candidates.length) return <p className={muted}>Nenhum Pokémon obtenível com dados suficientes foi encontrado para este objetivo.</p>;
  return (
    <ul className={list}>
      {candidates.map((c) => (
        <li key={`${c.species}|${c.ability ?? ''}`} className="planner-art">
          {face(c.species, null, 56)}
          <div>
          <span className={style({ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' })}>
            <strong>{c.name}</strong>
            {c.owned && <Badge variant="positive" fillStyle="subtle">Já possuído</Badge>}
            <Badge variant="neutral" fillStyle="subtle">{BANK_DEP_LABEL[c.bank]}</Badge>
            <Badge variant="neutral" fillStyle="subtle">{SIM_LABEL[c.simultaneity]}</Badge>
            {c.needsBreeding && <Badge variant="notice" fillStyle="subtle">Exige reprodução</Badge>}
            {c.hiddenAbility && <Badge variant="notice" fillStyle="subtle">Habilidade oculta</Badge>}
          </span>
          <span className={muted}>
            {' '}Objetivos a verificar: {c.objectiveIds.map(titleOf).join(' · ')}{c.level ? ` · nível mínimo ${c.level}` : ''}. {c.caveats.join(' ')}
          </span>
          <div><Button variant="secondary" size="S" aria-label={isSaved(c) ? `${c.name} na lista` : `Planejar com ${c.name}`} isDisabled={isSaved(c)} onPress={() => onSave(c)}>{isSaved(c) ? 'Na lista' : 'Planejar com este Pokémon'}</Button></div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export const titleMap = (open: readonly Objective[]) => new Map(open.map((o) => [o.id, o.title.replace(/ — (Move|Ability) Dex$/, '')]));
