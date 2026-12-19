import { useEffect, useMemo, useState } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { loadEncounters, loadLocations, type Bootstrap } from '../../data/catalog';
import { encounterLines, type EncounterLine } from '../../data/origins-view';
import type { BoxEntry } from '../../domain/boxes';
import { areaStops } from '../../domain/area-stops';

const stack = style({ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0, font: 'body-sm' });
const full = style({ width: 'full' });

export default function AreaPanel({ core, targets }: { core: Bootstrap['core']; targets: BoxEntry[] }) {
  const [game, setGame] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(8);
  const [lines, setLines] = useState<EncounterLine[] | 'error' | null>(null);
  const [retry, setRetry] = useState(0);
  const labels = useMemo(() => {
    const names = new Map<number, Set<string>>();
    for (const target of targets) {
      const group = names.get(target.pokemonId) ?? new Set<string>();
      group.add(target.label);
      names.set(target.pokemonId, group);
    }
    return names;
  }, [targets]);

  useEffect(() => {
    if (game === null) return;
    let active = true;
    async function load(versionId: number) {
      const version = core.versions.find(v => v.id === versionId);
      const generation = core.versionGroups.find(g => g.id === version?.versionGroupId)?.generationId;
      if (!generation) throw Error('Geração ausente');
      const ids = [...new Set(targets.map(t => t.speciesId))];
      const [locations, rows] = await Promise.all([
        loadLocations(), Promise.all(ids.map(id => loadEncounters(id, generation)))
      ]);
      if (!active) return;
      const matches = rows.flatMap(group => group.filter(row => row[1] === versionId && labels.has(row[0])));
      setLines(encounterLines(matches, versionId, core, locations));
    }
    load(game).catch(() => { if (active) setLines('error'); });
    return () => { active = false; };
  }, [core, targets, game, labels, retry]);

  const stops = useMemo(() => Array.isArray(lines) ? areaStops(lines, query) : [], [lines, query]);
  return <div className={stack}>
    <Picker label="Jogo de captura" placeholder="Escolha uma edição" styles={full}
      selectedKey={game} onSelectionChange={key => {
        if (key === game) return;
        setGame(Number(key));
        setLines(null);
        setQuery('');
        setLimit(8);
      }}>
      {core.versions.filter(v => core.versionGroups.some(g => g.id === v.versionGroupId && g.generationId <= 8))
        .map(v => <PickerItem key={v.id} id={v.id}>{(v.name ?? v.identifier) + (core.versions.some(other => other.id !== v.id && other.name === v.name) ? ' (' + v.identifier + ')' : '')}</PickerItem>)}
    </Picker>
    {game !== null && (lines === 'error' ? <>
      <span role="alert">Falha ao carregar os encontros.</span>
      <ActionButton onPress={() => { setLines(null); setRetry(retry + 1); }}>Tentar novamente</ActionButton>
    </> : !lines ? <span role="status">Carregando encontros…</span> : <>
      <SearchField label="Buscar área" styles={full} value={query} onChange={value => { setQuery(value); setLimit(8); }} />
      <span role="status">{stops.length ? stops.length + (stops.length === 1 ? ' área' : ' áreas') : query ? 'Nenhuma área encontrada.' : 'Sem encontros selvagens catalogados para estes faltantes nesta edição.'}</span>
      <span>Encontros da espécie ou variedade. Confira forma, sexo e origem no guia.</span>
      {stops.slice(0, limit).map(stop => <section key={stop.name}>
        <h3 className={style({ font: 'title-sm', margin: 0 })}>{stop.name} ({stop.targets.size})</h3>
        <ul className={style({ paddingStart: 16, margin: 0 })}>
          {[...stop.targets].map(([id, contexts]) => <li key={id}>
            <strong>{[...labels.get(id)!].join(' / ')}</strong> · {[...contexts].join(' / ')}
          </li>)}
        </ul>
      </section>)}
      {limit < stops.length && <ActionButton onPress={() => setLimit(limit + 8)}>Mostrar mais áreas</ActionButton>}
    </>)}
  </div>;
}
