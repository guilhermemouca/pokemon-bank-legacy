import { useMemo } from 'react';
import { LinkButton } from '@react-spectrum/s2/LinkButton';
import { Link } from '@react-spectrum/s2/Link';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { useApp } from '../../app/context';
import { useProgressVersion } from '../../app/hooks';
import { originEntryHref } from '../../app/routes';
import { ToastQueue } from '../../app/toasts';
import { obtainedToday } from '../../app/today-count';
import { useBootstrap, useLayout } from '../../app/useCatalog';
import { isObtainedState } from '../../data/origins-view';
import type { BoxEntry } from '../../domain/boxes';
import { needsBank, pacePerDay, tallyOrigins } from '../../domain/dex-focus';
import { dexTarget } from '../../domain/dex-target';
import { BANK_DEADLINE } from '../../domain/special';
import { num } from '../../domain/text';
import { EditionIcon } from '../../ui/Edition';
import { spriteIdsOf } from '../../ui/Faces';
import { undoable } from '../../ui/undoable';
import { Sprite } from '../origin-dex/Sprite';
import { RouteTile } from '../../ui/Tile';
import { Card } from './Card';

/** Objetivos da Origin Living Dex com a origem que vale para cada um. */
function useDex() {
  const { store } = useApp();
  const version = useProgressVersion();
  const { data } = useBootstrap(true);
  const { layout } = useLayout(data);
  const entries = useMemo(() => (layout ? [...layout.entries.values()] : []), [layout]);
  return { store, version, data, layout, entries };
}

/** O que abrir agora: origens com mais faltantes, primeiro as que dependem do Bank, e o ritmo até ele fechar. */
export function NextGame() {
  const { store, version, layout, entries } = useDex();
  const view = useMemo(() => {
    const origin = new Map(entries.map((e: BoxEntry) => [e.key, store.get(e.key)?.desiredOriginId ?? dexTarget(e)]));
    const games = tallyOrigins(entries, (k) => origin.get(k) ?? null, (k) => !isObtainedState(store.stateOf(k))).filter((t) => t.missing > 0);
    const left = entries.filter((e) => {
      const g = store.get(e.key), s = g?.state ?? 'pending';
      return s !== 'transferred' && s !== 'registration_confirmed' && needsBank((isObtainedState(s) && g?.obtainedOriginId) || origin.get(e.key));
    }).length;
    return { games, left };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, store, version]);
  const today = obtainedToday(store);
  const pace = pacePerDay(view.left, Date.parse(BANK_DEADLINE) - Date.now());
  return <Card id="ov-games" title="Qual jogo abrir" tone="violet" icon="star" aside={today > 0 && `hoje: +${num(today)}`} foot={<LinkButton size="S" variant="secondary" href="#/origin-living-dex?focus=bank">{`Passam pelo Bank: ${num(view.left)}`}</LinkButton>}>
    {!layout ? <span role="status">Contando faltantes…</span> : !view.games.length ? <span>Nada faltando na Origin Living Dex.</span> : <>
      <ul className="ov-games-list">{view.games.slice(0, 4).map((g) => <li key={g.id}>
        <EditionIcon id={g.id} />
        <Link variant="secondary" href={`#/origin-living-dex?origin=${encodeURIComponent(g.id)}`}>{g.label}</Link>
        <b>{`${g.missing === 1 ? 'falta' : 'faltam'} ${num(g.missing)}`}</b>
        {g.bank && <em>passa pelo Bank</em>}
      </li>)}</ul>
      {pace !== null && <span><strong>{`${num(pace)} por dia`}</strong>{' até o Bank fechar: capturas e transferências que ainda passam por ele.'}</span>}
    </>}
  </Card>;
}

/** A caça do momento, para riscar sem abrir a Dex. */
export function HuntList() {
  const { store, version, data, layout, entries } = useDex();
  const planned = useMemo(() => entries.filter((e) => store.stateOf(e.key) === 'planned'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, store, version]);
  return <Card id="ov-hunt" title="Minha caça" tone="red" icon="ball" aside={planned.length > 0 && num(planned.length)} foot={<LinkButton size="S" variant="secondary" href={planned.length ? '#/origin-living-dex?state=planned' : '#/origin-living-dex?missing=all'}>{planned.length ? 'Ver a caça toda' : 'Escolher faltantes'}</LinkButton>}>
    {!layout || !data ? <span role="status">Carregando…</span>
      : !planned.length ? <div className="ov-empty"><RouteTile id="origin-living-dex" size="L" />Marque “Caçando” em um Pokémon e ele aparece aqui.</div>
      : <ul className="ov-hunt">{planned.slice(0, 5).map((e) => <li key={e.key}>
        <Sprite sprites={data.sprites} ids={spriteIdsOf(data.sprites)} pokemonId={e.pokemonId} fallbackId={e.speciesId} size={40} female={e.kind === 'female'} formKey={e.formKey} />
        <Link variant="secondary" href={originEntryHref(e.key)}>{e.label}</Link>
        <Checkbox isSelected={false} aria-label={`Peguei ${e.label}`} onChange={() => {
          const r = store.setState(e.key, 'obtained');
          if (!r.ok) ToastQueue.negative(`Não foi possível salvar: ${r.errors.join('; ')}`);
          else undoable(store, `${e.label} obtido.`);
        }}>Peguei</Checkbox>
      </li>)}</ul>}
  </Card>;
}
