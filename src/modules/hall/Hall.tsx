import { titleCase } from '../../domain/text';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TextFieldRef } from '@react-spectrum/s2/TextField';
import { searchHint, useCollectionShortcuts } from '../../ui/shortcuts';
import { Badge } from '@react-spectrum/s2/Badge';
import { Button } from '@react-spectrum/s2/Button';
import { AlertDialog } from '@react-spectrum/s2/AlertDialog';
import { DialogContainer } from '@react-spectrum/s2/Dialog';
import { FileTrigger } from '@react-spectrum/s2/FileTrigger';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { LabeledValue } from '@react-spectrum/s2/LabeledValue';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { EmptyState } from '../../ui/Collection';
import { plural } from '../../domain/text';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { Loading } from '../../app/App';
import { GUIDES } from '../../domain/assistant';
import { GuideCard, PageTitle } from '../../ui/Assistant';
import { useApp } from '../../app/context';
import { ToastQueue } from '../../app/toasts';
import { useBootstrap } from '../../app/useCatalog';
import { loadAbilities, loadMoves, loadSpeciesDetail, spriteUrl } from '../../data/catalog';
import {
  HALL_SORTS, filterSaves, gameOfVersion, hallGame, hallStats, memberFromPk, newMember, newSave, sortSaves, type HallMember, type HallSave, type HallSort,
} from '../../domain/hall';
import { NATURES, PK_ACCEPT, parsePk, type PkData } from '../../domain/pkfile';
import { covers } from '../../ui/gameArt';
import { MemberDialog, SaveDialog, type Named } from './dialogs';
import { useHall } from './useHall';
import './hall.css';

const page = style({ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 });
const bar = style({ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' });
const h2 = style({ font: 'heading-sm', margin: 0 });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const small = style({ font: 'body-sm', margin: 0 });
const info = style({ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 });
const badges = style({ display: 'flex', gap: 4, flexWrap: 'wrap' });

type Open =
  | { kind: 'save'; save: HallSave; isNew: boolean }
  | { kind: 'member'; saveId: string; member: HallMember; isNew: boolean }
  | { kind: 'delete-save'; save: HallSave }
  | { kind: 'delete-member'; saveId: string; member: HallMember };

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const day = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** Gen 3 grava só a posição da habilidade; a segunda só é usada se já existia na Gen III (ids 1–76). */
async function abilityFor(d: PkData): Promise<number | undefined> {
  if (d.abilityId || d.format !== 'pk3') return d.abilityId;
  const detail = await loadSpeciesDetail(d.species).catch(() => null);
  const list = detail?.varieties[0]?.abilities.filter(([, hidden]) => !hidden) ?? [];
  const second = list.find(([, , slot]) => slot === 2);
  return d.abilitySlot === 2 && second && second[0] <= 76 ? second[0] : list.find(([, , slot]) => slot === 1)?.[0];
}

export default function Hall() {
  const { db, dbProblem } = useApp();
  const { data, error } = useBootstrap();
  const { saves, put, remove } = useHall(db);
  const [names, setNames] = useState<{ moves: Named[]; abilities: Named[] } | null>(null);
  const [namesError, setNamesError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<HallSort>('release');
  const [reverse, setReverse] = useState(false);
  const [open, setOpen] = useState<Open | null>(null);
  const searchField = useRef<TextFieldRef>(null);
  useCollectionShortcuts({ search: () => searchField.current?.focus() });

  useEffect(() => {
    let alive = true;
    Promise.all([loadMoves(), loadAbilities()]).then(([m, a]) => {
      const list = (rows: readonly (readonly unknown[])[]) => rows.map((r) => ({ id: r[0] as number, name: titleCase(String(r[1])) })).filter((r) => r.id < 10000).sort((x, y) => x.name.localeCompare(y.name, 'en'));
      if (alive) setNames({ moves: list(m.rows), abilities: list(a.rows) });
    }, (e: Error) => alive && setNamesError(e.message));
    return () => { alive = false; };
  }, []);

  const species = useMemo<Named[]>(() => data?.species.map((s) => ({ id: s.id, name: s.name })) ?? [], [data]);
  const speciesName = useMemo(() => { const map = new Map(species.map((s) => [s.id, s.name])); return (id: number) => map.get(id) ?? `#${id}`; }, [species]);
  const shown = useMemo(() => sortSaves(filterSaves(saves ?? [], query, speciesName), sort, reverse), [saves, query, speciesName, sort, reverse]);

  if (error || namesError) return <InlineAlert variant="negative"><AlertHeading>Não foi possível carregar o Hall da Fama</AlertHeading><AlertContent>{error ?? namesError}</AlertContent></InlineAlert>;
  if (!data || !names || !saves) return <Loading />;
  const stats = hallStats(saves);
  const create = () => setOpen({ kind: 'save', isNew: true, save: newSave(uid(), now()) });

  async function upload(save: HallSave, files: FileList | null) {
    if (!files?.length) return;
    const added: HallMember[] = [];
    const errors: string[] = [];
    const other = new Set<string>();
    let next = save;
    for (const file of Array.from(files)) {
      const bytes = new Uint8Array(await file.slice(0, 512).arrayBuffer());
      const r = parsePk(file.name, bytes);
      if (!r.ok) { errors.push(r.error); continue; }
      const member = memberFromPk(r.data, newMember(uid(), now()));
      member.abilityId = await abilityFor(r.data);
      member.file = { name: file.name, data: btoa(String.fromCharCode(...bytes)) };
      added.push(member);
      const game = gameOfVersion(r.data.version);
      if (game && game.id !== save.gameId) other.add(game.name);
      // Primeiro arquivo do próprio jogo do save completa o treinador ainda vazio.
      if (game?.id === save.gameId && !next.trainer && !next.trainerId) next = { ...next, trainer: member.ot, trainerId: member.trainerId, secretId: member.secretId };
    }
    if (added.length) {
      put({ ...next, members: [...next.members, ...added] });
      ToastQueue.positive(added.length === 1 ? '1 Pokémon adicionado. Confira os dados preenchidos.' : `${added.length} Pokémon adicionados. Confira os dados preenchidos.`);
    }
    if (other.size) ToastQueue.info(`Há arquivo com origem em ${[...other].join(', ')}, diferente de ${hallGame(save.gameId).name}.`);
    for (const e of errors.slice(0, 3)) ToastQueue.negative(e);
  }

  const saveOf = (id: string) => saves.find((s) => s.id === id)!;
  const saveName = (s: HallSave) => [hallGame(s.gameId).name, s.title].filter(Boolean).join(' · ');

  return (
    <div className={page}>
      <PageTitle>Hall da Fama</PageTitle>
      {dbProblem && <InlineAlert variant="notice"><AlertHeading>Sem armazenamento</AlertHeading><AlertContent>O que for adicionado aqui não será salvo.</AlertContent></InlineAlert>}
      {saves.length > 0 && (
        <div className="hall-stats">
          <LabeledValue label="Saves" value={stats.saves} />
          <LabeledValue label="Pokémon" value={stats.members} />
          <LabeledValue label="Espécies" value={stats.species} />
          <LabeledValue label="Shiny" value={stats.shiny} />
          {stats.favorite && <LabeledValue label="Mais presente" value={`${speciesName(stats.favorite.species)} (${plural(stats.favorite.times, 'save', 'saves')})`} />}
        </div>
      )}
      {saves.length > 0 && <div className={bar}>
        <Button variant="accent" onPress={create}>Novo save</Button>
          <SearchField ref={searchField} aria-label="Pesquisar saves" placeholder={searchHint('Pokémon, jogo ou save')} value={query} onChange={setQuery} />
          <Picker aria-label="Ordenar por" items={HALL_SORTS} selectedKey={sort} onSelectionChange={(k) => setSort(k as HallSort)}>
            {(o: (typeof HALL_SORTS)[number]) => <PickerItem id={o.id}>{`Ordem: ${o.name[0]!.toLowerCase()}${o.name.slice(1)}`}</PickerItem>}
          </Picker>
          <ToggleButton isSelected={reverse} onChange={setReverse}>Inverter ordem</ToggleButton>
      </div>}
      {!saves.length && <GuideCard guide={GUIDES.brigette} title="Guarde os times que venceram com você" actions={<Button variant="accent" onPress={create}>Novo save</Button>}>
        Crie um save para cada jornada (o mesmo jogo pode aparecer várias vezes). Depois envie os arquivos dos Pokémon (.pk1 a .pk9, .pb7, .pb8, .pa8, .pa9) ou preencha à mão. Os arquivos são lidos só neste aparelho.
      </GuideCard>}
      {saves.length > 0 && !shown.length && <EmptyState title="Nenhum save" onClear={() => setQuery('')}>Nada corresponde à busca.</EmptyState>}
      <ul className="hall-saves">
        {shown.map((s) => {
          const game = hallGame(s.gameId);
          const trainer = [s.trainer, s.trainerId && `ID ${s.trainerId}`].filter(Boolean).join(' · ');
          const when = [s.fameDate && `Hall da Fama em ${day(s.fameDate)}`, s.playTime && `${s.playTime} de jogo`].filter(Boolean).join(' · ');
          return (
            <li key={s.id} className="hall-save" aria-labelledby={`hall-${s.id}`}>
              <div className="hall-head">
                {covers[game.id] && <img className="hall-cover" src={covers[game.id]} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                <div className={info}>
                  <h2 id={`hall-${s.id}`} className={h2}>{saveName(s)}</h2>
                  {trainer && <p className={small}>{trainer}</p>}
                  {when && <p className={muted}>{when}</p>}
                  {s.challenge && <div className={badges}><Badge variant="informative" size="S">{s.challenge}</Badge></div>}
                </div>
              </div>
              {s.notes && <p className={small}>{s.notes}</p>}
              {s.members.length > 0 ? (
                <ul className="hall-team">
                  {s.members.map((m) => (
                    <li key={m.id}>
                      <button type="button" className="hall-mon" data-mvp={m.mvp || undefined} onClick={() => setOpen({ kind: 'member', saveId: s.id, member: m, isNew: false })}>
                        <img src={spriteUrl(data.sprites, m.species)} alt="" width={72} height={72} loading="lazy" />
                        <strong className={small}>{m.nickname || speciesName(m.species)}{m.shiny && <span aria-label="shiny" role="img"> ★</span>}</strong>
                        <span className={muted}>{[speciesName(m.species), m.level !== undefined && `Lv. ${m.level}`].filter(Boolean).join(' · ')}</span>
                        {m.nature !== undefined && <span className={muted}>{NATURES[m.nature]}</span>}
                        {(m.mvp || m.role === 'key') && <span className={muted}>{[m.mvp && 'MVP', m.role === 'key' && 'Importante'].filter(Boolean).join(' · ')}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className={muted}>Nenhum Pokémon ainda.</p>}
              <div className={bar}>
                <FileTrigger allowsMultiple acceptedFileTypes={PK_ACCEPT} onSelect={(f) => { void upload(s, f); }}>
                  <Button variant="primary" aria-label={`Enviar arquivos para ${saveName(s)}`}>Enviar arquivos</Button>
                </FileTrigger>
                <Button variant="secondary" aria-label={`Adicionar Pokémon à mão em ${saveName(s)}`} onPress={() => setOpen({ kind: 'member', saveId: s.id, member: { ...newMember(uid(), now()), ot: s.trainer, trainerId: s.trainerId, secretId: s.secretId }, isNew: true })}>Adicionar à mão</Button>
                <Button variant="secondary" fillStyle="outline" aria-label={`Editar ${saveName(s)}`} onPress={() => setOpen({ kind: 'save', save: s, isNew: false })}>Editar save</Button>
              </div>
            </li>
          );
        })}
      </ul>
      <DialogContainer onDismiss={() => setOpen((o) => (o?.kind.startsWith('delete') ? o : null))}>
        {open?.kind === 'save' && <SaveDialog key={open.save.id} initial={open.save} isNew={open.isNew} onSave={(s) => { put(s); setOpen(null); }} onDelete={() => setOpen({ kind: 'delete-save', save: open.save })} />}
        {open?.kind === 'member' && (
          <MemberDialog
            key={open.member.id} initial={open.member} isNew={open.isNew} saveId={open.saveId} saves={sortSaves(saves, 'release', false).map((s) => ({ id: s.id, name: saveName(s) }))}
            species={species} moves={names.moves} abilities={names.abilities}
            onSave={(m, target) => {
              const from = saveOf(open.saveId);
              if (open.isNew) put({ ...from, members: [...from.members, m] });
              else if (target === from.id) put({ ...from, members: from.members.map((x) => (x.id === m.id ? m : x)) });
              else {
                put({ ...from, members: from.members.filter((x) => x.id !== m.id) });
                const to = saveOf(target);
                put({ ...to, members: [...to.members, m] });
              }
              setOpen(null);
            }}
            onShift={(by) => {
              const s = saveOf(open.saveId);
              const i = s.members.findIndex((x) => x.id === open.member.id);
              const members = [...s.members];
              const [item] = members.splice(i, 1);
              members.splice(Math.max(0, i + by), 0, item!);
              put({ ...s, members });
              setOpen(null);
            }}
            onDelete={() => setOpen({ kind: 'delete-member', saveId: open.saveId, member: open.member })}
          />
        )}
        {open?.kind === 'delete-save' && (
          <AlertDialog variant="destructive" title="Excluir save?" primaryActionLabel="Excluir" cancelLabel="Cancelar" onCancel={() => setOpen(null)} onPrimaryAction={() => { remove(open.save.id); setOpen(null); }}>
            {saveName(open.save)} e {open.save.members.length} Pokémon serão apagados do Hall da Fama. Não dá para desfazer.
          </AlertDialog>
        )}
        {open?.kind === 'delete-member' && (
          <AlertDialog variant="destructive" title="Remover Pokémon?" primaryActionLabel="Remover" cancelLabel="Cancelar" onCancel={() => setOpen(null)} onPrimaryAction={() => { const s = saveOf(open.saveId); put({ ...s, members: s.members.filter((x) => x.id !== open.member.id) }); setOpen(null); }}>
            {open.member.nickname || speciesName(open.member.species)} será removido de {saveName(saveOf(open.saveId))}.
          </AlertDialog>
        )}
      </DialogContainer>
    </div>
  );
}
