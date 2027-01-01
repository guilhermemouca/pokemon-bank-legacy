import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { ToastQueue } from '../app/toasts';
import { undoable } from './undoable';
import { planFill, type FillItem, type FillOp } from '../domain/fill';
import { plural } from '../domain/text';
import type { RegistryStore } from '../progress/registry-store';

interface Props {
  store: RegistryStore; items: readonly FillItem[]; keys: ReadonlySet<string>;
  /** Quantos itens a pessoa escolheu (um desafio pode ter vários níveis). */
  count: number;
  /** Palavra do registro no plural, ex.: "registrados". */
  done: string; onClear: () => void;
  /** Nomes do que foi selecionado, para copiar. */
  names: () => string[];
}
/** Ações sobre os itens selecionados. Cada uma é uma única edição reversível. */
export function SelectionBar({ store, items, keys, count, done, onClear, names }: Props) {
  if (!count) return null;
  const apply = (op: FillOp, word: string) => {
    const { changes, counts } = planFill(op, items, keys);
    const outside = counts.ineligible ? ` ${plural(counts.ineligible, 'item fora', 'itens fora')} da contagem não ${counts.ineligible === 1 ? 'mudou' : 'mudaram'}.` : '';
    if (!changes.length) { ToastQueue.info(`Nada a alterar.${outside}`); return; }
    const failed = store.applyChanges(`Marcar como ${word} (${changes.length})`, changes);
    if (failed.length) ToastQueue.negative(`Não foi possível salvar ${failed.length} de ${changes.length}.`);
    else undoable(store, `${plural(changes.length, 'alteração salva', 'alterações salvas')}: ${word}.${outside}`);
  };
  const copy = () => {
    const list = names();
    navigator.clipboard.writeText(list.join('\n')).then(() => ToastQueue.positive(`${plural(list.length, 'nome copiado', 'nomes copiados')}.`), () => ToastQueue.info('Não foi possível copiar.'));
  };
  return <div className={style({ position: 'sticky', bottom: 0, zIndex: 2, paddingY: 4, backgroundColor: 'base' }) + ' page-sticky'}>
    <div role="toolbar" aria-label="Edição em massa" className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingX: 8, paddingY: 4, borderRadius: 'default', backgroundColor: 'informative-subtle' })}>
      <strong role="status" aria-live="polite">{plural(count, 'selecionado', 'selecionados')}</strong>
      <ActionButton size="S" onPress={() => apply('mark-registered', done)}>{`Marcar ${done}`}</ActionButton>
      <ActionButton size="S" onPress={() => apply('mark-pending', 'pendentes')}>Marcar pendentes</ActionButton>
      <ActionButton size="S" onPress={copy}>Copiar nomes</ActionButton>
      <ActionButton size="S" onPress={onClear}>Limpar seleção</ActionButton>
    </div>
  </div>;
}
