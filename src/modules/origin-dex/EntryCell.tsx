import { memo } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import Checkmark from '@react-spectrum/s2/icons/Checkmark';
import CheckmarkCircle from '@react-spectrum/s2/icons/CheckmarkCircle';
import AlertTriangle from '@react-spectrum/s2/icons/AlertTriangle';
import { useApp } from '../../app/context';
import { useGoal } from '../../app/hooks';
import type { BoxEntry } from '../../domain/boxes';
import { entryOrigin } from '../../domain/entry-origin';
import { MARKS } from '../../domain/origin-marks';
import { MarkChip, usePreferred } from './knowledge';
import { isObtainedState } from '../../data/origins-view';
import type { Sprites } from '../../data/catalog';
import type { GoalState } from '../../progress/schema';
import { FALLBACK_TEXT, Sprite, spriteSource } from './Sprite';
import { useSelection } from './knowledge';

/** Texto curto do estado do objetivo (sempre texto, nunca só cor). */
export const SHORT: Record<GoalState, string> = { pending: 'Falta', planned: 'Planejado', obtained: 'Obtido', transferred: 'Transferido', registration_confirmed: 'Registrado' };

const cell = style({
  position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
  paddingTop: 4, paddingX: 2, paddingBottom: 4, minWidth: 0, width: 'full', boxSizing: 'border-box',
  borderRadius: 'default', borderWidth: 2, borderStyle: 'solid',
  borderColor: {
    default: 'transparent',
    isMissing: 'gray-300',
    isHovered: 'gray-600',
    isSelected: 'accent-900',
    isMulti: 'informative-900',
  },
  backgroundColor: { default: 'transparent', isDone: 'positive-subtle', isSelected: 'accent-subtle', isMulti: 'informative-subtle' },
  opacity: { default: 1, isDim: 0.5 },
  cursor: 'pointer', font: 'ui-sm', color: 'neutral', textAlign: 'center',
  outlineStyle: { default: 'none', isFocusVisible: 'solid' }, outlineWidth: 2, outlineOffset: 2, outlineColor: 'focus-ring',
});
const sprite = style({ opacity: { default: 1, isMissing: 0.7 }, display: 'flex' });
const name = style({ font: 'ui-sm', maxWidth: 'full', truncate: true });
const status = style({ font: 'detail-sm', color: { default: 'neutral-subdued', isDone: 'green-900', isWarn: 'orange-900' }, display: 'flex', alignItems: 'center', gap: 2, maxWidth: 'full' });
const check = style({ position: 'absolute', insetEnd: 2, top: 2 });
const markPos = style({ position: 'absolute', insetStart: 2, top: 2, pointerEvents: 'none' });

export interface CellProps {
  entry: BoxEntry;
  sprites: Sprites;
  spriteIds: ReadonlySet<number>;
  selected: boolean;
  dim: boolean;
  compact: boolean;
  /** Posição de rolagem/foco (roving tabindex). */
  slot?: number;
  active: boolean;
  onSelect: (key: string) => void;
}

/** Um objetivo numa célula compacta. Só re-renderiza quando o objetivo DESTA célula (ou as props) muda. */
export const EntryCell = memo(function EntryCell({ entry, sprites, spriteIds, selected, dim, compact, slot, active, onSelect }: CellProps) {
  const { store, methodPrefs } = useApp();
  const preferred = usePreferred();
  const goal = useGoal(entry.key);
  const sel = useSelection();
  const multi = sel.keys.has(entry.key);
  const state: GoalState = goal?.state ?? 'pending';
  const done = isObtainedState(state);
  const missing = state === 'pending';
  // Formas não herdam a origem preferencial da espécie (dado específico ausente ⇒ marca desconhecida).
  const o = entryOrigin(goal, entry.kind === 'species' ? preferred?.[entry.key] ?? null : null, methodPrefs.equivalences);
  const differs = done && !!o.obtained && o.evaluation.verdict === 'different';
  const markDiverges = done && o.markStatus === 'divergent';
  const fallback = entry.kind !== 'species' && spriteSource(spriteIds, entry.pokemonId, entry.speciesId, true, entry.kind === 'female', entry.formKey) !== 'own';

  const toggle = (on: boolean) => {
    if (on) {
      const r = store.setState(entry.key, 'obtained', { ...(goal?.desiredOriginId ? { defaultObtainedOrigin: goal.desiredOriginId } : {}) });
      if (!r.ok) ToastQueue.negative(`Não foi possível salvar: ${r.errors.join('; ')}`);
    } else if (state === 'obtained' || state === 'planned') {
      store.setState(entry.key, 'pending');
    } else {
      ToastQueue.info(`Estado atual: ${SHORT[state]}. Para desmarcar, altere o estado no painel de detalhes.`);
    }
  };
  const label = `${entry.label}, número ${entry.speciesId}${entry.alias ? ', mesma entrada de outra caixa' : ''}. ${SHORT[state]}${differs ? ', origem obtida diferente da desejada' : ''}. ${done && o.obtainedMark ? `Marca obtida: ${MARKS[o.obtainedMark].name}` : `Marca desejada: ${MARKS[o.desiredMark].name}`}${fallback ? '. Sprite da espécie-base' : ''}`;
  const sz = compact ? 40 : 72;
  return (
    <div role="gridcell" aria-selected={selected || multi} onKeyDownCapture={(ev) => { if (ev.key === ' ' && sel.keys.size > 0 && !(ev.target as HTMLElement).closest('input')) { ev.preventDefault(); ev.stopPropagation(); sel.toggle(entry.key); } }} className={style({ position: 'relative', minWidth: 0 })}>
      <AriaButton
        data-dex-card=""
        aria-pressed={sel.quick ? multi : undefined}
        data-slot={slot}
        aria-label={label}
        excludeFromTabOrder={!active}
        onPress={(e) => { if (sel.quick && !e.shiftKey) sel.toggle(entry.key); else if (e.ctrlKey || e.metaKey || e.shiftKey) sel.pick(entry.key, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey }); else onSelect(entry.key); }}
        className={(r) => cell({ isHovered: r.isHovered, isFocusVisible: r.isFocusVisible, isSelected: selected, isMulti: multi, isDone: done, isMissing: missing, isDim: dim })}
      >
        <span className={sprite({ isMissing: missing })}><Sprite sprites={sprites} ids={spriteIds} pokemonId={entry.pokemonId} fallbackId={entry.speciesId} size={sz} female={entry.kind === 'female'} formKey={entry.formKey} /></span>
        <span className={name} title={fallback ? FALLBACK_TEXT : undefined}>{compact ? `#${entry.speciesId}` : entry.label}{fallback ? ' ≈' : ''}</span>
        <span className={status({ isDone: done && !differs, isWarn: differs })} aria-hidden="true">
          {multi && !compact && !sel.quick ? <span>Selecionado</span> : null}{state === 'registration_confirmed' ? <CheckmarkCircle /> : done && !differs ? <Checkmark /> : differs ? <AlertTriangle /> : null}
          {compact ? null : differs ? 'Origem difere' : SHORT[state]}
        </span>
        {sel.quick && multi && <span aria-hidden="true" className={check}><CheckmarkCircle /></span>}
      </AriaButton>
      <div className={markPos}>{done && o.obtainedMark ? <MarkChip mark={o.obtainedMark} kind="obtained" divergent={differs || markDiverges} /> : <MarkChip mark={o.desiredMark} kind="desired" />}</div>
      {!sel.quick && <div className={check}>
        <Checkbox
          aria-label={`Marcar ${entry.label} como obtido`}
          isSelected={done}
          onChange={toggle}
          excludeFromTabOrder={!active}
          size="S"
        />
      </div>}
    </div>
  );
});
