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
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import Checkmark from '@react-spectrum/s2/icons/Checkmark';
import { useApp } from './context';
import { useProgressVersion } from './hooks';
import { readRecentEntries } from './recent-entries';
import { ToastQueue } from './toasts';
import { useBoxLayout } from './useBoxLayout';
import { STATE_LABEL, isObtainedState } from '../data/origins-view';
import { boxProgress, primaryLocation } from '../domain/boxes';
import { undoable } from '../ui/undoable';
import { findModules, settingDestination } from './quick-nav';
import { ROUTES, hrefFor, originEntryHref, type RouteDef, type RouteId } from './routes';
import { useBootstrap, useLayout } from './useCatalog';

interface Props {
  routes: RouteDef[]; current: RouteId; pins: RouteId[]; recent: RouteId[]; narrow: boolean; close: () => void;
  query: string; setQuery: (q: string) => void;
}
interface Hit { /** Objetivo da Dex que pode ser marcado daqui. */ mark?: string; href: string; name: string; note?: string; art: ReactNode; lang?: string }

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
  const [recentKeys] = useState(readRecentEntries);
  const { store } = useApp();
  useProgressVersion();
  const { data } = useBootstrap(!!text || recentKeys.length > 0);
  const { layout: base } = useLayout(data);
  const { layout } = useBoxLayout(base);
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
  /** Estado e caixa de um objetivo da Dex: responde “já tenho?” sem abrir nada. */
  const pokemon = (key: string, name: string): Hit | null => {
    const e = layout?.entries.get(key);
    const dex = e?.speciesId ?? data?.species.find((s) => s.identifier === key)?.id;
    if (!data || !dex) return null;
    const box = layout && primaryLocation(layout, key)?.boxName;
    return { href: originEntryHref(key), name: e?.label ?? name, mark: e && !isObtainedState(store.stateOf(key)) ? key : undefined,
      note: [STATE_LABEL[store.stateOf(key)].replace('Registrado no HOME', 'No HOME').replace('Transferido ao HOME', 'No HOME').replace('Pendente', 'Falta').replace('Planejado', 'Caçando'), box].filter(Boolean).join(' · '),
      art: <Sprite sprites={data.sprites} ids={spriteIdsOf(data.sprites)} pokemonId={e?.pokemonId ?? dex} fallbackId={dex} size={40} female={e?.kind === 'female'} formKey={e?.formKey ?? ''} /> };
  };
  const boxes = !layout ? [] : findItems(layout.boxes.map((b) => ({ key: b.id, name: b.name })), /^\d+$/.test(text) ? '' : text, 4).map((b): Hit => {
    const box = layout.boxes.find((x) => x.id === b.key)!;
    const p = boxProgress(box, (k) => isObtainedState(store.stateOf(k)));
    return { href: `#/origin-living-dex?box=${encodeURIComponent(box.id)}`, name: box.name, note: p.done === p.total ? 'Completa' : `${p.done}/${p.total}`, art: <RouteTile id="origin-living-dex" size="S" /> };
  });
  const species = !data ? [] : findItems(data.species.map((s) => ({ key: s.identifier, name: s.name, dex: s.id })), text, 5);
  const groups: [string, Hit[]][] = !text ? [] : [
    ['Telas', findModules(routes, query).map((r) => screen(r.id))],
    ['Pokémon', species.flatMap((s) => pokemon(s.key, s.name) ?? [])],
    ['Caixas', boxes],
    ['Movimentos', names ? findItems(names.moves, text, 4).map((m) => ({ href: `#/move-dex?open=${encodeURIComponent(m.key)}`, name: m.name, lang: 'en', art: <RouteTile id="move-dex" size="S" /> })) : []],
    ['Habilidades', names ? findItems(names.abilities, text, 4).map((a) => ({ href: `#/ability-dex?open=${encodeURIComponent(a.key)}`, name: a.name, lang: 'en', art: <RouteTile id="ability-dex" size="S" /> })) : []],
  ];
  const found = groups.flatMap(([, hits]) => hits);
  const loading = !!text && !found.length && (!data || !names);
  const got = (hit: Hit) => {
    const r = store.setState(hit.mark!, 'obtained');
    if (!r.ok) ToastQueue.negative(`Não foi possível salvar: ${r.errors.join('; ')}`);
    else undoable(store, `${hit.name} obtido.`);
  };
  const row = (hit: Hit, note = hit.note) => hit.mark ? <div key={hit.href} className="quick-mark">{line(hit, note)}<ActionButton size="S" aria-label={`Marcar ${hit.name} como obtido`} onPress={() => got(hit)}><Checkmark /></ActionButton></div> : line(hit, note);
  const line = (hit: Hit, note?: string) => <Link key={hit.href} isStandalone isQuiet variant="secondary" href={hit.href} onPress={() => go(hit.href)}>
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
    </> : <>
      {layout && recentKeys.length > 0 && <div role="group" aria-label="Fichas recentes" className="quick-group"><strong aria-hidden="true">Fichas recentes</strong>{recentKeys.flatMap((k) => (layout.entries.has(k) ? pokemon(k, k) ?? [] : [])).slice(0, narrow ? 3 : 6).map((h) => row(h))}</div>}
      {!narrow && <>
      <strong>Atalhos</strong>{list(pins, true)}
      {recentOnly.length > 0 && <><strong>Recentes</strong>{list(recentOnly)}</>}
      <strong>Outras telas</strong>
      {list(routes.filter((r) => !pins.includes(r.id) && !recent.includes(r.id)).map((r) => r.id))}
      </>}
    </>}
  </div>;
}
