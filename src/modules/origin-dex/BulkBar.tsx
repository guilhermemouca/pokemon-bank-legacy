import { editionItem } from '../../ui/Edition';
import { ProgressIcon } from './ProgressIcon';
import { dexTarget } from '../../domain/dex-target';
import { useEffect, useMemo, useState } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button, ButtonGroup, Dialog, DialogContainer, Heading, Content } from '@react-spectrum/s2/Dialog';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { Switch } from '@react-spectrum/s2/Switch';
import { TextField } from '@react-spectrum/s2/TextField';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { useMediaQuery } from '../../app/routes';
import { Menu, MenuItem, MenuTrigger } from '@react-spectrum/s2/Menu';
import { useProgressVersion } from '../../app/hooks';
import { loadCandidateOrigins } from '../../data/catalog';
import { keysToApply, planBulk, type BulkOp, type BulkTarget } from '../../domain/bulk';
import type { BoxLayout } from '../../domain/boxes';
import { ORIGIN_GROUPS, groupOf } from '../../domain/origin-equivalence';
import { OT_KIND_LABEL, type OtKind } from '../../domain/ot';
import { gameOptions } from '../../progress/trainer-profiles';
import { ALL_ORIGIN_ITEMS } from './SpecimenForm';

type Kind = 'home' | 'obtained' | 'transfer' | 'pending' | 'desired' | 'obtained-origin' | 'ot';
const TITLE: Record<Kind, string> = { home: 'Registrar no HOME', obtained: 'Registrar obtenção', transfer: 'Detalhar transferência', pending: 'Definir como pendente', desired: 'Alterar origem desejada', 'obtained-origin': 'Registrar origem obtida', ot: 'Registrar OT' };
const row = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingX: 8, paddingY: 4, borderRadius: 'default', backgroundColor: 'informative-subtle' });
const col = style({ display: 'flex', flexDirection: 'column', gap: 12 });
const GAME_ITEMS = gameOptions;

/** Barra contextual da edição em massa. Cada aplicação é uma única ação reversível (Ctrl/Cmd+Z). */
export default function BulkBar({ keys, layout, onClear }: { keys: ReadonlySet<string>; layout: BoxLayout; onClear: () => void }) {
  const { store } = useApp();
  useProgressVersion();
  const [kind, setKind] = useState<Kind | null>(null);
  const narrow = useMediaQuery('(max-width: 599px)');
  return (
    <div role="toolbar" aria-label="Edição em massa" className={row}>
      <strong role="status" aria-live="polite">{keys.size} selecionado(s)</strong>
      {(narrow ? ['obtained', 'home'] as Kind[] : ['home', 'obtained', 'obtained-origin', 'ot', 'desired', 'transfer', 'pending'] as Kind[]).map((k) => <ActionButton key={k} size="S" onPress={() => setKind(k)}>{(k === 'home' || k === 'obtained') && <ProgressIcon state={k === 'home' ? 'registration_confirmed' : 'obtained'} />}<span>{TITLE[k]}{k === 'transfer' || k === 'desired' || k === 'obtained-origin' || k === 'ot' ? '…' : ''}</span></ActionButton>)}
      {narrow && <MenuTrigger>
        <ActionButton size="S">Mais ações</ActionButton>
        <Menu aria-label="Outras ações em massa" onAction={(id) => setKind(id as Kind)}>
          {(['obtained-origin', 'ot', 'desired', 'transfer', 'pending'] as Kind[]).map((k) => <MenuItem key={k} id={k}>{TITLE[k]}</MenuItem>)}
        </Menu>
      </MenuTrigger>}
      {!narrow && <><ActionButton size="S" isDisabled={!store.canUndo()} onPress={() => { const l = store.undo(); if (l) ToastQueue.info(`Desfeito: ${l}`); }}>Desfazer</ActionButton>
      <ActionButton size="S" isDisabled={!store.canRedo()} onPress={() => { const l = store.redo(); if (l) ToastQueue.info(`Refeito: ${l}`); }}>Refazer</ActionButton></>}
      <ActionButton size="S" onPress={onClear}>Limpar seleção</ActionButton>
      <DialogContainer onDismiss={() => setKind(null)}>
        {kind && <BulkDialog kind={kind} keys={keys} layout={layout} onDone={() => setKind(null)} />}
      </DialogContainer>
    </div>
  );
}

function BulkDialog({ kind, keys, layout, onDone }: { kind: Kind; keys: ReadonlySet<string>; layout: BoxLayout; onDone: () => void }) {
  const { store } = useApp();
  const [group, setGroup] = useState<string>(ORIGIN_GROUPS[0]!.id);
  const [game, setGame] = useState<string>('');
  const [origin, setOrigin] = useState<string>(ORIGIN_GROUPS[0]!.id);
  const [ot, setOt] = useState<OtKind>('own');
  const [otName, setOtName] = useState('');
  const [overwrite, setOverwrite] = useState(false);
  const [includeIncompatible, setInclude] = useState(false);
  const [cands, setCands] = useState<Map<string, Set<string>> | null | 'loading'>(kind === 'desired' ? 'loading' : null);
  const list = useMemo(() => [...keys], [keys]);

  useEffect(() => {
    if (kind !== 'desired') return;
    let alive = true;
    const items = list.flatMap((k) => { const e = layout.entries.get(k); return e && e.kind === 'species' ? [{ identifier: e.speciesIdentifier, id: e.speciesId, key: k }] : []; });
    loadCandidateOrigins(items).then((m) => {
      if (!alive) return;
      setCands(new Map(items.map((i) => [i.key, new Set((m.get(i.identifier) ?? []).map((o) => groupOf(o).id))])));
    }, () => alive && setCands(new Map()));
    return () => { alive = false; };
  }, [kind, list, layout]);

  const op: BulkOp = kind === 'home' ? {kind: 'state', state: 'registration_confirmed'} : kind === 'obtained' ? { kind: 'state', state: 'obtained' } : kind === 'pending' ? { kind: 'state', state: 'pending' }
    : kind === 'transfer' ? { kind: 'transfer', gameId: game } : kind === 'desired' ? { kind: 'desired', group }
    : kind === 'obtained-origin' ? { kind: 'obtained-origin', origin } : { kind: 'ot', otKind: ot, ...(otName.trim() ? { otName: otName.trim() } : {}) };
  const targets: BulkTarget[] = list.map((k) => ({ key: k, goal: store.get(k), ...(kind === 'desired' ? { candidateGroups: cands === 'loading' || cands === null ? undefined : new Set([...(cands.get(k) ?? []), dexTarget(layout.entries.get(k)!)]) } : {}) }));
  const opts = { overwrite, includeIncompatible };
  const plan = useMemo(() => planBulk(op, targets, opts), [op.kind, JSON.stringify(op), list, cands, overwrite, store.getVersion()]); // eslint-disable-line react-hooks/exhaustive-deps
  const bad = plan.items.filter((i) => i.status === 'incompatible');
  const reasons = [...new Set(bad.map((i) => i.reason))].slice(0, 4);
  const toApply = keysToApply(plan, opts);
  const loading = cands === 'loading';

  const apply = () => {
    const failed = store.applyBulk(op, toApply, `${TITLE[kind]} (${toApply.length})`);
    ToastQueue.positive(`${toApply.length - failed.length} objetivo(s) alterado(s)${failed.length ? `; ${failed.length} recusado(s) pela validação` : ''}. Desfazer: Ctrl/Cmd+Z.`);
    onDone();
  };
  return (
    <Dialog>
      <Heading>{TITLE[kind]}</Heading>
      <Content>
        <div className={col}>
          {(kind === 'home' || kind === 'obtained') && <div className={row}>
            <ProgressIcon state="obtained" size={24} /> Obtido
            {kind === 'home' && <><span>→</span><ProgressIcon state="registration_confirmed" size={24} /> No HOME</>}
          </div>}
          {kind === 'home' && <p>Inclui a obtenção automaticamente. Jogo, OT e rota permanecem como você informou.</p>}
          {kind === 'transfer' && <Picker label="Jogo de origem da transferência" selectedKey={game || null} onSelectionChange={(k) => setGame(String(k))} items={GAME_ITEMS}>{editionItem}</Picker>}
          {kind === 'desired' && <Picker label="Origem desejada (grupo)" selectedKey={group} onSelectionChange={(k) => setGroup(String(k))} items={ORIGIN_GROUPS.map((g) => ({ id: g.id, name: g.label }))}>{editionItem}</Picker>}
          {kind === 'obtained-origin' && <Picker label="Origem efetivamente obtida" selectedKey={origin} onSelectionChange={(k) => { const id = String(k); setOrigin(id); }} items={ALL_ORIGIN_ITEMS}>{editionItem}</Picker>}
          {kind === 'ot' && (
            <>
              <Picker label="Original Trainer" selectedKey={ot} onSelectionChange={(k) => setOt(String(k) as OtKind)} items={(Object.keys(OT_KIND_LABEL) as OtKind[]).map((k) => ({ id: k, name: OT_KIND_LABEL[k] }))}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
              <TextField label="Nome do OT (opcional)" value={otName} onChange={setOtName} />
            </>
          )}
          <p className={style({ font: 'body-sm', margin: 0 })}>O valor é aplicado só quando você confirma, e cada objetivo é validado individualmente: não se presume que todos tenham a mesma origem ou OT.</p>
          {loading ? <ProgressCircle isIndeterminate aria-label="Validando candidatos" /> : (
            <ul aria-label="Resumo" className={style({ margin: 0, paddingStart: 20, font: 'body' })}>
              <li>Serão alterados: {plan.counts.change}</li>
              <li>Ignorados (já no valor): {plan.counts.skip}</li>
              <li>Incompatíveis: {plan.counts.incompatible}{reasons.length ? ` — ${reasons.join('; ')}` : ''}</li>
            </ul>
          )}
          {(kind === 'obtained-origin' || kind === 'ot') && <Switch isSelected={overwrite} onChange={setOverwrite}>Sobrescrever valores já registrados</Switch>}
          {kind === 'desired' && <Switch isSelected={includeIncompatible} onChange={setInclude}>Incluir incompatíveis (escolha manual)</Switch>}
        </div>
      </Content>
      <ButtonGroup>
        <Button variant="secondary" onPress={onDone}>Cancelar</Button>
        <Button variant="accent" isDisabled={loading || toApply.length === 0 || (kind === 'transfer' && !game)} onPress={apply}>{`Aplicar a ${toApply.length}`}</Button>
      </ButtonGroup>
    </Dialog>
  );
}
