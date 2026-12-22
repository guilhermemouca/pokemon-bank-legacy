import { useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import changelog from '../../CHANGELOG.md?raw';

const releases = changelog.split(/^## /m).slice(1).map((release) => {
  const [version, ...lines] = release.trim().split(/\r?\n/);
  return { version, changes: lines.filter((line) => line.startsWith('- ')).map((line) => line.slice(2)) };
});

export default function Changelog() {
  const [all, setAll] = useState(false);
  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 720 })}>
      <h1 className={style({ font: 'heading-lg', margin: 0 })}>Histórico de versões</h1>
      {(all ? releases : releases.slice(0, 5)).map(({ version, changes }) => (
        <section key={version} aria-labelledby={`release-${version}`} className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
          <h2 id={`release-${version}`} className={style({ font: 'heading', margin: 0 })}>{version}</h2>
          <ul className={style({ margin: 0, paddingStart: 20, display: 'flex', flexDirection: 'column', gap: 4 })}>
            {changes.map((change) => <li key={change}>{change}</li>)}
          </ul>
        </section>
      ))}
      {!all && releases.length > 5 && <Button variant="secondary" onPress={() => setAll(true)}>{`Ver as ${releases.length - 5} versões anteriores`}</Button>}
    </div>
  );
}
