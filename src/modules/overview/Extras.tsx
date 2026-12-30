import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@react-spectrum/s2/Link';
import { originEntryHref } from '../../app/routes';
import type { Bootstrap } from '../../data/catalog';
import { STATE_LABEL } from '../../data/origins-view';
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

export function Today() {
  const now = useNow();
  const day = now.getDay(), ribbon = ribbonOfDay(day), events = eventsOfDay(day);
  const [index, setIndex] = useState(0);
  const rotation = useRotation(() => setIndex((i) => i + 1), 5000);
  const event = events[index % events.length];
  return (
    <Card id="ov-today" title="Hoje nos jogos" tone="violet" icon="ribbon" aside={<>{`${WEEKDAYS[day]!.slice(0, 3)} ${now.getDate()}`}{events.length > 1 && rotation.button}</>}>
      <div className="ov-talk" {...rotation.hold}>
        <p><b>{ribbon.name}</b> com Julia, Sunyshore <em>DPPt · BDSP</em> e {ribbon.johto} <em>HGSS</em></p>
        {event && <p aria-live={rotation.live}><b>{event.title}</b> · {event.where} <em>HGSS</em></p>}
      </div>
    </Card>
  );
}

const SKY_ART: Record<Sky, ReactNode> = {
  clear: <><circle cx="12" cy="12" r="5" fill="#ffd54a" /><path stroke="#ffd54a" d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.800 1.800M17.200 17.200 19 19M19 5l-1.800 1.800M6.800 17.200 5 19" /></>,
  rain: <><path fill="#e8eef7" stroke="none" d="M7 15a4 4 0 0 1-.5-8 5.500 5.500 0 0 1 10.600 1.400A3.300 3.300 0 0 1 17 15Z" /><path stroke="#7fd0ff" d="m8 17.500-1 3M12.500 17.500l-1 3M17 17.500l-1 3" /></>,
  snow: <><path fill="#e8eef7" stroke="none" d="M7 14a4 4 0 0 1-.5-8 5.500 5.500 0 0 1 10.600 1.400A3.300 3.300 0 0 1 17 14Z" /><path stroke="#fff" strokeWidth="2.600" d="M7.500 18h.01M12 21h.01M16.500 18h.01M12 16.500h.01" /></>,
  hail: <><path fill="#cfd8e6" stroke="none" d="M7 14a4 4 0 0 1-.5-8 5.500 5.500 0 0 1 10.600 1.400A3.300 3.300 0 0 1 17 14Z" /><g fill="#bfefff" stroke="none"><path d="m8 16 1.800 2.200L8 20.400l-1.800-2.200ZM15.500 17l1.800 2.200-1.800 2.200-1.800-2.200Z" /></g></>,
};
const SkyIcon = ({ sky, size }: { sky: Sky; size: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" strokeWidth="1.800" strokeLinecap="round" aria-hidden="true">{SKY_ART[sky]}</svg>;

export function Weather() {
  const now = useNow();
  const [place, setPlace] = useState<PlaceId>(() => {
    try { const saved = localStorage.getItem('pbl-weather-place'); return PLACES.find((p) => p.id === saved)?.id ?? 'driftveil'; }
    catch { return 'driftveil'; }
  });
  const index = PLACES.findIndex((p) => p.id === place), city = PLACES[index]!;
  const [today, ...next] = forecast(place, now);
  const turn = (step: number) => PLACES[(index + step + PLACES.length) % PLACES.length]!.id;
  const rotation = useRotation(() => setPlace(turn(1)));
  const go = (step: number) => {
    const id = turn(step);
    setPlace(id);
    try { localStorage.setItem('pbl-weather-place', id); } catch { /* A escolha vale nesta tela. */ }
  };
  return (
    <section aria-labelledby="ov-weather" className="ov-sky" data-sky={today!.sky} {...rotation.hold}>
      <header>
        <div>
          <h2 id="ov-weather">{city.name}</h2>
          <span>{city.area}</span>
        </div>
        <button type="button" className="ov-mini" aria-label="Local anterior" onClick={() => go(-1)}>‹</button>
        {rotation.button}
        <button type="button" className="ov-mini" aria-label="Próximo local" onClick={() => go(1)}>›</button>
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
    <Card id="ov-partner" title="Do dia" tone="yellow" icon="star">
      <div className="ov-partner">
        <span className="ov-stage"><Sprite key={species.id} sprites={art.sprites} ids={art.ids} pokemonId={species.id} size={72} /></span>
        <Link href={originEntryHref(species.identifier)}>{species.name}</Link>
        <em>{STATE_LABEL[store.stateOf(species.identifier)]}</em>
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
    <Card id="ov-hall" title="Hall da Fama" tone="red" icon="trophy">
      {!saves ? <span role="status">Carregando…</span> : !save ? <span className="ov-empty">Nenhum save arquivado</span> : <>
        <ul className="ov-team" aria-label={`Último time: ${hallGame(save.gameId).name}`}>{save.members.slice(0, 6).map((m) => <li key={m.id}>
          <Sprite sprites={art.sprites} ids={art.ids} pokemonId={m.species} female={m.gender === 'F'} size={40} />
          <span className="ov-sr">{m.nickname || speciesName(m.species)}</span>
        </li>)}</ul>
      </>}
      <Link href="#/hall-of-fame">{save ? hallGame(save.gameId).name : 'Abrir'}</Link>
    </Card>
  );
}
