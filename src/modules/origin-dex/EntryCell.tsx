import { memo } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { ToastQueue } from '@react-spectrum/s2/Toast';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import Checkmark from '@react-spectrum/s2/icons/Checkmark';
import CheckmarkCircle from '@react-spectrum/s2/icons/CheckmarkCircle';
import AlertTriangle from '@react-spectrum/s2/icons/AlertTriangle';
import { useApp } from '../../app/context';
import { useGoal } from '../../app/hooks';
import type { BoxEntry } from '../../domain/boxes';
import { originMatch } from '../../domain/origin-groups';
import { isObtainedState } from '../../data/origins-view';
import type { Sprites } from '../../data/catalog';
import type { GoalState } from '../../progress/schema';
import { Sprite } from './Sprite';

/** Texto curto do estado do objetivo (sempre texto, nunca só cor). */
export const SHORT: Record<GoalState, string> = { pending: 'Falta', planned: 'Planejado', obtained: 'Obtido', transferred: 'Transferido', registration_confirmed: 'Registrado' };

const cell = style({
  position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
  paddingTop: 4, paddingX: 2, paddingBottom: 4, minWidth: 0, width: 'full', boxSizing: 'border-box',
  borderRadius: 'default', borderWidth: 2, borderStyle: { default: 'solid', isMissing: 'dashed' },
  borderColor: {
    default: 'transparent',
    isMissing: 'gray-400',
    isHovered: 'gray-600',
    isSelected: 'accent-900',
  },
  backgroundColor: { default: 'transparent', isDone: 'positive-subtle', isSelected: 'accent-subtle' },
  opacity: { default: 1, isDim: 0.35 },
  cursor: 'pointer', font: 'ui-sm', color: 'neutral', textAlign: 'center',
  outlineStyle: { default: 'none', isFocusVisible: 'solid' }, outlineWidth: 2, outlineOffset: 2, outlineColor: 'focus-ring',
});
const sprite = style({ opacity: { default: 1, isMissing: 0.4 }, display: 'flex' });
const name = style({ font: 'ui-sm', maxWidth: 'full', truncate: true });
const status = style({ font: 'detail-sm', color: { default: 'neutral-subdued', isDone: 'green-900', isWarn: 'orange-900' }, display: 'flex', alignItems: 'center', gap: 2, maxWidth: 'full' });
const check = style({ position: 'absolute', insetEnd: 2, top: 2 });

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
  const { store } = useApp();
  const goal = useGoal(entry.key);
  const state: GoalState = goal?.state ?? 'pending';
  const done = isObtainedState(state);
  const missing = state === 'pending';
  const match = done ? originMatch(goal?.desiredOriginId, goal?.obtainedOriginId) : null;
  const differs = match === 'differs';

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
  const label = `${entry.label}, número ${entry.speciesId}${entry.alias ? ', mesma entrada de outra caixa' : ''}. ${SHORT[state]}${differs ? ', origem obtida diferente da desejada' : ''}`;
  const sz = compact ? 40 : 72;
  return (
    <div role="gridcell" aria-selected={selected} className={style({ position: 'relative', minWidth: 0 })}>
      <AriaButton
        data-slot={slot}
        aria-label={label}
        excludeFromTabOrder={!active}
        onPress={() => onSelect(entry.key)}
        className={(r) => cell({ isHovered: r.isHovered, isFocusVisible: r.isFocusVisible, isSelected: selected, isDone: done, isMissing: missing, isDim: dim })}
      >
        <span className={sprite({ isMissing: missing })}><Sprite sprites={sprites} ids={spriteIds} pokemonId={entry.pokemonId} fallbackId={entry.speciesId} size={sz} /></span>
        <span className={name}>{compact ? `#${entry.speciesId}` : entry.label}</span>
        <span className={status({ isDone: done && !differs, isWarn: differs })} aria-hidden="true">
          {state === 'registration_confirmed' ? <CheckmarkCircle /> : done && !differs ? <Checkmark /> : differs ? <AlertTriangle /> : null}
          {compact ? null : differs ? 'Origem difere' : SHORT[state]}
        </span>
      </AriaButton>
      <div className={check}>
        <Checkbox
          aria-label={`Marcar ${entry.label} como obtido`}
          isSelected={done}
          onChange={toggle}
          excludeFromTabOrder={!active}
          size="S"
        />
      </div>
    </div>
  );
});
