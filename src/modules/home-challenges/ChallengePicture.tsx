import { useState, type ReactNode } from 'react';
import AlertDiamond from '@react-spectrum/s2/icons/AlertDiamond';
import Calendar from '@react-spectrum/s2/icons/Calendar';
import ChartBarVert from '@react-spectrum/s2/icons/ChartBarVert';
import Circle from '@react-spectrum/s2/icons/Circle';
import Data from '@react-spectrum/s2/icons/Data';
import Emoji from '@react-spectrum/s2/icons/Emoji';
import FileText from '@react-spectrum/s2/icons/FileText';
import Gift from '@react-spectrum/s2/icons/Gift';
import GlobeGrid from '@react-spectrum/s2/icons/GlobeGrid';
import Heart from '@react-spectrum/s2/icons/Heart';
import Layers from '@react-spectrum/s2/icons/Layers';
import Microphone from '@react-spectrum/s2/icons/Microphone';
import PeopleGroup from '@react-spectrum/s2/icons/PeopleGroup';
import Properties from '@react-spectrum/s2/icons/Properties';
import Ribbon from '@react-spectrum/s2/icons/Ribbon';
import Shuffle from '@react-spectrum/s2/icons/Shuffle';
import Star from '@react-spectrum/s2/icons/Star';
import Switch from '@react-spectrum/s2/icons/Switch';
import Tag from '@react-spectrum/s2/icons/Tag';
import UserAvatar from '@react-spectrum/s2/icons/UserAvatar';
import Wallet from '@react-spectrum/s2/icons/Wallet';
import type { Tone } from '../../app/icons';
import { spriteUrl, type Sprites } from '../../data/catalog';
import type { ArtSymbol, ChallengeArt, NatureStat } from '../../domain/challenge-art';
import { Faces } from '../../ui/Faces';
import { covers } from '../../ui/gameArt';
import { Tile } from '../../ui/Tile';
import { ClassGlyph, TypeTile } from '../../ui/TypeTile';
import './challenge-picture.css';

const SYMBOL: Record<ArtSymbol, [Tone, typeof Star]> = {
  ball: ['red', Circle], bank: ['blue', Data], star: ['yellow', Star], ribbon: ['magenta', Ribbon], effort: ['green', ChartBarVert], trade: ['cyan', Switch], room: ['purple', PeopleGroup],
  globe: ['blue', GlobeGrid], box: ['pink', Shuffle], news: ['gray', FileText], label: ['turquoise', Tag], sticker: ['yellow', Emoji], gift: ['red', Gift], calendar: ['indigo', Calendar],
  points: ['orange', Wallet], user: ['indigo', UserAvatar], voice: ['brown', Microphone], ability: ['turquoise', Properties], alpha: ['red', AlertDiamond], move: ['purple', Layers],
};
const STAT_TONE: Record<NatureStat, Tone> = { Atk: 'red', Def: 'orange', SpA: 'blue', SpD: 'green', Spe: 'pink' };
const CONTEST_TONE: Record<string, Tone> = { coolness: 'red', beauty: 'blue', cuteness: 'pink', cleverness: 'green', toughness: 'yellow', sheen: 'purple' };

function Ball({ sprites, item }: { sprites: Sprites; item: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Tile tone="red" size="L"><Circle /></Tile>;
  return <img src={spriteUrl(sprites, 0).replace('/pokemon/0.png', `/items/${item}.png`)} alt="" width="48" height="48" loading="lazy" decoding="async" className="hc-ball" onError={() => setFailed(true)} />;
}
const Cover = ({ game, size }: { game: string; size: number }) => <img src={covers[game]} alt="" width={size} height={size} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="hc-cover" onError={(e) => { e.currentTarget.hidden = true; }} />;

/** Ilustração do desafio. Decorativa: tudo o que ela mostra está no texto da tarefa. */
export function ChallengePicture({ art, sprites }: { art: ChallengeArt; sprites: Sprites }): ReactNode {
  const p = art.picture;
  if (p.kind === 'faces') return <Faces sprites={sprites} faces={p.faces} max={2} trade={p.trade} star={p.star} />;
  if (p.kind === 'ball') return <Ball sprites={sprites} item={p.item} />;
  if (p.kind === 'type') return <TypeTile typeId={p.typeId} size="L" />;
  if (p.kind === 'class') return <Tile tone={p.classId === 2 ? 'red' : p.classId === 3 ? 'blue' : 'gray'} size="L"><ClassGlyph classId={p.classId} size={26} /></Tile>;
  if (p.kind === 'contest') return <Tile tone={CONTEST_TONE[p.quality] ?? 'purple'} size="L">{p.quality === 'cuteness' ? <Heart /> : <Star />}</Tile>;
  if (p.kind === 'nature') return <Tile tone={p.up ? STAT_TONE[p.up] : 'gray'} size="L"><span className="hc-nature">{p.up ? <><b>▲ {p.up}</b><i>▼ {p.down}</i></> : <b>＝</b>}</span></Tile>;
  if (p.kind === 'games') return <span className="hc-covers">{art.games.slice(0, 2).map((g) => <Cover key={g} game={g} size={44} />)}</span>;
  const [tone, Icon] = SYMBOL[p.symbol];
  return <Tile tone={tone} size="L"><Icon /></Tile>;
}

/** Capas pequenas dos jogos citados, quando a ilustração principal é outra. */
export const ChallengeGames = ({ art }: { art: ChallengeArt }) => art.picture.kind === 'games' || !art.games.length ? null
  : <span className="hc-covers" aria-hidden="true">{art.games.slice(0, 3).map((g) => <Cover key={g} game={g} size={24} />)}</span>;
