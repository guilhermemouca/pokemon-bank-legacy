import { useEffect, useState } from 'react';
import { Link } from '@react-spectrum/s2/Link';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { originEntryHref } from '../../app/routes';
import type { Bootstrap } from '../../data/catalog';
import { STATE_LABEL } from '../../data/origins-view';
import { dailyIndex, eventsOfDay, johtoPeriod, ribbonOfDay, weatherSpots, WEEKDAYS } from '../../domain/game-calendar';
import { hallGame, sortSaves } from '../../domain/hall';
import type { ProgressStore } from '../../progress/store';
import { useApp } from '../../app/context';
import { useHall } from '../hall/useHall';
import { Sprite } from '../origin-dex/Sprite';
import { Card, Icon } from './Card';

export interface Art { sprites: Bootstrap['sprites']; ids: ReadonlySet<number> }

/** Data do aparelho, atualizada a cada minuto (vira o dia sem recarregar). */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(t); }, []);
  return now;
}

export function Today({ art }: { art: Art }) {
  const now = useNow();
  const day = now.getDay(), ribbon = ribbonOfDay(day), next = ribbonOfDay((day + 1) % 7);
  const events = eventsOfDay(day);
  return (
    <Card id="ov-today" title="Hoje nos jogos" tone="violet" icon="ribbon" aside={`${WEEKDAYS[day]} · ${now.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`}>
      <div className="ov-headline">
        <span className="ov-medal"><Icon name="ribbon" /></span>
        <div>
          <small>Fita do dia</small>
          <strong>{ribbon.name}</strong>
          <span>Julia, Sunyshore City <em>Diamond · Pearl · Platinum · Brilliant Diamond · Shining Pearl</em></span>
          <span>{ribbon.johto} <em>HeartGold · SoulSilver</em></span>
        </div>
      </div>
      <ul className="ov-news">
        {events.map((e) => <li key={e.id}>
          <span className="ov-news-art">{e.sprite ? <Sprite sprites={art.sprites} ids={art.ids} pokemonId={e.sprite} size={48} /> : <Icon name="clock" />}</span>
          <div><strong>{e.title}</strong><span>{e.where}{e.note ? ` · ${e.note}` : ''}</span><em>{e.games}</em></div>
        </li>)}
      </ul>
      <p className="ov-foot">Amanhã: <b>{next.name}</b>{eventsOfDay((day + 1) % 7)[0] ? ` e ${eventsOfDay((day + 1) % 7)[0]!.title}` : ''}. Segue a data do aparelho.</p>
    </Card>
  );
}

export function Weather({ art }: { art: Art }) {
  const now = useNow();
  const spots = weatherSpots(now);
  const regions = ['Todas', ...new Set(spots.map((s) => s.region))];
  const [region, setRegion] = useState('Todas');
  return (
    <Card id="ov-weather" title="Clima nas regiões" tone="teal" icon="cloud" aside={`Johto: ${johtoPeriod(now.getHours()).toLowerCase()}`}>
      <div className="ov-chips" role="group" aria-label="Região">
        {regions.map((r) => <ToggleButton key={r} size="S" isSelected={r === region} onChange={() => setRegion(r)}>{r}</ToggleButton>)}
      </div>
      <ul className="ov-weather" tabIndex={0} aria-label="Climas por rota">
        {spots.filter((s) => region === 'Todas' || s.region === region).map((s) => <li key={s.id} data-sky={s.sky}>
          <Sprite key={`${s.sprite}-${s.formKey ?? ''}`} sprites={art.sprites} ids={art.ids} pokemonId={s.sprite} formKey={s.formKey} size={56} />
          <strong>{s.label}</strong>
          <span>{s.place}</span>
          <em>{s.region} · {s.games}</em>
          <small>{s.rule}</small>
        </li>)}
      </ul>
    </Card>
  );
}

export function Partner({ art, data, store }: { art: Art; data: Bootstrap; store: ProgressStore }) {
  const now = useNow();
  const species = data.species[dailyIndex(now, data.species.length)]!;
  const regionId = data.core.generations.find((g) => g.id === species.generationId)?.regionId;
  const region = data.core.regions.find((r) => r.id === regionId)?.name;
  return (
    <Card id="ov-partner" title="Pokémon do dia" tone="yellow" icon="star">
      <div className="ov-partner">
        <span className="ov-stage"><Sprite key={species.id} sprites={art.sprites} ids={art.ids} pokemonId={species.id} size={96} /></span>
        <div>
          <small>{`#${String(species.id).padStart(4, '0')} · ${region ?? `Geração ${species.generationId}`}`}</small>
          <strong>{species.name}</strong>
          <span>{`Na sua coleção: ${STATE_LABEL[store.stateOf(species.identifier)]}`}</span>
          <Link href={originEntryHref(species.identifier)}>Abrir ficha</Link>
        </div>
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
    <Card id="ov-hall" title="Último time no Hall" tone="red" icon="trophy" aside={saves?.length ? `${saves.length} ${saves.length === 1 ? 'save' : 'saves'}` : undefined}>
      {!saves ? <span role="status">Carregando…</span> : !save ? <span>Nenhum save arquivado ainda.</span> : <>
        <strong>{`${hallGame(save.gameId).name}${save.title ? ` · ${save.title}` : ''}`}</strong>
        <ul className="ov-team">{save.members.slice(0, 12).map((m) => <li key={m.id}>
          <Sprite sprites={art.sprites} ids={art.ids} pokemonId={m.species} female={m.gender === 'F'} size={56} />
          <span>{m.nickname || speciesName(m.species)}</span>
        </li>)}</ul>
      </>}
      <Link href="#/hall-of-fame">Abrir Hall da Fama</Link>
    </Card>
  );
}
