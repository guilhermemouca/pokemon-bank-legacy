import { plural } from '../../domain/text';
import { localDay } from '../../domain/local-date';
import { useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { TextField } from '@react-spectrum/s2/TextField';
import { ToastQueue } from '../../app/toasts';
import { DialogContainer } from '@react-spectrum/s2/Dialog';
import { AlertDialog } from '@react-spectrum/s2/AlertDialog';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { BOX_COLUMNS, BOX_SIZE } from '../../catalog/boxspec';
import type { Sprites } from '../../data/catalog';
import { normalizeText } from '../../data/origins-view';
import { searchEntries, type BoxLayout } from '../../domain/boxes';
import {
  BOX_COLORS, PRESET_LABEL, addBox, deleteBox, exportLayout, materialize, moveBox, moveSlots, parseLayoutImport, placeKey, presetData, renameBox, sendToBox, setBoxColor,
  swapSlots, togglePin, unplace, type BoxColor, type LayoutData, type Pos,
} from '../../domain/box-layouts';
import { placeNear } from '../../domain/reorder';
import { fileDrop } from '../../ui/file-drop';
import { SortHandle, useSortable } from '../../ui/sortable';
import { Sprite } from './Sprite';

const COLOR_NAME: Record<BoxColor, string> = { none: 'Sem cor', red: 'Vermelho', orange: 'Laranja', yellow: 'Amarelo', green: 'Verde', teal: 'Turquesa', blue: 'Azul', purple: 'Roxo', pink: 'Rosa' };
export const COLOR_HEX: Record<BoxColor, string> = { none: 'transparent', red: '#d6455d', orange: '#e0802c', yellow: '#c9a227', green: '#3f9f5f', teal: '#2a9d9d', blue: '#4a7fd6', purple: '#8a5cc7', pink: '#cc5c9f' };
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const muted = style({ font: 'body-sm', color: 'neutral-subdued', margin: 0 });
const grid = style({ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 4, listStyleType: 'none', margin: 0, padding: 0, maxWidth: 560 });
const slotBtn = style({
  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minHeight: 84, paddingX: 2, paddingY: 4, boxSizing: 'border-box', width: 'full', font: 'ui-sm', cursor: 'pointer',
  borderRadius: 'default', borderWidth: 2, borderStyle: 'solid', backgroundColor: 'base',
  borderColor: { default: 'gray-300', isSelected: 'accent-900', isEmpty: 'gray-200' }, outlineStyle: { default: 'none', isFocusVisible: 'solid' }, outlineWidth: 2, outlineColor: 'focus-ring', outlineOffset: 2,
});

const listBtn = style({ display: 'flex', alignItems: 'center', gap: 4, width: 'full', textAlign: 'start', font: 'ui', paddingX: 8, paddingY: 4, borderRadius: 'default', borderWidth: 1, borderStyle: 'solid', borderColor: 'gray-300', backgroundColor: { default: 'base', isCurrent: 'gray-100' }, cursor: 'pointer' });

interface Props {
  base: BoxLayout; data: LayoutData; sprites: Sprites; spriteIds: ReadonlySet<number>;
  onChange: (d: LayoutData) => void; onClose: () => void;
}

/** Editor explícito das caixas: só reposiciona objetivos; nunca altera exemplares, origens, OT nem progresso. */
export default function BoxEditor({ base, data, sprites, spriteIds, onChange, onClose }: Props) {
  const [past, setPast] = useState<LayoutData[]>([]);
  const [future, setFuture] = useState<LayoutData[]>([]);
  const [boxId, setBoxId] = useState(data.boxes[0]?.id ?? '');
  const [sel, setSel] = useState<number[]>([]);
  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState(0);
  const [target, setTarget] = useState<{ box: string; slot: number }>({ box: data.boxes[0]?.id ?? '', slot: 0 });
  const [confirm, setConfirm] = useState<'delete' | 'restore' | null>(null);
  const [status, setStatus] = useState('');
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const box = data.boxes.find((b) => b.id === boxId) ?? data.boxes[0];
  const m = useMemo(() => materialize(data, base), [data, base]);
  const recoverable = useMemo(() => [...new Set([...data.displaced, ...m.recovered])].filter((k) => base.entries.has(k) && !data.boxes.some((b) => b.slots.includes(k))), [data, base, m.recovered]);
  const results = useMemo(() => (query.trim() ? searchEntries(base, query, normalizeText).slice(0, 8) : []), [base, query]);

  const apply = (next: LayoutData | null, message?: string) => {
    if (!next || next === data) { if (!next) ToastQueue.negative('Não há espaço suficiente para essa operação.'); return; }
    setPast((p) => [...p.slice(-99), data]); setFuture([]); onChange(next);
    if (message) setStatus(message);
  };
  const undo = () => { const p = past.at(-1); if (!p) return; setPast(past.slice(0, -1)); setFuture((f) => [data, ...f]); onChange(p); setStatus('Desfeito.'); };
  const redo = () => { const f = future[0]; if (!f) return; setFuture(future.slice(1)); setPast((p) => [...p, data]); onChange(f); setStatus('Refeito.'); };

  const boxSort = useSortable('box', (id, to) => {
    const moving = data.boxes.find((b) => b.id === id), near = data.boxes.find((b) => b.id === to.near);
    if (!moving || !near) return;
    if (moving.pinned !== near.pinned) { ToastQueue.info('As caixas favoritas ficam sempre no topo da lista.'); return; }
    apply({ ...data, boxes: placeNear(data.boxes, moving, to) }, 'Caixa movida.');
  });

  if (!box) return <p className={muted}>Este layout não tem caixas. <ActionButton onPress={() => apply(addBox(data))}>Criar caixa</ActionButton></p>;
  const label = (k: string | null) => { if (!k) return null; const e = base.entries.get(k.replace(/^=/, '')); return e ?? null; };
  const pos = (slot: number): Pos => ({ box: box.id, slot });
  const selPos = sel.map(pos);
  const boxIdx = data.boxes.findIndex((b) => b.id === box.id);

  const onKey = (e: KeyboardEvent, slot: number) => {
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: BOX_COLUMNS, ArrowUp: -BOX_COLUMNS }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    const to = slot + d;
    if (to < 0 || to >= BOX_SIZE) return;
    if (e.altKey) { apply(swapSlots(data, pos(slot), pos(to)), `Posição ${slot + 1} trocada com ${to + 1}.`); setSel([]); }
    setFocus(to); cells.current[to]?.focus();
  };
  const toggle = (slot: number, multi: boolean) => setSel((s) => (s.includes(slot) ? s.filter((x) => x !== slot) : multi ? [...s, slot].sort((a, b) => a - b) : [slot]));
  const onDragStart = (ev: DragEvent, slot: number) => {
    const from = sel.includes(slot) ? sel : [slot];
    ev.dataTransfer.setData('application/x-pbl-slots', JSON.stringify(from.map(pos)));
    ev.dataTransfer.effectAllowed = 'move';
  };
  const readDrag = (ev: DragEvent): Pos[] => { try { return JSON.parse(ev.dataTransfer.getData('application/x-pbl-slots')) as Pos[]; } catch { return []; } };
  const onDropCell = (ev: DragEvent, slot: number) => {
    ev.preventDefault();
    const src = readDrag(ev);
    if (!src.length) return;
    if (src.length === 1) apply(swapSlots(data, src[0]!, pos(slot)), 'Posições trocadas.');
    else apply(moveSlots(data, src, pos(slot)), `${src.length} objetivos movidos.`);
    setSel([]);
  };
  const onDropBox = (ev: DragEvent, id: string) => { ev.preventDefault(); const src = readDrag(ev); if (src.length) { apply(sendToBox(data, src, id), 'Objetivos enviados para a caixa.'); setSel([]); } };

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportLayout(data)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `pbl-layout-${localDay()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importFile = async (f: File | undefined) => {
    if (!f) return;
    const r = parseLayoutImport(await f.text());
    if (!r.ok) { ToastQueue.negative(r.error); return; }
    apply(r.data, 'Layout importado (pode ser desfeito).'); setBoxId(r.data.boxes[0]?.id ?? ''); setSel([]);
  };
  const placeRecoverable = (key: string) => {
    const free = sel.length === 1 && !box.slots[sel[0]!] ? sel[0]! : box.slots.findIndex((s) => s === null);
    if (free < 0) { ToastQueue.negative('A caixa selecionada não tem posição vazia.'); return; }
    apply(placeKey(data, key, pos(free)), 'Objetivo colocado.');
  };

  return (
    <div {...fileDrop((files) => { void importFile(files[0]); })} className={style({ display: 'flex', flexDirection: 'column', gap: 12, padding: 8, overflow: 'auto', flexGrow: 1, minHeight: 0 })}>
      <div className={row}>
        <strong>Editando caixas</strong>
        <span className={muted}>Layout personalizado a partir de “{PRESET_LABEL[data.basedOn]}”. As alterações só movem posições; exemplares, origens, OT e progresso não mudam.</span>
      </div>
      <div className={row} role="toolbar" aria-label="Ações do editor">
        <ActionButton isDisabled={!past.length} onPress={undo}>Desfazer</ActionButton>
        <ActionButton isDisabled={!future.length} onPress={redo}>Refazer</ActionButton>
        <ActionButton onPress={download}>Exportar layout</ActionButton>
        <ActionButton onPress={() => fileRef.current?.click()}>Importar layout</ActionButton>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Arquivo de layout" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ''; }} />
        <ActionButton onPress={() => setConfirm('restore')}>Restaurar preset original</ActionButton>
        <Button variant="accent" onPress={onClose}>Concluir edição</Button>
      </div>
      <span role="status" aria-live="polite" className={muted}>{status}</span>
      <div className={style({ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'start' })}>
        <section aria-label="Caixas" className={style({ display: 'flex', flexDirection: 'column', gap: 4, width: 260, maxWidth: 'full' })}>
          <div className={row}>
            <ActionButton onPress={() => { const n = addBox(data, '', box.id); apply(n, 'Caixa criada.'); setBoxId(n.boxes[boxIdx + 1]!.id); setSel([]); }}>Nova caixa</ActionButton>
            <ActionButton onPress={() => setConfirm('delete')}>Excluir</ActionButton>
          </div>
          {boxSort.live}
          <ul {...boxSort.list('boxes')} className={style({ listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 420, overflow: 'auto' })} aria-label="Lista de caixas">
            {[...data.boxes].sort((a, b) => Number(b.pinned) - Number(a.pinned)).map((b) => (
              <li key={b.id} {...boxSort.item(b.id)} className={style({ display: 'flex', alignItems: 'center', gap: 4 })} onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDropBox(e, b.id)}>
                {data.boxes.length > 1 && <SortHandle sort={boxSort} label={b.name} />}
                <button type="button" aria-current={b.id === box.id ? 'true' : undefined} onClick={() => { setBoxId(b.id); setSel([]); setTarget({ box: b.id, slot: 0 }); }}
                  className={listBtn({ isCurrent: b.id === box.id })}
                  style={{ borderInlineStartWidth: 6, borderInlineStartColor: COLOR_HEX[b.color], fontWeight: b.id === box.id ? 700 : 400 }}>
                  {b.pinned ? '★ ' : ''}{b.name}
                  <span className={muted}> · {b.slots.filter(Boolean).length}/{BOX_SIZE}{b.color !== 'none' ? ` · ${COLOR_NAME[b.color]}` : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label={`Caixa ${box.name}`} className={style({ display: 'flex', flexDirection: 'column', gap: 8, flexGrow: 1, minWidth: 320 })}>
          <div className={row}>
            <TextField aria-label="Nome da caixa" value={box.name} onChange={(v) => apply(renameBox(data, box.id, v))} styles={style({ width: 220 })} />
            <Picker aria-label="Cor da caixa" selectedKey={box.color} onSelectionChange={(k) => apply(setBoxColor(data, box.id, String(k) as BoxColor))} styles={style({ width: 140 })}>
              {BOX_COLORS.map((c) => <PickerItem key={c} id={c}>{COLOR_NAME[c]}</PickerItem>)}
            </Picker>
            <ActionButton onPress={() => apply(togglePin(data, box.id))}>{box.pinned ? 'Remover dos favoritos' : 'Fixar como favorita'}</ActionButton>
            <ActionButton isDisabled={boxIdx === 0} onPress={() => apply(moveBox(data, box.id, boxIdx - 1), 'Caixa movida para cima.')}>Subir caixa</ActionButton>
            <ActionButton isDisabled={boxIdx === data.boxes.length - 1} onPress={() => apply(moveBox(data, box.id, boxIdx + 1), 'Caixa movida para baixo.')}>Descer caixa</ActionButton>
          </div>
          <p className={muted}>Clique para selecionar (Ctrl/Cmd para várias). Arraste para trocar ou mover. Teclado: setas navegam, Espaço seleciona, Alt+seta troca com a posição vizinha.</p>
          <ul className={grid} aria-label={`Posições de ${box.name}, ${BOX_COLUMNS} colunas`}>
            {box.slots.map((k, slot) => {
              const e = label(k);
              const isSel = sel.includes(slot);
              return (
                <li key={slot}>
                  <button ref={(el) => { cells.current[slot] = el; }} type="button" tabIndex={slot === focus ? 0 : -1} draggable={!!k} aria-pressed={isSel}
                    aria-label={e ? `Posição ${slot + 1}: ${e.label}${k!.startsWith('=') ? ' (repetida)' : ''}${isSel ? ', selecionada' : ''}` : `Posição ${slot + 1}: vazia${isSel ? ', selecionada' : ''}`}
                    className={slotBtn({ isSelected: isSel, isEmpty: !k })}
                    onFocus={() => setFocus(slot)} onKeyDown={(ev) => onKey(ev, slot)}
                    onClick={(ev) => toggle(slot, ev.ctrlKey || ev.metaKey || ev.shiftKey)}
                    onDragStart={(ev) => onDragStart(ev, slot)} onDragOver={(ev) => ev.preventDefault()} onDrop={(ev) => onDropCell(ev, slot)}>
                    {e ? (<><Sprite sprites={sprites} ids={spriteIds} pokemonId={e.pokemonId} fallbackId={e.speciesId} size={40} female={e.kind === 'female'} formKey={e.formKey} /><span>{e.label}</span></>) : <span className={muted}>{slot + 1}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className={row} role="group" aria-label="Mover seleção (alternativa ao arrastar)">
            <span className={muted}>{plural(sel.length, 'selecionada', 'selecionadas')}</span>
            <Picker aria-label="Caixa de destino" selectedKey={target.box} onSelectionChange={(k) => setTarget((t) => ({ ...t, box: String(k) }))} styles={style({ width: 200 })}>
              {data.boxes.map((b) => <PickerItem key={b.id} id={b.id}>{b.name}</PickerItem>)}
            </Picker>
            <Picker aria-label="Posição de destino" selectedKey={String(target.slot)} onSelectionChange={(k) => setTarget((t) => ({ ...t, slot: Number(k) }))} styles={style({ width: 110 })}>
              {Array.from({ length: BOX_SIZE }, (_, i) => <PickerItem key={i} id={String(i)}>{`Posição ${i + 1}`}</PickerItem>)}
            </Picker>
            <ActionButton isDisabled={!sel.length} onPress={() => { apply(moveSlots(data, selPos, target), 'Seleção movida.'); setSel([]); }}>Mover para a posição</ActionButton>
            <ActionButton isDisabled={!sel.length} onPress={() => { apply(sendToBox(data, selPos, target.box), 'Seleção enviada para a caixa.'); setSel([]); }}>Enviar para a caixa</ActionButton>
            <ActionButton isDisabled={!sel.length} onPress={() => { apply(unplace(data, selPos), 'Objetivos retirados (recuperáveis).'); setSel([]); }}>Retirar das caixas</ActionButton>
          </div>
        </section>

        <section aria-label="Localizar e recuperar" className={style({ display: 'flex', flexDirection: 'column', gap: 8, width: 260, maxWidth: 'full' })}>
          <SearchField aria-label="Localizar espécie nas caixas" placeholder="Localizar espécie" value={query} onChange={setQuery} />
          {results.length > 0 && (
            <ul className={style({ listStyleType: 'none', margin: 0, padding: 0, font: 'body-sm', display: 'flex', flexDirection: 'column', gap: 2 })} aria-label="Resultados">
              {results.map((e) => {
                const b = data.boxes.find((x) => x.slots.includes(e.key));
                const slot = b?.slots.indexOf(e.key) ?? -1;
                return (
                  <li key={e.key}>
                    {b ? <ActionButton isQuiet onPress={() => { setBoxId(b.id); setSel([slot]); setFocus(slot); setStatus(`${e.label}: ${b.name}, posição ${slot + 1}.`); }}>{`${e.label} — ${b.name} · ${slot + 1}`}</ActionButton> : <span>{e.label} — sem posição (recuperável)</span>}
                  </li>
                );
              })}
            </ul>
          )}
          <strong>Objetivos sem posição ({recoverable.length})</strong>
          {recoverable.length === 0 ? <p className={muted}>Nenhum. Objetivos retirados ou de caixas excluídas aparecem aqui e podem ser recolocados.</p> : (
            <ul className={style({ listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 240, overflow: 'auto', font: 'body-sm' })}>
              {recoverable.map((k) => <li key={k} className={row}><span>{base.entries.get(k)?.label ?? k}</span><ActionButton isQuiet onPress={() => placeRecoverable(k)}>Colocar</ActionButton></li>)}
            </ul>
          )}
          {m.unknown.length > 0 && <p className={muted}>{plural(m.unknown.length, 'posição refere objetivo que não existe', 'posições referem objetivos que não existem')} no catálogo atual; foram preservadas no layout.</p>}
        </section>
      </div>

      <DialogContainer onDismiss={() => setConfirm(null)}>
        {confirm === 'delete' && (
          <AlertDialog title={`Excluir “${box.name}”?`} variant="destructive" primaryActionLabel="Excluir caixa" cancelLabel="Cancelar"
            onPrimaryAction={() => { const next = data.boxes.find((b) => b.id !== box.id); apply(deleteBox(data, box.id), 'Caixa excluída; objetivos recuperáveis.'); setBoxId(next?.id ?? ''); setSel([]); }}>
            Os objetivos desta caixa não são apagados nem perdem progresso: ficam em “Objetivos sem posição” e podem ser recolocados.
          </AlertDialog>
        )}
        {confirm === 'restore' && (
          <AlertDialog title="Restaurar o preset original?" variant="confirmation" primaryActionLabel="Restaurar" cancelLabel="Cancelar"
            onPrimaryAction={() => { apply({ ...presetData(data.basedOn, base), nextId: data.nextId }, 'Preset restaurado (pode ser desfeito).'); setBoxId(''); setSel([]); }}>
            As posições voltam a “{PRESET_LABEL[data.basedOn]}”. Caixas, nomes e cores personalizados serão substituídos; você pode desfazer logo em seguida. Progresso e exemplares não mudam.
          </AlertDialog>
        )}
      </DialogContainer>
    </div>
  );
}
