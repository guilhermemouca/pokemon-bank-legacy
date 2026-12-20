import { editionItem } from '../../ui/Edition';
import { useEffect, useState } from 'react';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { Switch } from '@react-spectrum/s2/Switch';
import { TextField } from '@react-spectrum/s2/TextField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { Link } from '@react-spectrum/s2/Link';
import { ORIGIN_GROUPS } from '../../domain/origin-equivalence';
import { MARKS, type MarkId } from '../../domain/origin-marks';
import { OT_KIND_LABEL, evaluateObjective, type OtKind } from '../../domain/ot';
import type { Goal } from '../../progress/schema';
import type { SpecimenDeclaration } from '../../progress/store';
import { applicableProfiles, canonicalGame, defaultTrainer, gameOptions, type TrainerProfiles } from '../../progress/trainer-profiles';
import type { EquivalenceSettings } from '../../domain/origin-equivalence';

const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const muted = style({ font: 'body-sm', color: 'neutral-subdued', margin: 0 });
const small = style({ font: 'body-sm', margin: 0 });
const NONE = '__none__';
export const ALL_ORIGIN_ITEMS = [
  ...ORIGIN_GROUPS.filter(g => g.id !== 'group:go').map(g => ({ id: g.id, name: g.label + ' (grupo)' })),
  ...gameOptions,
];

interface Props { goal: Goal | undefined; desired: string | undefined; profiles: TrainerProfiles; eq: EquivalenceSettings; onChange: (d: SpecimenDeclaration) => void }

/** Declaração pessoal do exemplar: origem, marca, data, OT. Não exige rota atual e não é legalidade verificada. */
export function SpecimenForm({ goal, desired, profiles, eq, onChange }: Props) {
  const obtained = goal?.obtainedOriginId;
  const [date, setDate] = useState(goal?.obtainedDate ?? '');
  const [note, setNote] = useState(goal?.obtainedNote ?? '');
  const [otName, setOtName] = useState(goal?.otName ?? '');
  useEffect(() => { setDate(goal?.obtainedDate ?? ''); setNote(goal?.obtainedNote ?? ''); setOtName(goal?.otName ?? ''); }, [goal?.id, goal?.obtainedDate, goal?.obtainedNote, goal?.otName]);
  const usable = applicableProfiles(profiles, obtained);
  const fallback = defaultTrainer(profiles, obtained);
  const linked = profiles.profiles.find(p => p.id === goal?.otProfileId);
  if (linked && !usable.includes(linked)) usable.push(linked);
  const trainerId = linked ? linked.trainerId || profiles.homeId : fallback.trainerId;
  const defaultLabel = ['Padrão', fallback.source, fallback.name, fallback.trainerId && 'ID ' + fallback.trainerId].filter(Boolean).join(' · ');
  const ev = evaluateObjective({ state: goal?.state ?? 'pending', desired, obtained, otKind: goal?.otKind, otAccepted: goal?.otAccepted }, eq);
  const markItems = [{ id: NONE, name: 'Derivada da origem obtida' }, ...(Object.keys(MARKS) as MarkId[]).map((m) => ({ id: m, name: MARKS[m].name }))];
  const kinds = (Object.keys(OT_KIND_LABEL) as OtKind[]).map((k) => ({ id: k, name: OT_KIND_LABEL[k] }));
  const dateBad = date !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(date);
  return (
    <div className={col}>
      <p className={muted}>Declaração pessoal do exemplar: não é legalidade verificada pelo catálogo e não depende de existir hoje uma rota de obtenção (eventos encerrados, jogos que você não tem mais, métodos desativados).</p>
      {goal?.obtainedOriginSource === 'auto' && <p className={small}>Origem preenchida automaticamente ao marcar como obtido: confirme ou altere abaixo.</p>}
      <Picker label="Origem efetivamente obtida" selectedKey={obtained ? canonicalGame(obtained) : NONE} items={[{ id: NONE, name: 'Não declarada' }, ...ALL_ORIGIN_ITEMS]}
        onSelectionChange={(k) => { const id = String(k); onChange({ obtainedOriginId: id === NONE ? undefined : id }); }}>
        {editionItem}
      </Picker>
      <Picker label="Origin Mark do exemplar" selectedKey={goal?.obtainedMarkId ?? NONE} items={markItems} onSelectionChange={(k) => onChange({ obtainedMarkId: k === NONE ? undefined : String(k) })}>
        {(o) => <PickerItem id={o.id}>{o.name}</PickerItem>}
      </Picker>
      <TextField label="Data conhecida (AAAA-MM-DD)" value={date} onChange={setDate} onBlur={() => { if (!dateBad) onChange({ obtainedDate: date }); }} isInvalid={dateBad} errorMessage="Use AAAA-MM-DD" />
      <TextField label="Método ou evento (texto livre)" value={note} onChange={setNote} onBlur={() => onChange({ obtainedNote: note })} />
      <Picker label="Original Trainer" selectedKey={goal?.otKind ?? 'unknown'} items={kinds} onSelectionChange={(k) => onChange({ otKind: String(k) as OtKind })}>
        {(o) => <PickerItem id={o.id}>{o.name}</PickerItem>}
      </Picker>
      {goal?.otKind === 'own' && (
        <Picker label="Perfil de treinador" selectedKey={linked?.id ?? NONE} items={[{ id: NONE, name: defaultLabel }, ...usable.map((p) => ({ id: p.id, name: p.trainerId ? `${p.name} (ID ${p.trainerId})` : p.name }))]}
          onSelectionChange={(k) => { const p = usable.find((x) => x.id === k); onChange({ otProfileId: p?.id, otName: p?.name }); }}>
          {(o) => <PickerItem id={o.id}>{o.name}</PickerItem>}
        </Picker>
      )}
      {goal?.otKind === 'own' && <>
        <span className={small}>
          {otName || linked?.name || fallback.name || 'Treinador sem nome'}
          {trainerId && ' · ID ' + trainerId}
        </span>
        <Link href="#/profile">Gerenciar treinadores</Link>
      </>}
      <TextField placeholder={goal?.otKind === 'own' ? linked?.name ?? fallback.name : undefined} label="Nome do OT efetivo (opcional)" value={otName} onChange={setOtName} onBlur={() => onChange({ otName })} />
      {goal?.otKind !== 'own' && <Switch isSelected={goal?.otAccepted === true} onChange={(v) => onChange({ otAccepted: v })}>Aceitar este exemplar sem OT próprio (exceção; metadados inalterados)</Switch>}
      <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })} aria-label="Avaliação por dimensão">
        <li>Posse: {ev.possession ? 'sim' : 'não'}</li>
        <li>Transferência ao HOME: {ev.transfer === 'done' ? 'registrada' : ev.transfer === 'pending' ? 'pendente' : 'não se aplica'}</li>
        <li>Origem: {{ satisfied: 'corresponde', different: 'difere da desejada', undeclared: 'não declarada', unspecified: 'sem origem desejada' }[ev.origin]}</li>
        <li>OT: {{ own: 'próprio', 'not-own': 'não próprio', unknown: 'desconhecido' }[ev.ot]}{ev.exceptionAccepted ? ' · exceção aceita' : ''}</li>
        <li>Objetivo integral: {ev.complete ? 'concluído' : 'não concluído'}</li>
      </ul>
    </div>
  );
}
