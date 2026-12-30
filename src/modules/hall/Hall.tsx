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
import { Link } from '@react-spectrum/s2/Link';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import Archive from '@react-spectrum/s2/icons/Archive';
import Apps from '@react-spectrum/s2/icons/Apps';
import Collection from '@react-spectrum/s2/icons/Collection';
import Star from '@react-spectrum/s2/icons/Star';
import { Tile } from '../../ui/Tile';
import { Faces } from '../../ui/Faces';
import type { Tone } from '../../app/icons';
import { EmptyState } from '../../ui/Collection';
import { plural } from '../../domain/text';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { Loading } from '../../app/App';
import { GUIDES } from '../../domain/assistant';
import { GuideCard, PageTitle } from '../../ui/Assistant';
import { useApp } from '../../app/context';
import { ToastQueue, undoToast } from '../../app/toasts';
import { useBootstrap } from '../../app/useCatalog';
import { loadAbilities, loadMoves, loadSpeciesDetail, spriteUrl } from '../../data/catalog';
import {
  HALL_SORTS, filterSaves, gameOfVersion, hallGame, hallStats, memberFromPk, memberSpot, moveMember, newMember, newSave, sortSaves, type HallMember, type HallSave, type HallSort,
} from '../../domain/hall';
import { profileOf, suggestTrainer, withTrainer } from '../../domain/hall-trainer';
import { trainerPortrait } from '../../domain/trainer-art';
import { NATURES, PK_ACCEPT, parsePk, type PkData } from '../../domain/pkfile';
import { placeNear, type DropSpot } from '../../domain/reorder';
import { fileDrop } from '../../ui/file-drop';
import { covers } from '../../ui/gameArt';
import { SortHandle, useSortable } from '../../ui/sortable';
import { MemberDialog, SaveDialog, type Named } from './dialogs';
import { useHall, useHallView } from './useHall';
import './hall.css';

/** Pokébola vazia: um lugar no time ainda por preencher. */
const Slots = ({ n }: { n: number }) => <span className="hall-slots" aria-hidden="true">{Array.from({ length: n }, (_, i) => <svg key={i} viewBox="0 0 32 32" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="16" cy="16" r="13" /><path d="M3 16h8M21 16h8" /><circle cx="16" cy="16" r="5" /></svg>)}</span>;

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
const saveName = (s: HallSave) => [hallGame(s.gameId).name, s.title].filter(Boolean).join(' · ');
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
  const { db, dbProblem, profiles: { profiles } } = useApp();
  const { data, error } = useBootstrap();
  const { saves, put, remove } = useHall(db);
  const { view, setView } = useHallView(db);
  const latest = useRef(saves);
  useEffect(() => { latest.current = saves; }, [saves]);
  const [names, setNames] = useState<{ moves: Named[]; abilities: Named[] } | null>(null);
  const [namesError, setNamesError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Open | null>(null);
  const searchField = useRef<TextFieldRef>(null);
  useCollectionShortcuts({ search: () => searchField.current?.focus() });

  const saveSort = useSortable('hall-save', (id, to) => {
    const all = saves && view ? sortSaves(saves, view.sort, view.reverse, view.ids) : [];
    const save = all.find((s) => s.id === id);
    if (!save) return;
    if (view!.sort !== 'manual') ToastQueue.info('A ordem dos saves agora é manual.');
    setView({ sort: 'manual', reverse: false, ids: placeNear(all, save, to).map((s) => s.id) });
  });
  const memberSort = useSortable('hall-member', moveTo, { across: true });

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
  const shown = useMemo(() => (view ? sortSaves(filterSaves((saves ?? []).map((s) => withTrainer(s, profiles)), query, speciesName), view.sort, view.reverse, view.ids) : []), [saves, profiles, query, speciesName, view]);

  if (error || namesError) return <InlineAlert variant="negative"><AlertHeading>Não foi possível carregar o Hall da Fama</AlertHeading><AlertContent>{error ?? namesError}</AlertContent></InlineAlert>;
  if (!data || !names || !saves || !view) return <Loading />;
  const stats = hallStats(saves);
  const create = () => setOpen({ kind: 'save', isNew: true, save: suggestTrainer(newSave(uid(), now()), profiles) });

  /** Entre saves, a mudança é avisada e pode ser desfeita; dentro do mesmo, basta arrastar de volta. */
  function moveTo(id: string, to: DropSpot) {
    const before = latest.current ?? [];
    const back = memberSpot(before, id);
    const changed = moveMember(before, id, to);
    changed.forEach(put);
    if (!back || changed.length < 2) return;
    const m = changed[0]!.members.find((x) => x.id === id)!;
    undoToast(`${m.nickname || speciesName(m.species)} foi para ${saveName(changed[0]!)}.`, () => moveMember(latest.current ?? [], id, back).forEach(put));
  }

  async function upload(save: HallSave, files: File[]) {
    if (!files.length) return;
    const added: HallMember[] = [];
    const errors: string[] = [];
    const other = new Set<string>();
    let owner: HallMember | undefined;
    for (const file of files) {
      const buffer = await file.slice(0, 512).arrayBuffer().catch(() => null);
      if (!buffer) { errors.push(`${file.name}: não foi possível ler o arquivo.`); continue; }
      const bytes = new Uint8Array(buffer);
      const r = parsePk(file.name, bytes);
      if (!r.ok) { errors.push(r.error); continue; }
      const member = memberFromPk(r.data, newMember(uid(), now()));
      member.abilityId = await abilityFor(r.data);
      member.file = { name: file.name, data: btoa(String.fromCharCode(...bytes)) };
      added.push(member);
      const game = gameOfVersion(r.data.version);
      if (game && game.id !== save.gameId) other.add(game.name);
      // Primeiro arquivo do próprio jogo do save completa o treinador ainda vazio.
      if (game?.id === save.gameId) owner ??= member;
    }
    // O save pode ter mudado durante a leitura (outro envio, outra ordem).
    const current = latest.current?.find((s) => s.id === save.id);
    if (added.length && current) {
      const trainer = owner && !current.trainer && !current.trainerId ? { trainer: owner.ot, trainerId: owner.trainerId, secretId: owner.secretId } : {};
      put({ ...current, ...trainer, members: [...current.members, ...added] });
      ToastQueue.positive(added.length === 1 ? '1 Pokémon adicionado. Confira os dados preenchidos.' : `${added.length} Pokémon adicionados. Confira os dados preenchidos.`);
    }
    if (other.size) ToastQueue.info(`Há arquivo com origem em ${[...other].join(', ')}, diferente de ${hallGame(save.gameId).name}.`);
    for (const e of errors.slice(0, 3)) ToastQueue.negative(e);
  }

  const saveOf = (id: string) => saves.find((s) => s.id === id)!;

  return (
    <div className={page}>
      <PageTitle>Hall da Fama</PageTitle>
      {dbProblem && <InlineAlert variant="notice"><AlertHeading>Sem armazenamento</AlertHeading><AlertContent>O que for adicionado aqui não será salvo.</AlertContent></InlineAlert>}
      {saves.length > 0 && (
        <dl className="hall-stats">
          {([['Saves', stats.saves, 'magenta', Archive], ['Pokémon', stats.members, 'red', Apps], ['Espécies', stats.species, 'turquoise', Collection], ['Shiny', stats.shiny, 'yellow', Star]] as [string, number, Tone, typeof Star][]).map(([label, value, tone, Icon]) =>
            <div key={label}><Tile tone={tone}><Icon /></Tile><dt>{label}</dt><dd>{value}</dd></div>)}
          {stats.favorite && <div><Faces sprites={data.sprites} faces={[{ id: stats.favorite.species }]} /><dt>Mais presente</dt><dd>{speciesName(stats.favorite.species)} <small>({plural(stats.favorite.times, 'save', 'saves')})</small></dd></div>}
        </dl>
      )}
      {saves.length > 0 && <div className={bar}>
        <Button variant="accent" onPress={create}>Novo save</Button>
          <SearchField ref={searchField} aria-label="Pesquisar saves" placeholder={searchHint('Pokémon, jogo ou save')} value={query} onChange={setQuery} />
          <Picker aria-label="Ordenar por" items={HALL_SORTS} selectedKey={view.sort} onSelectionChange={(k) => setView({ ...view, sort: k as HallSort })}>
            {(o: (typeof HALL_SORTS)[number]) => <PickerItem id={o.id}>{`Ordem: ${o.name[0]!.toLowerCase()}${o.name.slice(1)}`}</PickerItem>}
          </Picker>
          <ToggleButton isSelected={view.reverse} onChange={(reverse) => setView({ ...view, reverse })}>Inverter ordem</ToggleButton>
      </div>}
      {!saves.length && <GuideCard extra={<Slots n={6} />} guide={GUIDES.brigette} title="Guarde os times que venceram com você" actions={<Button variant="accent" onPress={create}>Novo save</Button>}>
        Crie um save para cada jornada (o mesmo jogo pode aparecer várias vezes). Depois envie os arquivos dos Pokémon (.pk1 a .pk9, .pb7, .pb8, .pa8, .pa9) ou preencha à mão. Os arquivos são lidos só neste aparelho.
      </GuideCard>}
      {saves.length > 0 && !shown.length && <EmptyState title="Nenhum save" onClear={() => setQuery('')}>Nada corresponde à busca.</EmptyState>}
      {shown.length > 0 && <p className={muted}><span className="for-mouse">Arraste um Pokémon para mudar a ordem ou levá-lo a outro save. Arquivos do computador podem ser soltos direto no save.</span><span className="for-touch">Segure e arraste um Pokémon para mudar a ordem ou levá-lo a outro save.</span></p>}
      {saveSort.live}{memberSort.live}
      <ul className="hall-saves" {...saveSort.list('saves')}>
        {shown.map((s) => {
          const game = hallGame(s.gameId);
          const profile = profileOf(s, profiles), portrait = profile && trainerPortrait(profile);
          const trainer = [!profile && s.trainer, s.trainerId && `ID ${s.trainerId}`].filter(Boolean).join(' · ');
          const when = [s.fameDate && `Hall da Fama em ${day(s.fameDate)}`, s.playTime && `${s.playTime} de jogo`].filter(Boolean).join(' · ');
          return (
            <li key={s.id} className="hall-save" aria-labelledby={`hall-${s.id}`} {...saveSort.item(s.id)} {...memberSort.list(s.id)} {...fileDrop((files) => { void upload(s, files); })}>
              <div className="hall-head">
                {covers[game.id] && <img className="hall-cover" src={covers[game.id]} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                <div className={info}>
                  <h2 id={`hall-${s.id}`} className={h2}>{saveName(s)}</h2>
                  {(profile || trainer) && <p className={small}>
                    {portrait && <img className="hall-trainer" src={portrait} alt="" width={32} height={32} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                    {profile && <Link href="#/profile" aria-label={`${s.trainer}, abrir no Perfil`}>{s.trainer}</Link>}{profile && trainer && ' · '}{trainer}
                  </p>}
                  {when && <p className={muted}>{when}</p>}
                  {s.challenge && <div className={badges}><Badge variant="informative" size="S">{s.challenge}</Badge></div>}
                </div>
                {shown.length > 1 && <SortHandle sort={saveSort} label={saveName(s)} />}
              </div>
              {s.notes && <p className={small}>{s.notes}</p>}
              {s.members.length > 0 ? (
                <ul className="hall-team">
                  {s.members.map((m) => (
                    <li key={m.id} {...memberSort.item(m.id)}>
                      <button type="button" {...memberSort.grip(m.nickname || speciesName(m.species))} className="hall-mon" data-mvp={m.mvp || undefined} onClick={() => setOpen({ kind: 'member', saveId: s.id, member: m, isNew: false })}>
                        <img src={spriteUrl(data.sprites, m.species)} alt="" width={72} height={72} loading="lazy" />
                        <strong className={small}>{m.nickname || speciesName(m.species)}{m.shiny && <span aria-label="shiny" role="img"> ★</span>}</strong>
                        <span className={muted}>{[speciesName(m.species), m.level !== undefined && `Lv. ${m.level}`].filter(Boolean).join(' · ')}</span>
                        {m.nature !== undefined && <span className={muted}>{NATURES[m.nature]}</span>}
                        {(m.mvp || m.role === 'key') && <span className={muted}>{[m.mvp && 'MVP', m.role === 'key' && 'Importante'].filter(Boolean).join(' · ')}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <><Slots n={6} /><p className={muted}>Nenhum Pokémon ainda.<span className="for-mouse"> Solte os arquivos aqui ou use os botões.</span></p></>}
              <div className={bar}>
                <FileTrigger allowsMultiple acceptedFileTypes={PK_ACCEPT} onSelect={(f) => { void upload(s, Array.from(f ?? [])); }}>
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
        {open?.kind === 'save' && <SaveDialog key={open.save.id} profiles={profiles} initial={open.save} isNew={open.isNew} onSave={(s) => { put(s); setOpen(null); }}
          onShift={shown.length > 1 ? (by) => { const near = shown[shown.findIndex((s) => s.id === open.save.id) + by]; if (near) saveSort.move(open.save.id, { list: 'saves', near: near.id, after: by > 0 }); setOpen(null); } : undefined}
          onDelete={() => setOpen({ kind: 'delete-save', save: open.save })} />}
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
