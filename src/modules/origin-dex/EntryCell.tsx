import { useFamily } from './family-context';
import { breakdown } from '../../domain/families';
import { groupOf } from '../../domain/origin-equivalence';
import { GigantamaxToggle } from './GigantamaxToggle';
import { memo } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import './entry.css';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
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
import { FALLBACK_TEXT, Sprite, spriteSource, type SpriteSize } from './Sprite';
import { useSelection } from './knowledge';

/** Texto curto do estado do objetivo (sempre texto, nunca só cor). */
export const SHORT: Record<GoalState, string> = { pending: 'Falta', planned: 'Planejado', obtained: 'Obtido', transferred: 'Transferido', registration_confirmed: 'No HOME' };

const name = style({ font: 'ui-sm', maxWidth: 'full', truncate: true });
const status = style({ font: 'detail-sm', color: { default: 'neutral-subdued', isWarn: 'orange-900' } });

export interface CellProps {
  entry: BoxEntry;
  sprites: Sprites;
  spriteIds: ReadonlySet<number>;
  selected: boolean;
  dim: boolean;
  compact: boolean;
  /** Tamanho do sprite (ajustado à altura disponível). */
  spriteSize?: SpriteSize;
  /** Posição de rolagem/foco (roving tabindex). */
  slot?: number;
  active: boolean;
  onSelect: (key: string) => void;
}

/** Um objetivo numa célula compacta. Só re-renderiza quando o objetivo DESTA célula (ou as props) muda. */
export const EntryCell = memo(function EntryCell({ entry, sprites, spriteIds, selected, dim, compact, spriteSize, slot, active, onSelect }: CellProps) {
  const { store, methodPrefs, prefs } = useApp();
  const plan=useFamily()?.counters.get(entry.key);
  const summary=plan && !entry.alias && prefs.view==='boxes' && prefs.familyCounters!==false ? plan.count+' destinos pendentes · '+breakdown(plan) : '';
  const preferred = usePreferred();
  const goal = useGoal(entry.key);
  const sel = useSelection();
  const multi = sel.keys.has(entry.key);
  const state: GoalState = goal?.state ?? 'pending';
  const done = isObtainedState(state);
  const missing = state === 'pending';
  const o = entryOrigin(goal, preferred?.[entry.key] ?? null, methodPrefs.equivalences);
  const differs = done && !!o.obtained && o.evaluation.verdict === 'different';
  const markDiverges = done && o.markStatus === 'divergent';
  const fallback = entry.kind !== 'species' && spriteSource(spriteIds, entry.pokemonId, entry.speciesId, true, entry.kind === 'female', entry.formKey) !== 'own';

  const toggle = (on: boolean) => {
    if (on) {
      const r = store.setState(entry.key, 'obtained');
      if (!r.ok) ToastQueue.negative(`Não foi possível salvar: ${r.errors.join('; ')}`);
    } else if (state === 'obtained' || state === 'planned') {
      store.setState(entry.key, 'pending');
    } else {
      ToastQueue.info(`Estado atual: ${SHORT[state]}. Para desmarcar, altere o estado no painel de detalhes.`);
    }
  };
  const label = `${entry.label}, número ${entry.speciesId}${entry.alias ? ', mesma entrada de outra caixa' : ''}. ${SHORT[state]}${differs ? ', origem obtida diferente da desejada' : ''}. ${`Origem desejada: ${o.desired ? groupOf(o.desired).label : MARKS[o.desiredMark].name}`}${fallback ? '. Sprite da espécie-base' : ''}`;
  const sz = spriteSize ?? (compact ? 40 : 72);
  const mark = <span className="entry-origin"><MarkChip origin={o.desired} mark={o.desiredMark} kind="desired" divergent={differs || markDiverges} /></span>;
  const extra = sel.quick || (state !== 'pending' && state !== 'obtained');
  return (
    <div role={slot == null ? 'group' : 'gridcell'} aria-selected={slot == null ? undefined : selected || multi}
      className="dex-entry" data-small={compact || undefined} data-dim={dim || undefined}
      data-active={selected || multi || undefined} data-missing={missing || undefined} data-done={done || undefined}
      onKeyDownCapture={ev => {
        if (ev.key === ' ' && sel.keys.size > 0 && (ev.target as HTMLElement).closest('[data-dex-card]')) {
          ev.preventDefault(); ev.stopPropagation(); sel.toggle(entry.key);
        }
      }} title={summary || `${entry.label} · ${SHORT[state]}`}>
      <AriaButton data-dex-card="" data-slot={slot} className="entry-open"
        aria-pressed={sel.quick ? multi : undefined}
        aria-label={summary ? label+'. '+summary : label}
        excludeFromTabOrder={!active}
        onPress={(e) => { if (sel.quick && !e.shiftKey) sel.toggle(entry.key); else if (e.ctrlKey || e.metaKey || e.shiftKey) sel.pick(entry.key, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey }); else onSelect(entry.key); }}
      >
        <Sprite sprites={sprites} ids={spriteIds} pokemonId={entry.pokemonId} fallbackId={entry.speciesId} size={sz} female={entry.kind === 'female'} formKey={entry.formKey} />
        <span className={name} title={fallback ? FALLBACK_TEXT : undefined}>{compact ? `#${entry.speciesId}` : entry.label}{fallback ? ' ≈' : ''}</span>
        {compact && mark}
        {(extra || differs || summary || (multi && !sel.quick)) &&
          <span className={'entry-detail ' + status({ isWarn: differs })} aria-hidden="true">
            {differs && <AlertTriangle />}
            {multi && !sel.quick && <span>Selecionado</span>}
            {extra && <span>{SHORT[state]}</span>}
            {summary && plan && <span title={summary}>×{plan.count}</span>}
          </span>}
      </AriaButton>
      <div className="entry-tools">
        {!compact && mark}
        {sel.quick ? <span className="entry-selection" aria-hidden="true">{multi && <CheckmarkCircle />}</span> :
          <div className="entry-actions">
            {entry.gigantamaxEligible && !entry.alias && <GigantamaxToggle inCard entry={entry} active={active}/>}
            <label className="entry-check" title={SHORT[state]}>
              <input type="checkbox" aria-label={`Marcar ${entry.label} como obtido`}
                checked={done} onChange={event => toggle(event.currentTarget.checked)} tabIndex={active ? 0 : -1} />
              <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none">
                <path d="M4 10l4 4 8-9" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </label>
          </div>}
      </div>
    </div>
  );
});
