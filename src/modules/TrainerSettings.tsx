import { EditionIcon } from '../ui/Edition';
import { useState } from 'react';
import { ButtonGroup, Content, Dialog, DialogContainer, Heading } from '@react-spectrum/s2/Dialog';
import { trainerPortrait } from '../domain/trainer-art';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { normalizeText } from '../data/origins-view';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { Switch } from '@react-spectrum/s2/Switch';
import { TextField } from '@react-spectrum/s2/TextField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { ORIGIN_GROUPS } from '../domain/origin-equivalence';
import { useApp } from '../app/context';
import { ToastQueue } from '../app/toasts';
import { keepTrainer } from './hall/useHall';
import { placeNear, type DropSpot } from '../domain/reorder';
import { SortHandle, useSortable } from '../ui/sortable';
import { ICON_URL } from '../app/links';
import { canonicalGame, gameOptions, type TrainerProfile } from '../progress/trainer-profiles';

const col = style({ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 });
const row = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 });
const field = style({ width: 'full' });
const title = style({ font: 'heading', margin: 0, flexGrow: 1 });
function GameSearch({ onSelect }: { onSelect: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const options = gameOptions.filter(g => normalizeText(g.name).includes(normalizeText(query)));
  return <>
    <SearchField label="Buscar edição" styles={field} value={query} onChange={setQuery} />
    <div role="group" aria-label="Edições" className={style({ display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 160, overflow: 'auto', padding: 4 })}>
      {options.map(game => <ActionButton key={game.id} onPress={() => onSelect(game.id)}><EditionIcon id={game.id} />{game.name}</ActionButton>)}
      {!options.length && <span role="status">Nenhuma edição encontrada.</span>}
    </div>
  </>;
}

function gameTitle(p: TrainerProfile) {
  return p.games.map(id => gameOptions.find(g => g.id === canonicalGame(id))?.name ??
    ORIGIN_GROUPS.find(g => g.id === id)?.label ?? id).join(', ') || 'Todos os jogos';
}

function Portrait({ profile }: { profile: TrainerProfile }) {
  const { profiles } = useApp();
  const [failed, setFailed] = useState('');
  const url = trainerPortrait(profile);
  const fallback = profiles.avatar ?? ICON_URL;
  return <img width="80" height="80" alt="" loading="lazy" src={url && url !== failed ? url : fallback}
    onError={() => { if (url) setFailed(url); }} className={style({ objectFit: 'contain', borderRadius: 'lg' })} />;
}

/** Protagonistas que ilustram a lista vazia. */
const SAMPLE = [['red', 'male'], ['crystal', 'female'], ['emerald', 'male'], ['platinum', 'female'], ['x', 'male'], ['sword', 'female']] as const;

export default function TrainerSettings() {
  const { db, profiles, setProfiles, methodPrefs, setMethodPrefs } = useApp();
  const [draft, setDraft] = useState<TrainerProfile | null>(null);
  const [removing, setRemoving] = useState<TrainerProfile | null>(null);
  const place = (id: string, to: DropSpot) => setProfiles(p => {
    const item = p.profiles.find(x => x.id === id);
    return item ? { ...p, profiles: placeNear(p.profiles, item, to) } : p;
  });
  const sort = useSortable('trainer', place);
  const shift = (id: string, by: -1 | 1) => {
    const near = profiles.profiles[profiles.profiles.findIndex(p => p.id === id) + by];
    if (near) place(id, { list: 'trainers', near: near.id, after: by > 0 });
    setDraft(null);
  };
  const current = draft && profiles.profiles.find(p => p.id === draft.id);
  const selectedGame = draft?.games.length === 1 ? canonicalGame(draft.games[0]!) : '';
  const hasExact = gameOptions.some(g => g.id === selectedGame);
  const validGame = hasExact || !!(current && draft?.games === current.games);
  const duplicate = hasExact && profiles.profiles.some(p => p.id !== draft?.id && p.games.length === 1 && canonicalGame(p.games[0]!) === selectedGame);
  function save() {
    if (!draft?.name.trim() || duplicate || !validGame) return;
    const record = { ...draft, name: draft.name.trim(), trainerId: draft.trainerId?.trim() };
    setProfiles(p => ({ ...p, profiles: current ? p.profiles.map(x => x.id === record.id ? record : x) : [...p.profiles, record] }));
    setDraft(null);
  }
  return <section className={col} aria-labelledby="st-trainers">
    <div className={row}>
      <h2 id="st-trainers" className={title}>Treinadores por jogo</h2>
      <Button variant="accent" onPress={() => setDraft({ id: crypto.randomUUID(), games: [], name: profiles.nickname ?? '' })}>Adicionar treinador</Button>
    </div>
    <Switch isSelected={methodPrefs.preferOwnOt} onChange={v => setMethodPrefs(c => ({ ...c, preferOwnOt: v }))}>Priorizar métodos com OT próprio no guia</Switch>
    {!profiles.profiles.length && <div className="trainer-empty"><span aria-hidden="true">{SAMPLE.map(([game, gender]) => <img key={game} src={trainerPortrait({ id: game, name: '', games: ['version:' + game], gender })} alt="" width="72" height="72" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} />)}</span><p className={style({ font: 'body', margin: 0 })}>Nenhum treinador por jogo ainda. Adicione um para usar o OT certo em cada jogo.</p></div>}
    {sort.live}
    <div {...sort.list('trainers')} className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 12 })}>
      {profiles.profiles.map(p => <section key={p.id} {...sort.item(p.id)} aria-label={gameTitle(p)}
        className={style({ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, backgroundColor: 'layer-2', borderRadius: 'lg', minWidth: 0 })}>
        <div className={row}>
          <Portrait profile={p} />
          <div className={col}>
            <strong>{p.games.length === 1 && <EditionIcon id={canonicalGame(p.games[0]!)} />}{gameTitle(p)}</strong>
            <span>{p.name} {p.gender === 'male' ? '♂' : p.gender === 'female' ? '♀' : ''}</span>
            <span>{p.trainerId ? 'ID ' + p.trainerId : profiles.homeId ? 'HOME · ' + profiles.homeId : 'ID pendente'}</span>
          </div>
        </div>
        {p.notes && <span>{p.notes}</span>}
        <div className={row}>
          <ActionButton onPress={() => setDraft(p)}>Editar</ActionButton>
          <ActionButton isQuiet onPress={() => setRemoving(p)}>Remover</ActionButton>
          {profiles.profiles.length > 1 && <SortHandle sort={sort} label={`${p.name}, ${gameTitle(p)}`} />}
        </div>
      </section>)}
    </div>
    <DialogContainer onDismiss={() => setDraft(null)}>
      {draft && <Dialog size="S">
        <Heading>{current ? 'Editar treinador' : 'Adicionar treinador'}</Heading>
        <Content>
          <div className={col}>
            <Portrait profile={draft} />
            {validGame ? <div className={row}>
              <strong>{draft.games.length === 1 && <EditionIcon id={canonicalGame(draft.games[0]!)} />}{gameTitle(draft)}</strong>
              <ActionButton onPress={() => setDraft({ ...draft, games: [] })}>Trocar jogo</ActionButton>
            </div> : <GameSearch onSelect={id => setDraft({ ...draft, games: [id] })} />}
            {duplicate && <span role="alert">Já existe um treinador para este jogo.</span>}
            <TextField label="Nickname no jogo" styles={field} isRequired value={draft.name} onChange={name => setDraft({ ...draft, name })} />
            <TextField label="Trainer ID" styles={field} placeholder={profiles.homeId ? 'HOME · ' + profiles.homeId : undefined}
              value={draft.trainerId ?? ''} onChange={trainerId => setDraft({ ...draft, trainerId })} />
            <Picker label="Gênero no jogo" styles={field} selectedKey={draft.gender ?? 'none'}
              onSelectionChange={gender => setDraft({ ...draft, gender: gender === 'male' || gender === 'female' ? gender : undefined })}>
              <PickerItem id="none">Não definido</PickerItem>
              <PickerItem id="male">Masculino</PickerItem>
              <PickerItem id="female">Feminino</PickerItem>
            </Picker>
            <TextField label="Anotações" styles={field} value={draft.notes ?? ''} onChange={notes => setDraft({ ...draft, notes })} />
            {current && profiles.profiles.length > 1 && <div className={row}>
              <ActionButton onPress={() => shift(draft.id, -1)}>Mover para antes</ActionButton>
              <ActionButton onPress={() => shift(draft.id, 1)}>Mover para depois</ActionButton>
            </div>}
          </div>
        </Content>
        <ButtonGroup>
          <Button variant="secondary" onPress={() => setDraft(null)}>Cancelar</Button>
          <Button variant="accent" isDisabled={!draft.name.trim() || duplicate || !validGame} onPress={save}>Salvar</Button>
        </ButtonGroup>
      </Dialog>}
    </DialogContainer>
    <DialogContainer onDismiss={() => setRemoving(null)}>
      {removing && <Dialog size="S">
        <Heading>{`Remover ${removing.name}?`}</Heading>
        <Content>{gameTitle(removing)}. Os dados declarados nos exemplares serão preservados, e os saves do Hall da Fama vinculados ficam com o nome e o ID atuais.</Content>
        <ButtonGroup>
          <Button variant="secondary" onPress={() => setRemoving(null)}>Cancelar</Button>
          <Button variant="negative" onPress={() => {
            if (db) keepTrainer(db, removing).catch((e: Error) => ToastQueue.negative(`Não foi possível atualizar os saves do Hall da Fama: ${e.message}`));
            setProfiles(c => ({ ...c, profiles: c.profiles.filter(p => p.id !== removing.id) }));
            setRemoving(null);
          }}>Remover treinador</Button>
        </ButtonGroup>
      </Dialog>}
    </DialogContainer>
  </section>;
}
