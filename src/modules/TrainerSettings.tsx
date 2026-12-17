import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { Switch } from '@react-spectrum/s2/Switch';
import { TextField } from '@react-spectrum/s2/TextField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { ORIGIN_GROUPS } from '../domain/origin-equivalence';
import { useApp } from '../app/context';
import { newProfileId, type TrainerProfile } from '../progress/trainer-profiles';

const col = style({ display: 'flex', flexDirection: 'column', gap: 12 });
const card = style({ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, borderRadius: 'default', borderWidth: 1, borderStyle: 'solid', borderColor: 'gray-300' });
const row = style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' });
const muted = style({ font: 'body-sm', color: 'neutral-subdued', margin: 0 });
const ALL = '__all__';

/** Perfis de treinador (OT próprio) — D-025. Só preferências: o OT de cada exemplar continua sendo declarado por exemplar. */
export default function TrainerSettings() {
  const { profiles, setProfiles, methodPrefs, setMethodPrefs } = useApp();
  const update = (id: string, patch: Partial<TrainerProfile>) => setProfiles((p) => ({ ...p, profiles: p.profiles.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const items = [{ id: ALL, name: 'Todos os jogos' }, ...ORIGIN_GROUPS.map((g) => ({ id: g.id, name: g.label }))];
  return (
    <section aria-labelledby="st-trainers" className={col}>
      <h3 id="st-trainers" className={style({ font: 'heading-sm', margin: 0 })}>Perfis de treinador (OT)</h3>
      <p className={muted}>Você pode ter nomes e IDs diferentes por jogo. Perfis servem para conferir o OT dos exemplares e priorizar métodos compatíveis com OT próprio; o OT nunca é presumido para exemplares já registrados.</p>
      <Switch isSelected={methodPrefs.preferOwnOt} onChange={(v) => setMethodPrefs((c) => ({ ...c, preferOwnOt: v }))}>Priorizar métodos compatíveis com OT próprio no guia</Switch>
      {profiles.profiles.length === 0 && <p className={muted}>Nenhum perfil cadastrado.</p>}
      {profiles.profiles.map((p) => (
        <div key={p.id} className={card}>
          <div className={row}>
            <TextField label="Nome do treinador" value={p.name} onChange={(v) => update(p.id, { name: v })} />
            <TextField label="Trainer ID (opcional)" value={p.trainerId ?? ''} onChange={(v) => update(p.id, { trainerId: v || undefined })} />
          </div>
          <Picker label="Jogos deste perfil" selectionMode="multiple" value={p.games.length ? p.games : [ALL]} items={items}
            onChange={(sel) => update(p.id, { games: sel.map(String).filter((x) => x !== ALL) })}>
            {(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}
          </Picker>
          <TextField label="Anotações (opcional)" value={p.notes ?? ''} onChange={(v) => update(p.id, { notes: v || undefined })} />
          <div><ActionButton onPress={() => setProfiles((c) => ({ ...c, profiles: c.profiles.filter((x) => x.id !== p.id) }))}>Remover perfil</ActionButton></div>
        </div>
      ))}
      <div><Button variant="secondary" onPress={() => setProfiles((c) => ({ ...c, profiles: [...c.profiles, { id: newProfileId(c.profiles), name: 'Novo treinador', games: [] }] }))}>Adicionar perfil</Button></div>
      <p className={muted}>Remover um perfil não altera os exemplares que o citam.</p>
    </section>
  );
}
