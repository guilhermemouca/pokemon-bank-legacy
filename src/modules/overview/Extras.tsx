import { useEffect, useState, type ReactNode } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Badge } from '@react-spectrum/s2/Badge';
import { LinkButton } from '@react-spectrum/s2/LinkButton';
import Calendar from '@react-spectrum/s2/icons/Calendar';
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import { useBootstrap } from '../../app/useCatalog';
import { Faces } from '../../ui/Faces';
import { EditionIcon } from '../../ui/Edition';
import { RouteTile, Tile } from '../../ui/Tile';
import { originEntryHref } from '../../app/routes';
import type { Bootstrap } from '../../data/catalog';
import { STATE_LABEL, isObtainedState } from '../../data/origins-view';
import { dailyIndex, eventsOfDay, forecast, PLACES, ribbonOfDay, SKY_LABEL, WEEKDAYS, type PlaceId, type Sky } from '../../domain/game-calendar';
import { hallGame, sortSaves } from '../../domain/hall';
import type { ProgressStore } from '../../progress/store';
import { useApp } from '../../app/context';
import { useHall } from '../hall/useHall';
import { Sprite } from '../origin-dex/Sprite';
import { Card, Icon } from './Card';
import { useRotation } from './rotate';

export interface Art { sprites: Bootstrap['sprites']; ids: ReadonlySet<number> }

/** Data do aparelho, atualizada a cada minuto (vira o dia sem recarregar). */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(t); }, []);
  return now;
}

const RIBBON_COLOR = ['#d99a00', '#2f7fd1', '#c9a400', '#5a63c9', '#d9669b', '#2f9a62', '#7a56c4'];
/** Roseta com uma cor para cada dia da semana. */
const Rosette = ({ color }: { color: string }) => <svg viewBox="0 0 64 64" width="60" height="60" aria-hidden="true">
  <path fill={color} d="m22 34-9 25 12-4 7 8 5-24ZM42 34l9 25-12-4-7 8-5-24Z" opacity=".8" />
  <path fill={color} d="m32 2 6 5 8-1 3 7 7 4-1 8 4 7-6 5-1 8-8 2-5 6-7-4-7 4-5-6-8-2-1-8-6-5 4-7-1-8 7-4 3-7 8 1Z" />
  <circle cx="32" cy="28" r="14" fill="#fff" /><path fill={color} d="m32 18 3 6.5 7 .8-5.2 4.8 1.4 7L32 33.6l-6.2 3.5 1.4-7-5.2-4.8 7-.8Z" />
</svg>;
const Games = ({ ids }: { ids: string[] }) => <span className="ov-games">{ids.map((id) => <EditionIcon key={id} id={`version:${id}`} />)}</span>;

export function Today() {
  const now = useNow();
  const day = now.getDay(), ribbon = ribbonOfDay(day), events = eventsOfDay(day);
  const [index, setIndex] = useState(0);
  const { data } = useBootstrap();
  const rotation = useRotation(() => setIndex((i) => i + 1), 5000);
  const event = events[index % events.length];
  return (
    <Card id="ov-today" title="Hoje nos jogos" tone="violet" icon="ribbon" aside={<>{`${WEEKDAYS[day]!.slice(0, 3)} ${now.getDate()}`}{events.length > 1 && rotation.button}</>}>
      <div className="ov-today" {...rotation.hold}>
        <div><Rosette color={RIBBON_COLOR[day]!} /><p><b>{ribbon.name}</b><span>Julia, Sunyshore <em>DPPt · BDSP</em></span><span>{ribbon.johto} <em>HGSS</em></span></p><Games ids={['platinum', 'brilliant-diamond', 'heartgold']} /></div>
        {event && <div>
          {event.sprite && data ? <Faces sprites={data.sprites} faces={[{ id: event.sprite }]} size={56} /> : <Tile tone="purple" size="L"><Calendar /></Tile>}
          <p aria-live={rotation.live}><b>{event.title}</b><span>{event.where} <em>HGSS</em></span></p><Games ids={['heartgold', 'soulsilver']} />
        </div>}
      </div>
    </Card>
  );
}

const SKY_ART: Record<Sky, ReactNode> = {
  clear: <><circle cx="12" cy="12" r="5" fill="#ffd54a" /><path stroke="#ffd54a" d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19" /></>,
  rain: <><path fill="#e8eef7" stroke="none" d="M7 15a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6 1.4A3.3 3.3 0 0 1 17 15Z" /><path stroke="#7fd0ff" d="m8 17.5-1 3M12.5 17.5l-1 3M17 17.5l-1 3" /></>,
  snow: <><path fill="#e8eef7" stroke="none" d="M7 14a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6 1.4A3.3 3.3 0 0 1 17 14Z" /><path stroke="#fff" strokeWidth="2.6" d="M7.5 18h.01M12 21h.01M16.5 18h.01M12 16.5h.01" /></>,
  hail: <><path fill="#cfd8e6" stroke="none" d="M7 14a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6 1.4A3.3 3.3 0 0 1 17 14Z" /><g fill="#bfefff" stroke="none"><path d="m8 16 1.8 2.2L8 20.4l-1.8-2.2ZM15.5 17l1.8 2.2-1.8 2.2-1.8-2.2Z" /></g></>,
};
const SkyIcon = ({ sky, size }: { sky: Sky; size: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">{SKY_ART[sky]}</svg>;

export function Weather() {
  const now = useNow();
  const [place, setPlace] = useState<PlaceId>(() => {
    try { const saved = localStorage.getItem('pbl-weather-place'); return PLACES.find((p) => p.id === saved)?.id ?? 'driftveil'; }
    catch { return 'driftveil'; }
  });
  const index = PLACES.findIndex((p) => p.id === place), city = PLACES[index]!;
  const [today, ...next] = forecast(place, now);
  const turn = (step: number) => PLACES[(index + step + PLACES.length) % PLACES.length]!.id;
  const rotation = useRotation(() => setPlace(turn(1)), 6000, true);
  const go = (step: number) => {
    const id = turn(step);
    setPlace(id);
    try { localStorage.setItem('pbl-weather-place', id); } catch { /* A escolha vale nesta tela. */ }
  };
  return (
    <section aria-labelledby="ov-weather" className="ov-sky" data-sky={today!.sky} {...rotation.hold}>
      <svg className="ov-land" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true"><path fill="rgb(0 0 0 / .12)" d="M0 60 70 14l58 42 62-44 74 50 58-34 78 40v32H0Z" /><path fill="rgb(0 0 0 / .16)" d="M0 78q60-30 130-8t130-4 140 2v32H0Z" /></svg>
      <header>
        <div>
          <h2 id="ov-weather">{city.name}</h2>
          <span>{city.area}</span>
        </div>
        <ActionButton size="S" isQuiet staticColor="white" aria-label="Local anterior" onPress={() => go(-1)}><ChevronLeft /></ActionButton>
        {rotation.button}
        <ActionButton size="S" isQuiet staticColor="white" aria-label="Próximo local" onPress={() => go(1)}><ChevronRight /></ActionButton>
      </header>
      <div className="ov-row">
        <div className="ov-now" role="status" aria-live={rotation.live}>
          <SkyIcon sky={today!.sky} size={40} />
          <div><strong>{SKY_LABEL[today!.sky]}</strong><span>Hoje</span></div>
        </div>
        <ul aria-label="Próximos dias">
          {next.map(({ date, sky }) => <li key={date.getTime()}>
            <span>{WEEKDAYS[date.getDay()]!.slice(0, 3)}</span>
            <SkyIcon sky={sky} size={22} />
            <span className="ov-sr">{SKY_LABEL[sky]}</span>
          </li>)}
        </ul>
      </div>
    </section>
  );
}

export function Partner({ art, data, store }: { art: Art; data: Bootstrap; store: ProgressStore }) {
  const now = useNow();
  const species = data.species[dailyIndex(now, data.species.length)]!;
  return (
    <Card id="ov-partner" title="Do dia" tone="yellow" icon="star" foot={<LinkButton size="S" variant="secondary" href={originEntryHref(species.identifier)} aria-label={`Ver ${species.name}`}>Ver ficha</LinkButton>}>
      <div className="ov-partner">
        <span className="ov-stage"><Sprite key={species.id} sprites={art.sprites} ids={art.ids} pokemonId={species.id} size={96} /></span>
        <strong>{species.name}</strong>
        <Badge size="S" fillStyle="subtle" variant={isObtainedState(store.stateOf(species.identifier)) ? 'positive' : 'neutral'}>{STATE_LABEL[store.stateOf(species.identifier)]}</Badge>
      </div>
    </Card>
  );
}

export function HallTeam({ art, data }: { art: Art; data: Bootstrap }) {
  const speciesName = (id: number) => data.species.find((s) => s.id === id)?.name ?? `#${id}`;
  const { db } = useApp();
  const { saves } = useHall(db);
  const latest = saves ? sortSaves(saves, 'added', true) : [];
  const save = latest.find((s) => s.members.length) ?? latest[0];
  return (
    <Card id="ov-hall" title="Hall da Fama" tone="yellow" icon="trophy" foot={<LinkButton size="S" variant="secondary" href="#/hall-of-fame">{save ? hallGame(save.gameId).name : 'Criar um save'}</LinkButton>}>
      {!saves ? <span role="status">Carregando…</span> : !save ? <div className="ov-empty"><RouteTile id="hall-of-fame" size="L" />Nenhum save arquivado</div> : <>
        <ul className="ov-team" aria-label={`Último time: ${hallGame(save.gameId).name}`}>{save.members.slice(0, 6).map((m) => <li key={m.id}>
          <Sprite sprites={art.sprites} ids={art.ids} pokemonId={m.species} female={m.gender === 'F'} size={48} />
          <span className="ov-sr">{m.nickname || speciesName(m.species)}</span>
        </li>)}</ul>
      </>}
    </Card>
  );
}
