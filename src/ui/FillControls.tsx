import { useEffect, useState, useSyncExternalStore } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button, ButtonGroup, Dialog, DialogContainer, Heading, Content } from '@react-spectrum/s2/Dialog';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import { ToastQueue } from '../app/toasts';
import { undoable } from './undoable';
import { num, plural } from '../domain/text';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { fillProgress, invertSelection, planFill, planInitializeRegistered, type FillItem, type FillMode, type FillModuleId, type FillOp, type FillPlan } from '../domain/fill';
import type { RegistryStore } from '../progress/registry-store';
import { useApp } from '../app/context';
import { setModuleFill } from '../progress/fill-prefs';

type Scope = 'selected' | 'filtered';
type Pending = { title: string; plan: FillPlan; label: string };
const bar = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingX: 8, paddingY: 4, borderRadius: 'default', backgroundColor: 'layer-1' });

export interface FillControlsProps {
  moduleId: FillModuleId;
  store: RegistryStore;
  /** Todos os itens do módulo (com elegibilidade); define os totais e a inicialização. */
  items: readonly FillItem[];
  /** Chaves dos resultados filtrados, na ordem exibida. */
  filteredKeys: readonly string[];
  selected: ReadonlySet<string>;
  onSelect: (keys: Set<string>) => void;
  /** Substantivo plural da unidade (ex.: "movimentos", "níveis"). */
  noun: string;
  /** Palavra do registro no plural; muda só o texto. */
  done?: string;
  /** Falso quando o módulo não tem seleção múltipla (escopo só "resultados filtrados"). */
  selectable?: boolean;
}

/**
 * Preenchimento reutilizável (Move Dex, HOME Challenges, Ability Dex): modo registrados/faltantes (só apresentação),
 * operações em massa sobre selecionados ou resultados filtrados com contagem prévia, inicialização e desfazer/refazer.
 * A lógica é do domínio (`domain/fill.ts`); este componente só orquestra e confirma.
 */
export function FillControls({ moduleId, store, items, filteredKeys, selected, onSelect, noun, done = 'registrados', selectable = true }: FillControlsProps) {
  const { fillPrefs, setFillPrefs } = useApp();
  useSyncExternalStore(store.subscribe, store.getVersion);
  const prefs = fillPrefs.modules[moduleId];
  const [scope, setScope] = useState<Scope>('filtered');
  const [pending, setPending] = useState<Pending | null>(null);
  const hasSelection = selected.size > 0;
  useEffect(() => { if (selectable && hasSelection) setScope('selected'); }, [selectable, hasSelection]); // seleção feita ⇒ escopo "Selecionados" (a contagem é confirmada antes de aplicar)
  const progress = fillProgress(items);
  const Done = done[0]!.toUpperCase() + done.slice(1);

  const scopeKeys = selectable && scope === 'selected' ? new Set(selected) : new Set(filteredKeys);
  const ask = (op: FillOp, title: string, label: string) => setPending({ title, label, plan: planFill(op, items, scopeKeys) });
  const scopeLabel = selectable && scope === 'selected' ? plural(selected.size, 'selecionado', 'selecionados') : plural(filteredKeys.length, 'resultado filtrado', 'resultados filtrados');

  const confirm = () => {
    if (!pending) return;
    const failed = store.applyChanges(`${pending.label} (${pending.plan.counts.change})`, pending.plan.changes);
    if (failed.length) ToastQueue.negative(`Não foi possível salvar ${failed.length} de ${pending.plan.counts.change}.`);
    else undoable(store, `Alteração salva em ${num(pending.plan.counts.change)} ${noun}.`);
    setPending(null);
  };

  return (
    <div role="toolbar" aria-label="Preenchimento e marcação em massa" className={bar}>
      <span aria-hidden="true" className={style({ font: 'ui' })}>Modo</span>
      <SegmentedControl aria-label="Modo de marcação" selectedKey={prefs.mode} onSelectionChange={(k) => setFillPrefs((p) => setModuleFill(p, moduleId, { mode: String(k) as FillMode }))}>
        <SegmentedControlItem id="registered">{Done}</SegmentedControlItem>
        <SegmentedControlItem id="missing">Pendentes</SegmentedControlItem>
      </SegmentedControl>
      {selectable && <Picker aria-label="Aplicar a" selectedKey={scope} onSelectionChange={(k) => setScope(String(k) as Scope)} styles={style({ width: 200 })}
        items={[{ id: 'filtered', name: 'Resultados filtrados' }, { id: 'selected', name: 'Selecionados' }]}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>}
      <ActionButton size="S" onPress={() => ask('mark-registered', `Marcar como ${done}`, `Marcar como ${done}`)}>{`Marcar ${done}`}</ActionButton>
      <ActionButton size="S" onPress={() => ask('mark-pending', 'Marcar como pendentes', 'Marcar como pendentes')}>Marcar pendentes</ActionButton>
      <ActionButton size="S" onPress={() => ask('toggle', 'Inverter marcação', 'Inverter marcação')}>Inverter marcação</ActionButton>
      {selectable && <ActionButton size="S" onPress={() => onSelect(invertSelection(filteredKeys, selected))}>Inverter seleção</ActionButton>}
      <ActionButton size="S" onPress={() => setPending({ title: 'Inicializar a coleção', label: `Inicializar como ${done}`, plan: planInitializeRegistered(items) })}>{`Inicializar tudo como ${done}…`}</ActionButton>
      <span role="status" aria-live="polite" className={style({ font: 'body-sm', color: 'neutral-subdued' })}>
        {`${num(progress.registered)} ${done} · ${num(progress.pending)} pendentes · ${num(progress.unassessed)} não avaliados, de ${num(progress.eligible)}`}
      </span>
      <DialogContainer onDismiss={() => setPending(null)}>
        {pending && (
          <Dialog>
            <Heading>{pending.title}</Heading>
            <Content>
              <div className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
                <p className={style({ margin: 0 })}>Escopo: {pending.title.startsWith('Inicializar') ? 'todos os elegíveis ainda não avaliados' : scopeLabel}.</p>
                <ul aria-label="Resumo da operação" className={style({ margin: 0, paddingStart: 20 })}>
                  <li>Serão alterados: <strong>{pending.plan.counts.change}</strong></li>
                  <li>Sem alteração (já no estado ou não avaliados na inversão): {pending.plan.counts.skip}</li>
                  <li>Não elegíveis (nunca alterados em massa): {pending.plan.counts.ineligible}</li>
                </ul>
                {pending.title.startsWith('Inicializar') && <p className={style({ font: 'body-sm', margin: 0 })}>Pendências confirmadas e registros existentes são preservados. Itens adicionados ao catálogo no futuro chegam como “não avaliados”, nunca como {done}. Depois, marque somente os que faltam.</p>}
                <p className={style({ font: 'body-sm', margin: 0 })}>Isto é uma declaração sua sobre o HOME; o aplicativo não consulta sua conta. A ação é reversível.</p>
              </div>
            </Content>
            <ButtonGroup>
              <Button variant="secondary" onPress={() => setPending(null)}>Cancelar</Button>
              <Button variant="accent" isDisabled={pending.plan.counts.change === 0} onPress={confirm}>{`Aplicar a ${pending.plan.counts.change}`}</Button>
            </ButtonGroup>
          </Dialog>
        )}
      </DialogContainer>
    </div>
  );
}
