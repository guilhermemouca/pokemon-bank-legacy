import type { ReactNode } from 'react';
import { ActionButton, Text } from '@react-spectrum/s2/ActionButton';
import { Link } from '@react-spectrum/s2/Link';
import Location from '@react-spectrum/s2/icons/Location';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import type { Bootstrap } from '../../data/catalog';
import { isObtainedState, prettify } from '../../data/origins-view';
import type { BoxEntry, BoxLayout } from '../../domain/boxes';
import { primaryLocation } from '../../domain/boxes';
import { placeName } from '../../domain/condition-text';
import type { GuideEntry } from '../../domain/guide';
import type { Member } from '../../domain/families';
import { placesByGame, preferEvolution, type Place } from '../../domain/hunt-plan';
import { BANK_DEADLINE } from '../../domain/special';
import { plural } from '../../domain/text';
import type { ProgressStore } from '../../progress/store';
import { EditionIcon } from '../../ui/Edition';
import { Chance, Method } from '../../ui/Encounter';
import { Sprite } from './Sprite';
import { useNearby, type Source } from './hunt-data';

const small = style({ font: 'body-sm', margin: 0 });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const h3 = style({ font: 'heading-sm', margin: 0 });
const level = (p: Place) => (p.max <= 0 ? '' : p.min === p.max ? `Nv. ${p.min}` : `Nv. ${p.min}–${p.max}`);
const SEX_NEED = { male: 'Precisa ser macho ♂.', female: 'Precisa ser fêmea ♀.', any: '', none: '' };

/** Lugar, jogo, método, nível e chance em uma linha que quebra bem em telas estreitas. */
function PlaceLine({ place: p, label, hideChance, game = true }: { place: Place; label: (o: string) => string; hideChance: boolean; game?: boolean }) {
  return <span className="hunt-line">
    {game && <span className="hunt-game"><EditionIcon id={p.game} name={label(p.game)} />{label(p.game)}</span>}
    <Method method={p.method} />{level(p) && <span>{level(p)}</span>}{!hideChance && <Chance value={p.chance} />}{p.conditions && <span>{p.conditions}</span>}
  </span>;
}

export interface RouteNode { id: string; name: string }
/** O caminho até o HOME, com o Bank em destaque e os dias que restam. */
export function RouteLine({ route }: { route: RouteNode[] }) {
  const days = Math.floor((Date.parse(BANK_DEADLINE) - Date.now()) / 86_400_000);
  return <span className="hunt-route">{route.map((r, i) => {
    const bank = /bank/i.test(r.id);
    return <span key={r.id + i} data-bank={bank || undefined}>{r.name}{bank && days > 0 ? ` (${plural(days, 'dia', 'dias')})` : ''}</span>;
  })}</span>;
}

interface Props {
  entry: BoxEntry; sources: Source[] | null; evolutions: ReadonlyMap<string, string[]> | null; member: Member | undefined;
  layout: BoxLayout; store: ProgressStore; bootstrap: Bootstrap; spriteIds: ReadonlySet<number>; label: (o: string) => string;
  /** Jogos e serviços entre a captura e o HOME, na ordem da rota; `null` quando não há regra conhecida. */
  routeOf: (from: GuideEntry | undefined) => RouteNode[] | null;
  trainer: string | undefined; notes: ReactNode; fallback: ReactNode;
  onSelect: (key: string) => void; onArea: (game: string, slug: string | undefined, place: string) => void;
}

/** A resposta curta: o que fazer, em que jogo, em que lugar e por onde levar. Os dados completos ficam no guia. */
export function HuntCard({ entry, sources, evolutions, member, layout, store, bootstrap, spriteIds, label, routeOf, trainer, notes, fallback, onSelect, onArea }: Props) {
  const own = sources?.[0];
  const best = own?.places[0];
  const parents = sources?.slice(1) ?? [];
  const parent = parents[0]?.entry;
  /** A pré-evolução mais próxima com lugar conhecido: é ela que se pega quando a anterior também só existe por evolução. */
  const start = parents.find((s) => s.places.length || s.fixed.length) ?? parents[0];
  const evolveFirst = preferEvolution(best, !!parent);
  const target = evolveFirst ? start?.places[0] : best;
  const nearby = useNearby(target, entry.key, layout, store, bootstrap.core);
  const hideChance = (e: BoxEntry) => e.kind === 'female';
  const needed = member ? SEX_NEED[member.sex] : '';
  const route = routeOf(target?.spot.entry ?? (evolveFirst ? start?.fixed[0] : own?.fixed[0])?.entry);

  const capture = (source: Source, title: string) => {
    const p = source.places[0];
    const gift = source.fixed[0];
    if (p) return <><strong>{title} em {p.place}</strong><PlaceLine place={p} label={label} hideChance={hideChance(source.entry)} /></>;
    if (gift) return <><strong>{title} em {placeName(gift.line.location, gift.line.area)}</strong><span className="hunt-line"><span className="hunt-game"><EditionIcon id={gift.entry.start} name={label(gift.entry.start)} />{label(gift.entry.start)}</span><span>{{ 'Gift': 'Presente', 'Gift Egg': 'Ovo de presente', 'Npc Trade': 'Troca no jogo', 'Only One': 'Encontro único' }[gift.line.method] ?? prettify(gift.line.method)}</span></span></>;
    return null;
  };
  const chain = parents.length ? [...parents.slice(0, parents.indexOf(start!) + 1)].reverse() : [];
  const evolveSteps = parent && start ? [
    <li key="from">
      {(() => {
        const where = primaryLocation(layout, start.entry.key);
        const have = isObtainedState(store.stateOf(start.entry.key));
        return <>{capture(start, `Pegue ${have ? 'outro ' : ''}${start.entry.label}`) ?? <strong>{`Consiga ${have ? 'outro ' : ''}${start.entry.label}`}</strong>}
          {needed && <span className={small}>{needed}</span>}
          <span className={small}>{have ? `O seu está em ${where?.boxName ?? 'uma caixa'}. Use outro exemplar para não esvaziar a posição.` : 'Ele também falta na sua coleção: pegue dois.'} <Link onPress={() => onSelect(start.entry.key)}>{`Abrir ${start.entry.label}`}</Link></span>
        </>;
      })()}
    </li>,
    ...[...chain.slice(1).map((s) => s.entry), entry].map((to) => <li key={to.key}>
      <strong>{`Evolua para ${to.label}`}</strong>
      <span className={small}>{evolutions === null ? 'Lendo o requisito…' : (() => {
        const list = evolutions.get(to.key) ?? [];
        return list.length ? list.slice(0, 2).join(' ou ') + (list.length > 2 ? ` (mais ${list.length - 2} no guia)` : '') : 'Requisito não informado nos dados';
      })()}</span>
    </li>),
  ] : [];
  const captured = own && capture(own, best && entry.kind === 'species' ? 'Capture' : 'Pegue');
  const steps = evolveFirst ? evolveSteps : captured ? [<li key="catch">{captured}{needed && <span className={small}>{needed}</span>}</li>] : [];
  const other = evolveFirst ? captured : parent && captured
    ? <span className={small}>Ou evolua <Link onPress={() => onSelect(parent.key)}>{parent.label}</Link>{evolutions?.get(entry.key)?.length ? `, ${evolutions.get(entry.key)![0]}` : ''}{isObtainedState(store.stateOf(parent.key)) ? ' (o seu já ocupa a posição dele: use outro exemplar)' : ''}.</span> : null;
  /** Só a captura direta deste Pokémon; a da pré-evolução já está no primeiro passo. */
  const groups = own ? placesByGame(own.places) : [];

  return <>
    <section aria-labelledby="dp-how" className="hunt-card">
      <h3 id="dp-how" className={h3}>Como pegar</h3>
      {!sources ? <span role="status" className={muted}>Procurando o melhor lugar…</span> : <>
        {steps.length > 0 && <ol className="hunt-list">
          {steps}
          {route && route.length > 1 && <li>
            <strong>Leve ao HOME</strong>
            <RouteLine route={route} />
          </li>}
        </ol>}
        {steps.length > 0 && !route && <span className={small}>Este catálogo não tem uma regra para levar ao HOME a partir daqui.</span>}
        {evolveFirst && other ? <div className="hunt-or"><strong>Ou direto:</strong>{other}</div> : other}
        {notes}
        {!steps.length && !notes && fallback}
        {sources.some((s) => s.failed) && <span role="alert" className={small}>Não foi possível ler todos os encontros. Confira a conexão.</span>}
        {trainer && steps.length > 0 && <span className={muted}>{`OT neste jogo: ${trainer}`}</span>}
      </>}
    </section>
    {groups.length > 0 && (groups.length > 1 || groups[0]!.places.length > 1) && <section aria-labelledby="dp-where" className="hunt-card">
      <h3 id="dp-where" className={h3}>Onde aparece</h3>
      {groups.slice(0, 4).map((g) => <div key={g.games[0]} className="hunt-where-game">
        <strong className="hunt-games">{g.games.map((id) => <span key={id} className="hunt-game"><EditionIcon id={id} name={label(id)} />{label(id)}</span>)}</strong>
        <ul>{g.places.slice(0, 3).map((p) => <li key={p.id}>
          <button type="button" onClick={() => onArea(p.game, p.slug, p.place)} title={`Ver ${p.place} em Por área`}>{p.place}</button>
          <PlaceLine place={p} label={label} hideChance={hideChance(entry)} game={false} />
        </li>)}</ul>
      </div>)}
      {(groups.length > 4 || groups.some((g) => g.places.length > 3)) && <span className={muted}>{`${plural(own!.places.length, 'lugar', 'lugares')} no total. A lista inteira está em “Guia completo”.`}</span>}
    </section>}
    {target && nearby && nearby.length > 0 && <section aria-labelledby="dp-near" className="hunt-card">
      <h3 id="dp-near" className={h3}>Aproveite a viagem</h3>
      <span className={small}>{`Também ${nearby.length === 1 ? 'falta' : 'faltam'} em ${target.place}, ${label(target.game)}:`}</span>
      <div className="hunt-near">{nearby.slice(0, 8).map((e) => <button type="button" key={e.key} onClick={() => onSelect(e.key)}>
        <Sprite sprites={bootstrap.sprites} ids={spriteIds} pokemonId={e.pokemonId} fallbackId={e.speciesId} size={48} female={e.kind === 'female'} formKey={e.formKey} /><span>{e.label}</span>
      </button>)}</div>
      <ActionButton size="S" onPress={() => onArea(target.game, target.slug, target.place)}><Location /><Text>{`Ver ${nearby.length > 8 ? `os ${nearby.length} de ${target.place}` : target.place}`}</Text></ActionButton>
    </section>}
  </>;
}
