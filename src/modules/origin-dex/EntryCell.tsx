import { useFamily } from './family-context';
import { breakdown } from '../../domain/families';
import { groupOf } from '../../domain/origin-equivalence';
import { GigantamaxToggle } from './GigantamaxToggle';
import { memo, type ReactNode } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import './entry.css';
import { undoable } from './mobile';
import { contextActions } from '../../ui/context-menu';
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
import { useAfterMark, useSelection } from './knowledge';
import { useSuggested } from '../../ui/CrossLink';

/** Texto curto do estado do objetivo (sempre texto, nunca só cor). */
export const SHORT: Record<GoalState, string> = { pending: 'Falta', planned: 'Caça', obtained: 'Obtido', transferred: 'Transferido', registration_confirmed: 'No HOME' };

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
  /** Celular: o toque na célula marca e desmarca, sem abrir a ficha. */
  tapMarks?: boolean;
  /** Conteúdo da linha (visão por área); `text` entra no nome acessível. */
  detail?: { node: ReactNode; text: string; /** ♂ ou ♀, quando o sexo importa. */ sex?: ReactNode };
}

/** Um objetivo numa célula compacta. Só re-renderiza quando o objetivo DESTA célula (ou as props) muda. */
export const EntryCell = memo(function EntryCell({ entry, sprites, spriteIds, selected, dim, compact, spriteSize, slot, active, onSelect, detail, tapMarks }: CellProps) {
  const { store, methodPrefs, prefs } = useApp();
  const plan=useFamily()?.counters.get(entry.key);
  const summary=plan && !entry.alias && prefs.view==='boxes' && prefs.familyCounters!==false ? plan.count+' destinos pendentes · '+breakdown(plan) : '';
  const preferred = usePreferred();
  const goal = useGoal(entry.key);
  const suggested = useSuggested(`old:${entry.key}`);
  const sel = useSelection();
  const multi = sel.keys.has(entry.key);
  const state: GoalState = goal?.state ?? 'pending';
  const done = isObtainedState(state);
  const missing = state === 'pending';
  const o = entryOrigin(goal, preferred?.[entry.key] ?? null, methodPrefs.equivalences);
  const differs = done && !!o.obtained && o.evaluation.verdict === 'different';
  const markDiverges = done && o.markStatus === 'divergent';
  const fallback = entry.kind !== 'species' && spriteSource(spriteIds, entry.pokemonId, entry.speciesId, true, entry.kind === 'female', entry.formKey) !== 'own';

  /** Toque errado é comum no celular: toda marcação rápida oferece desfazer. */
  const after = useAfterMark();
  const quickSet = (next: GoalState, message: string) => {
    const r = store.setState(entry.key, next);
    if (!r.ok) ToastQueue.negative(`Não foi possível salvar: ${r.errors.join('; ')}`);
    else undoable(store, message + (isObtainedState(next) ? after(entry.key) : ''));
  };
  const toggle = (on: boolean) => {
    if (on) {
      quickSet('obtained', `${entry.label} obtido.`);
    } else if (state === 'obtained' || state === 'planned') {
      quickSet('pending', `${entry.label} voltou a faltar.`);
    } else {
      ToastQueue.info(`Estado atual: ${SHORT[state]}. Para desmarcar, altere o estado no painel de detalhes.`);
    }
  };
  const menu = contextActions(entry.label, () => [
    { id: 'open', label: 'Abrir ficha', run: () => onSelect(entry.key) },
    ...(state === 'pending' ? [{ id: 'plan', label: 'Adicionar à caça', run: () => quickSet('planned', `${entry.label} na sua caça.`) }] : []),
    ...(!done ? [{ id: 'got', label: 'Marcar como obtido', run: () => quickSet('obtained', `${entry.label} obtido.`) }] : []),
    ...(state !== 'registration_confirmed' ? [{ id: 'home', label: 'Registrar no HOME', run: () => quickSet('registration_confirmed', `${entry.label} no HOME.`) }] : []),
    ...(state !== 'pending' ? [{ id: 'reset', label: 'Voltar para faltante', run: () => quickSet('pending', `${entry.label} voltou a faltar.`) }] : []),
    { id: 'copy', label: 'Copiar nome e número', run: () => void navigator.clipboard.writeText(`#${String(entry.speciesId).padStart(4, '0')} ${entry.label}`).then(() => ToastQueue.info('Copiado.'), () => ToastQueue.info('Não foi possível copiar.')) },
  ]);
  const label = `${entry.label}, número ${entry.speciesId}${entry.alias ? ', mesma entrada de outra caixa' : ''}. ${SHORT[state]}${differs ? ', origem obtida diferente da desejada' : ''}. ${`${suggested ? 'A confirmar. ' : ''}Origem desejada: ${o.desired ? groupOf(o.desired).label : MARKS[o.desiredMark].name}`}${fallback ? '. Sprite da espécie-base' : ''}`;
  const sz = spriteSize ?? (compact ? 40 : 72);
  const mark = <span className="entry-origin"><MarkChip origin={o.desired} mark={o.desiredMark} kind="desired" divergent={differs || markDiverges} /></span>;
  const extra = sel.quick || (state !== 'pending' && state !== 'obtained');
  return (
    <div role={slot == null ? 'group' : 'gridcell'} aria-selected={slot == null ? undefined : selected || multi}
      className="dex-entry" data-key={entry.key} data-small={compact || undefined} data-dim={dim || undefined}
      data-active={selected || multi || undefined} data-missing={missing || undefined} data-done={done || undefined} data-planned={state === 'planned' || undefined} {...menu}
      onKeyDownCapture={ev => {
        if (ev.key === ' ' && sel.keys.size > 0 && (ev.target as HTMLElement).closest('[data-dex-card]')) {
          ev.preventDefault(); ev.stopPropagation(); sel.toggle(entry.key);
        }
      }} title={summary || `${entry.label} · ${SHORT[state]}`}>
      <AriaButton data-dex-card="" data-slot={slot} className="entry-open"
        aria-pressed={sel.quick ? multi : undefined}
        aria-label={(summary ? label+'. '+summary : label) + (detail ? '. ' + detail.text : '')}
        excludeFromTabOrder={!active}
        onPress={(e) => { if (tapMarks && !sel.quick) toggle(!done); else if (sel.quick && !e.shiftKey) sel.toggle(entry.key); else if (e.ctrlKey || e.metaKey || e.shiftKey) sel.pick(entry.key, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey }); else onSelect(entry.key); }}
      >
        <Sprite sprites={sprites} ids={spriteIds} pokemonId={entry.pokemonId} fallbackId={entry.speciesId} size={sz} female={entry.kind === 'female'} formKey={entry.formKey} />
        {detail ? <span className="row-text"><span className="row-name"><span className={name}>{entry.label}{fallback ? ' ≈' : ''}</span>{detail.sex}</span>{detail.node}</span>
          : <span className={name} title={fallback ? FALLBACK_TEXT : undefined}>{compact ? `#${entry.speciesId}` : entry.label}{fallback ? ' ≈' : ''}</span>}
        {compact && mark}
        {(suggested || extra || differs || summary || (multi && !sel.quick)) &&
          <span className={'entry-detail ' + status({ isWarn: differs })} aria-hidden="true">
            {differs && <AlertTriangle />}
            {multi && !sel.quick && <span className="picked-text">Selecionado</span>}
            {suggested ? <span>Confirmar?</span> : extra && <span>{SHORT[state]}</span>}
            {summary && plan && <span className="family-x" title={summary}>×{plan.count}</span>}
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
