import { useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { Badge } from '@react-spectrum/s2/Badge';
import { PageTitle } from '../ui/Assistant';
import { RouteTile, Tile } from '../ui/Tile';
import type { RouteId } from '../app/routes';
import CheckmarkCircle from '@react-spectrum/s2/icons/CheckmarkCircle';
import Tag from '@react-spectrum/s2/icons/Tag';
import './changelog.css';
import changelog from '../../CHANGELOG.md?raw';

const releases = changelog.split(/^## /m).slice(1).map((release) => {
  const [version, ...lines] = release.trim().split(/\r?\n/);
  /** Texto de abertura e grupos ("### Celular"), na ordem do arquivo. */
  const intro: string[] = [];
  const groups: { title: string; changes: string[] }[] = [];
  for (const line of lines) {
    if (line.startsWith('### ')) groups.push({ title: line.slice(4), changes: [] });
    else if (line.startsWith('- ')) {
      if (!groups.length) groups.push({ title: '', changes: [] });
      groups.at(-1)!.changes.push(line.slice(2).replaceAll('**', ''));
    } else if (line.trim()) intro.push(line.replaceAll('**', ''));
  }
  return { version, intro, groups };
});

/** Tela citada no começo de um texto ou no título do grupo; sem uma, não há símbolo a escolher. */
const SCREENS: [string, RouteId][] = [
  ['Origin Living Dex', 'origin-living-dex'], ['HOME Challenges', 'home-challenges'], ['Move Dex', 'move-dex'], ['Ability Dex', 'ability-dex'], ['Special Pokémon', 'special-pokemon'], ['Hall da Fama', 'hall-of-fame'],
  ['Pokémon GO Living Dex', 'go-living-dex'], ['Capture Planner', 'capture-planner'], ['Perfil', 'profile'], ['Configurações', 'settings'], ['Visão geral', 'overview'], ['Ajuda', 'about'],
];
const screenOf = (text: string) => SCREENS.find(([name]) => text.startsWith(name))?.[1];
const Mark = ({ text, group }: { text: string; group: RouteId | undefined }) => {
  const id = screenOf(text) ?? group;
  return id ? <RouteTile id={id} size="S" /> : <Tile tone="gray" size="S"><CheckmarkCircle /></Tile>;
};

export default function Changelog() {
  const [all, setAll] = useState(false);
  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 720 })}>
      <PageTitle>Histórico de versões</PageTitle>
      {(all ? releases : releases.slice(0, 5)).map(({ version, intro, groups }, i) => (
        <section key={version} aria-labelledby={`release-${version}`} className={'page-card release ' + style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
          <h2 id={`release-${version}`} className={'release-title ' + style({ font: 'heading', margin: 0 })}><Tile tone={i ? 'brown' : 'blue'}><Tag /></Tile>{version}{i === 0 && <Badge variant="informative" fillStyle="subtle">Mais recente</Badge>}</h2>
          {intro.map((text) => <p key={text} className={style({ margin: 0 })}>{text}</p>)}
          {groups.map(({ title, changes }) => <div key={title}>
            {title && <h3 className={style({ font: 'title', marginTop: 4, marginBottom: 4 })}>{title}</h3>}
            <ul className="release-changes">
              {changes.map((change) => <li key={change}><Mark text={change} group={screenOf(title) ?? screenOf(intro[0] ?? '')} /><span>{change}</span></li>)}
            </ul>
          </div>)}
        </section>
      ))}
      {!all && releases.length > 5 && <Button variant="secondary" onPress={() => setAll(true)}>{`Ver as ${releases.length - 5} versões anteriores`}</Button>}
    </div>
  );
}
