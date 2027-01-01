import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { FOCUS, type FocusId } from '../../domain/dex-focus';
import { num } from '../../domain/text';

/** Recortes prontos, cada um com a contagem. Um por vez; tocar de novo desliga. */
export default function FocusBar({ value, counts, onChange }: { value: FocusId | null; counts: Record<FocusId, number>; onChange: (next: FocusId | null) => void }) {
  return <div role="group" aria-label="O que fazer agora" className="focus-bar">
    {FOCUS.filter((f) => counts[f.id] > 0 || value === f.id).map((f) =>
      <span key={f.id} title={f.hint}><ToggleButton size="S" isSelected={value === f.id} onChange={(on) => onChange(on ? f.id : null)}>{`${f.label} (${num(counts[f.id])})`}</ToggleButton></span>)}
  </div>;
}
