import { Badge } from '@react-spectrum/s2/Badge';
import { evidenceLabel } from '../domain/evidence';
import type { EvidenceGrade } from '../catalog/schema';

const VARIANT: Record<string, 'positive' | 'informative' | 'notice' | 'neutral' | 'negative'> = {
  Confirmado: 'positive', Documentado: 'informative', Hipótese: 'notice', 'Não verificado': 'neutral', Conflitante: 'negative', Ausente: 'neutral',
};

/** Estado de evidência: sempre rótulo textual (D-02, DESIGN §5), nunca só cor. */
export function EvidenceBadge({ grade }: { grade: string | 'missing' }) {
  const label = evidenceLabel(grade as EvidenceGrade | 'missing');
  return <Badge variant={VARIANT[label] ?? 'neutral'} fillStyle="subtle">{label}</Badge>;
}
