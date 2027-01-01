import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from '@react-spectrum/s2/Link';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { loadAbilities, loadMoves } from '../data/catalog';
import { abilitySlug } from '../domain/abilitydex';
import { findItems, type FinderItem } from '../domain/finder';
import { titleCase } from '../domain/text';
import { moveSlug } from '../progress/registry-store';
import { Sprite } from '../modules/origin-dex/Sprite';
import { spriteIdsOf } from '../ui/Faces';
import { RouteTile } from '../ui/Tile';
import { findModules, settingDestination } from './quick-nav';
import { ROUTES, hrefFor, originEntryHref, type RouteDef, type RouteId } from './routes';
import { useBootstrap } from './useCatalog';

interface Props {
  routes: RouteDef[]; current: RouteId; pins: RouteId[]; recent: RouteId[]; narrow: boolean; close: () => void;
  query: string; setQuery: (q: string) => void;
}
interface Hit { href: string; name: string; note?: string; art: ReactNode; lang?: string }

/** Nomes de movimentos e habilidades, lidos na primeira busca. */
function useNames(enabled: boolean) {
  const [names, setNames] = useState<{ moves: FinderItem[]; abilities: FinderItem[] } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void Promise.all([loadMoves(), loadAbilities()]).then(([m, a]) => {
      if (alive) setNames({
        moves: m.rows.map((r) => ({ key: moveSlug(r[1]), name: r[2] ?? titleCase(r[1]) })),
        abilities: a.rows.map((r) => ({ key: abilitySlug(r[1]), name: r[2] ?? titleCase(r[1]) })),
      });
    }, () => undefined); // sem os nomes, a busca de telas continua
    return () => { alive = false; };
  }, [enabled]);
  return names;
}

/** Acesso rápido: telas, Pokémon, movimentos e habilidades em um campo só. */
export default function Finder({ routes, current, pins, recent, narrow, close, query, setQuery }: Props) {
  const text = query.trim();
  const { data } = useBootstrap(!!text);
  const names = useNames(!!text);
  const destination = settingDestination(query);
  const go = (href: string) => {
    close();
    if (destination && href === window.location.hash) window.dispatchEvent(new Event('pbl-setting-focus'));
  };
  const screen = (id: RouteId): Hit => {
    const item = ROUTES.find((r) => r.id === id)!;
    const target = id === 'settings' ? destination : undefined;
    return { href: target?.href ?? hrefFor(item), name: item.title + (target ? ' · ' + target.label : ''), art: <RouteTile id={id} size="S" /> };
  };
  const species = !data ? [] : findItems(data.species.map((s) => ({ key: s.identifier, name: s.name, dex: s.id })), text, 5);
  const groups: [string, Hit[]][] = !text ? [] : [
    ['Telas', findModules(routes, query).map((r) => screen(r.id))],
    ['Pokémon', species.map((s) => ({ href: originEntryHref(s.key), name: s.name, note: '#' + String(s.dex).padStart(4, '0'), art: <Sprite sprites={data!.sprites} ids={spriteIdsOf(data!.sprites)} pokemonId={s.dex!} size={40} /> }))],
    ['Movimentos', names ? findItems(names.moves, text, 4).map((m) => ({ href: `#/move-dex?open=${encodeURIComponent(m.key)}`, name: m.name, lang: 'en', art: <RouteTile id="move-dex" size="S" /> })) : []],
    ['Habilidades', names ? findItems(names.abilities, text, 4).map((a) => ({ href: `#/ability-dex?open=${encodeURIComponent(a.key)}`, name: a.name, lang: 'en', art: <RouteTile id="ability-dex" size="S" /> })) : []],
  ];
  const found = groups.flatMap(([, hits]) => hits);
  const loading = !!text && !found.length && (!data || !names);
  const row = (hit: Hit, note = hit.note) => <Link key={hit.href} isStandalone isQuiet variant="secondary" href={hit.href} onPress={() => go(hit.href)}>
    <span className="quick-link">{hit.art}<span lang={hit.lang}>{hit.name}</span>
      {note && <small className={style({ marginStart: 'auto', font: 'detail-sm', color: 'neutral-subdued' })}>{note}</small>}
    </span>
  </Link>;
  const list = (ids: RouteId[], mark = false) => ids.map((id) => row(screen(id), id === current ? 'Você está aqui' : mark && recent.includes(id) ? 'Recente' : undefined));
  const recentOnly = recent.filter((id) => !pins.includes(id));
  /** Setas percorrem o campo e os resultados; Enter segue o link em foco. */
  const onKeyDown = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
    const stops = [...ev.currentTarget.querySelectorAll<HTMLElement>('input, a')];
    const next = stops[stops.indexOf(document.activeElement as HTMLElement) + (ev.key === 'ArrowDown' ? 1 : -1)];
    if (next) { ev.preventDefault(); next.focus(); }
  };
  return <div onKeyDown={onKeyDown} className={'quick-finder ' + style({ font: 'body-sm', color: 'neutral' })}>
    <SearchField aria-label="Buscar telas, Pokémon, movimentos e habilidades" placeholder="Tela, Pokémon, movimento…" autoFocus={!narrow} value={query}
      styles={style({ width: 'full', minWidth: 0 })} onChange={setQuery}
      onSubmit={() => { const hit = found[0]; if (hit) { go(hit.href); window.location.hash = hit.href; } }} />
    {text ? <>
      <span role="status">{loading ? 'Buscando…' : found.length ? found.length === 1 ? '1 resultado' : found.length + ' resultados' : 'Nada encontrado. Tente outro nome ou número.'}</span>
      {groups.map(([title, hits]) => hits.length > 0 && <div key={title} role="group" aria-label={title} className="quick-group"><strong aria-hidden="true">{title}</strong>{hits.map((h) => row(h))}</div>)}
    </> : !narrow && <>
      <strong>Atalhos</strong>{list(pins, true)}
      {recentOnly.length > 0 && <><strong>Recentes</strong>{list(recentOnly)}</>}
      <strong>Outras telas</strong>
      {list(routes.filter((r) => !pins.includes(r.id) && !recent.includes(r.id)).map((r) => r.id))}
    </>}
  </div>;
}
