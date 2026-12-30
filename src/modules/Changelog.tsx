import { useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { PageTitle } from '../ui/Assistant';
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

export default function Changelog() {
  const [all, setAll] = useState(false);
  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 720 })}>
      <PageTitle>Histórico de versões</PageTitle>
      {(all ? releases : releases.slice(0, 5)).map(({ version, intro, groups }) => (
        <section key={version} aria-labelledby={`release-${version}`} className={'page-card ' + style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
          <h2 id={`release-${version}`} className={style({ font: 'heading', margin: 0 })}>{version}</h2>
          {intro.map((text) => <p key={text} className={style({ margin: 0 })}>{text}</p>)}
          {groups.map(({ title, changes }) => <div key={title}>
            {title && <h3 className={style({ font: 'title', marginTop: 4, marginBottom: 4 })}>{title}</h3>}
            <ul className={style({ margin: 0, paddingStart: 20, display: 'flex', flexDirection: 'column', gap: 4 })}>
              {changes.map((change) => <li key={change}>{change}</li>)}
            </ul>
          </div>)}
        </section>
      ))}
      {!all && releases.length > 5 && <Button variant="secondary" onPress={() => setAll(true)}>{`Ver as ${releases.length - 5} versões anteriores`}</Button>}
    </div>
  );
}
