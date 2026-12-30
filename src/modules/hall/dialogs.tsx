import { useState } from 'react';
import { parseDate } from '@internationalized/date';
import { Button } from '@react-spectrum/s2/Button';
import { ButtonGroup } from '@react-spectrum/s2/ButtonGroup';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { ComboBox, ComboBoxItem } from '@react-spectrum/s2/ComboBox';
import { DatePicker } from '@react-spectrum/s2/DatePicker';
import { Content, Dialog, Heading } from '@react-spectrum/s2/Dialog';
import { NumberField } from '@react-spectrum/s2/NumberField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { TextArea } from '@react-spectrum/s2/TextArea';
import { TextField } from '@react-spectrum/s2/TextField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { HALL_GAMES, type HallMember, type HallSave } from '../../domain/hall';
import { changeGame, linkTrainer, profileOf, profilesForGame, suggestTrainer, unlinkTrainer } from '../../domain/hall-trainer';
import { canonicalGame, gameOptions, type TrainerProfile } from '../../progress/trainer-profiles';
import { BALLS, NATURES, STAT_ORDER, TERA_TYPES } from '../../domain/pkfile';

export type Named = { id: number; name: string };
const group = style({ font: 'title-sm', margin: 0, gridColumnStart: 1, gridColumnEnd: -1 });

function DateInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  let parsed = null;
  try { parsed = value ? parseDate(value) : null; } catch { parsed = null; }
  return <DatePicker label={label} value={parsed} onChange={(d) => onChange(d?.toString() ?? '')} />;
}

/** Escolha em lista longa (espécies, golpes, habilidades): busca digitando. */
function Search({ label, items, value, onChange }: { label: string; items: Named[]; value: number | undefined; onChange: (v: number | undefined) => void }) {
  return (
    <ComboBox label={label} defaultItems={items} selectedKey={value ?? null} onSelectionChange={(k) => onChange(k === null ? undefined : Number(k))}>
      {(i: Named) => <ComboBoxItem id={i.id}>{i.name}</ComboBoxItem>}
    </ComboBox>
  );
}

function Choice({ label, items, value, onChange }: { label: string; items: { id: string | number; name: string }[]; value: string | number | undefined; onChange: (v: string) => void }) {
  return (
    <Picker label={label} items={[{ id: 'none', name: '—' }, ...items]} selectedKey={value ?? 'none'} onSelectionChange={(k) => onChange(k === 'none' ? '' : String(k))}>
      {(i: { id: string | number; name: string }) => <PickerItem id={i.id}>{i.name}</PickerItem>}
    </Picker>
  );
}

/** Nome, ID e edição: Red e Red VC podem ter o mesmo treinador. */
const profileLabel = (p: TrainerProfile) => [p.name, p.trainerId && `ID ${p.trainerId}`, ...p.games.map((id) => gameOptions.find((g) => g.id === canonicalGame(id))?.name)].filter(Boolean).join(' · ');

export function SaveDialog({ profiles, initial, isNew, onSave, onDelete, onShift }: { profiles: readonly TrainerProfile[]; initial: HallSave; isNew: boolean; onSave: (s: HallSave) => void; onDelete: () => void; /** Ausente quando só há um save à vista. */ onShift?: (by: -1 | 1) => void }) {
  const [s, setS] = useState(initial);
  const set = <K extends keyof HallSave>(k: K, v: HallSave[K]) => setS((p) => ({ ...p, [k]: v }));
  const linked = profileOf(s, profiles);
  const options = profilesForGame(profiles, s.gameId).map((p) => ({ id: p.id, name: profileLabel(p) }));
  return (
    <Dialog size="L">
      {({ close }) => (<>
        <Heading slot="title">{isNew ? 'Novo save' : 'Editar save'}</Heading>
        <Content>
          <div className="hall-fields">
            <Picker label="Jogo" items={HALL_GAMES} selectedKey={s.gameId} onSelectionChange={(k) => setS((p) => { const next = changeGame(p, String(k), profiles); return isNew ? suggestTrainer(next, profiles) : next; })}>
              {(g: (typeof HALL_GAMES)[number]) => <PickerItem id={g.id}>{g.name}</PickerItem>}
            </Picker>
            <TextField label="Nome do save" description="Ex.: primeira jornada, Nuzlocke 2" value={s.title} onChange={(v) => set('title', v)} />
            <Picker label="Treinador do Perfil" items={[{ id: 'none', name: 'Nenhum' }, ...options]} selectedKey={linked?.id ?? 'none'} isDisabled={!options.length}
              description={options.length ? 'Usa o nome e o ID de lá.' : 'Cadastre no Perfil um treinador deste jogo para vincular.'}
              onSelectionChange={(k) => setS((p) => { const next = profiles.find((x) => x.id === k); return next ? linkTrainer(p, next) : unlinkTrainer(p); })}>
              {(p: { id: string; name: string }) => <PickerItem id={p.id}>{p.name}</PickerItem>}
            </Picker>
            <TextField label="Nome do treinador" isReadOnly={!!linked} description={linked && 'Vem do Perfil.'} value={s.trainer} onChange={(v) => set('trainer', v)} />
            <TextField label="ID do treinador" inputMode="numeric" isReadOnly={!!linked?.trainerId} description={linked?.trainerId && 'Vem do Perfil.'} value={s.trainerId} onChange={(v) => set('trainerId', v)} />
            <TextField label="ID secreto" inputMode="numeric" value={s.secretId} onChange={(v) => set('secretId', v)} />
            <DateInput label="Data no Hall da Fama" value={s.fameDate} onChange={(v) => set('fameDate', v)} />
            <TextField label="Tempo de jogo" description="Ex.: 42:15" value={s.playTime} onChange={(v) => set('playTime', v)} />
            <TextField label="Desafio" description="Ex.: Nuzlocke, monotype" value={s.challenge} onChange={(v) => set('challenge', v)} />
            <div className="hall-wide"><TextArea label="Anotações" value={s.notes} onChange={(v) => set('notes', v)} styles={style({ width: 'full' })} /></div>
            {!isNew && <div className="hall-wide hall-actions">
              {onShift && <Button variant="secondary" onPress={() => { onShift(-1); close(); }}>Mover para cima</Button>}
              {onShift && <Button variant="secondary" onPress={() => { onShift(1); close(); }}>Mover para baixo</Button>}
              <Button variant="negative" fillStyle="outline" onPress={() => { close(); onDelete(); }}>Excluir save</Button>
            </div>}
          </div>
        </Content>
        <ButtonGroup>
          <Button variant="secondary" onPress={close}>Cancelar</Button>
          <Button variant="accent" onPress={() => { onSave(s); close(); }}>Salvar</Button>
        </ButtonGroup>
      </>)}
    </Dialog>
  );
}

interface MemberProps {
  initial: HallMember; isNew: boolean; saves: { id: string; name: string }[]; saveId: string;
  species: Named[]; moves: Named[]; abilities: Named[];
  onSave: (m: HallMember, saveId: string) => void; onDelete: () => void; onShift: (by: -1 | 1) => void;
}

export function MemberDialog({ initial, isNew, saves, saveId, species, moves, abilities, onSave, onDelete, onShift }: MemberProps) {
  const [m, setM] = useState(initial);
  const [target, setTarget] = useState(saveId);
  const set = <K extends keyof HallMember>(k: K, v: HallMember[K]) => setM((p) => ({ ...p, [k]: v }));
  const stat = (k: 'ivs' | 'evs', i: number, v: number) => setM((p) => {
    const next = [...(p[k] ?? [0, 0, 0, 0, 0, 0])];
    next[i] = Number.isNaN(v) ? 0 : v;
    return { ...p, [k]: next };
  });
  const download = () => {
    if (!m.file) return;
    const bytes = Uint8Array.from(atob(m.file.data), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
    const a = document.createElement('a');
    a.href = url; a.download = m.file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const num = (label: string, value: number | undefined, on: (v: number | undefined) => void, max: number) => (
    <NumberField label={label} minValue={0} maxValue={max} value={value ?? NaN} onChange={(v) => on(Number.isNaN(v) ? undefined : v)} />
  );
  return (
    <Dialog size="L">
      {({ close }) => (<>
        <Heading slot="title">{isNew ? 'Adicionar Pokémon' : m.nickname || species.find((s) => s.id === m.species)?.name || 'Pokémon'}</Heading>
        <Content>
          <div className="hall-fields">
            <Search label="Espécie" items={species} value={m.species} onChange={(v) => v && set('species', v)} />
            <TextField label="Apelido" value={m.nickname} onChange={(v) => set('nickname', v)} />
            {num('Nível', m.level, (v) => set('level', v), 100)}
            <Choice label="Função" items={[{ id: 'team', name: 'Equipe' }, { id: 'key', name: 'Importante no save' }]} value={m.role} onChange={(v) => set('role', v === 'key' ? 'key' : 'team')} />
            <Checkbox isSelected={m.mvp} onChange={(v) => set('mvp', v)}>Destaque do save (MVP)</Checkbox>
            <Checkbox isSelected={m.shiny} onChange={(v) => set('shiny', v)}>Shiny</Checkbox>
            <Choice label="Sexo" items={[{ id: 'M', name: 'Macho' }, { id: 'F', name: 'Fêmea' }, { id: '-', name: 'Sem sexo' }]} value={m.gender} onChange={(v) => set('gender', (v || undefined) as HallMember['gender'])} />
            <Choice label="Nature" items={NATURES.map((name, id) => ({ id, name }))} value={m.nature} onChange={(v) => set('nature', v === '' ? undefined : Number(v))} />
            <Search label="Habilidade" items={abilities} value={m.abilityId} onChange={(v) => set('abilityId', v)} />
            <Choice label="Poké Ball" items={BALLS.slice(1).map((name, i) => ({ id: i + 1, name }))} value={m.ball} onChange={(v) => set('ball', v ? Number(v) : undefined)} />
            <TextField label="Item segurado" value={m.item} onChange={(v) => set('item', v)} />
            <TextField label="Forma" description="Ex.: Alola" value={m.form} onChange={(v) => set('form', v)} />
            <Choice label="Tera Type" items={TERA_TYPES.map((name, id) => ({ id, name }))} value={m.teraType} onChange={(v) => set('teraType', v === '' ? undefined : Number(v))} />
            <h3 className={group}>Movimentos</h3>
            {[0, 1, 2, 3].map((i) => (
              <Search key={i} label={`Movimento ${i + 1}`} items={moves} value={m.moves[i]} onChange={(v) => setM((p) => { const next = [0, 1, 2, 3].map((j) => (j === i ? v : p.moves[j])); return { ...p, moves: next.filter((x): x is number => !!x) }; })} />
            ))}
            <h3 className={group}>Origem</h3>
            <TextField label="Treinador original (OT)" value={m.ot} onChange={(v) => set('ot', v)} />
            <TextField label="ID do treinador" inputMode="numeric" value={m.trainerId} onChange={(v) => set('trainerId', v)} />
            <TextField label="ID secreto" inputMode="numeric" value={m.secretId} onChange={(v) => set('secretId', v)} />
            {num('Nível em que foi obtido', m.metLevel, (v) => set('metLevel', v), 100)}
            <DateInput label="Data de obtenção" value={m.metDate ?? ''} onChange={(v) => set('metDate', v || undefined)} />
            {(['ivs', 'evs'] as const).map((k) => [
              <h3 key={k} className={group}>{k === 'ivs' ? 'IVs (ou DVs)' : 'EVs'}</h3>,
              ...STAT_ORDER.map((label, i) => <NumberField key={k + label} label={label} minValue={0} maxValue={k === 'ivs' ? 31 : 65535} value={m[k]?.[i] ?? NaN} onChange={(v) => stat(k, i, v)} />),
            ])}
            <div className="hall-wide"><TextArea label="História e anotações" value={m.notes} onChange={(v) => set('notes', v)} styles={style({ width: 'full' })} /></div>
            {!isNew && saves.length > 1 && (
              <Picker label="Save" items={saves} selectedKey={target} onSelectionChange={(k) => setTarget(String(k))}>
                {(s: { id: string; name: string }) => <PickerItem id={s.id}>{s.name}</PickerItem>}
              </Picker>
            )}
            {!isNew && (
              <div className="hall-wide hall-actions">
                  <Button variant="secondary" onPress={() => { onShift(-1); close(); }}>Mover para antes</Button>
                  <Button variant="secondary" onPress={() => { onShift(1); close(); }}>Mover para depois</Button>
                  {m.file && <Button variant="secondary" onPress={download}>Baixar arquivo original</Button>}
                  <Button variant="negative" fillStyle="outline" onPress={() => { close(); onDelete(); }}>Remover</Button>
              </div>
            )}
          </div>
        </Content>
        <ButtonGroup>
          <Button variant="secondary" onPress={close}>Cancelar</Button>
          <Button variant="accent" onPress={() => { onSave(m, target); close(); }}>Salvar</Button>
        </ButtonGroup>
      </>)}
    </Dialog>
  );
}
