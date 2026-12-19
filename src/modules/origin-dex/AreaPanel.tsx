import { useEffect, useMemo, useState } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { loadEncounters, loadLocations, type Bootstrap } from '../../data/catalog';
import { encounterLines, type EncounterLine } from '../../data/origins-view';
import type { BoxEntry } from '../../domain/boxes';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { areaStops } from '../../domain/area-stops';

const stack = style({ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0, font: 'body-sm' });
const full = style({ width: 'full' });

export default function AreaPanel({ core, catalog, targets, onSelect, onResults, selectedKeys }: {
  core: Bootstrap['core'];
  targets: readonly BoxEntry[];
  catalog: readonly BoxEntry[];
  selectedKeys: ReadonlySet<string>;
  onResults: (entries: BoxEntry[]) => void;
  onSelect: (key: string) => void;
}) {
  const [focus, setFocus] = useState<string | null>(null);
  const [game, setGame] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(8);
  const [lines, setLines] = useState<EncounterLine[] | 'error' | null>(null);
  const [retry, setRetry] = useState(0);
  const entries = useMemo(() => {
    const groups = new Map<number, Map<string, string>>();
    for (const target of targets) {
      const group = groups.get(target.pokemonId) ?? new Map<string, string>();
      group.set(target.key, target.label);
      groups.set(target.pokemonId, group);
    }
    return groups;
  }, [targets]);

  useEffect(() => {
    if (game === null) return;
    let active = true;
    async function load(versionId: number) {
      const version = core.versions.find(v => v.id === versionId);
      const generation = core.versionGroups.find(g => g.id === version?.versionGroupId)?.generationId;
      if (!generation) throw Error('Geração ausente');
      const ids = [...new Set(catalog.map(t => t.speciesId))];
      const [locations, rows] = await Promise.all([
        loadLocations(), Promise.all(ids.map(id => loadEncounters(id, generation)))
      ]);
      if (!active) return;
      const idsInScope = new Set(catalog.map(target => target.pokemonId));
      const matches = rows.flatMap(group => group.filter(row => row[1] === versionId && idsInScope.has(row[0])));
      setLines(encounterLines(matches, versionId, core, locations));
    }
    load(game).catch(() => { if (active) setLines('error'); });
    return () => { active = false; };
  }, [core, catalog, game, retry]);

  const stops = useMemo(() => {
    if (!Array.isArray(lines)) return [];
    const labels = new Map([...entries].map(([id, names]) => [id, [...names.values()]]));
    return areaStops(lines, query, labels);
  }, [lines, query, entries]);
  const filtered = useMemo(() => focus ? stops.filter(stop => stop.name === focus) : stops, [focus, stops]);
  useEffect(() => {
    const byKey = new Map(targets.map(target => [target.key, target]));
    const results = new Set<BoxEntry>();
    for (const stop of filtered) {
      for (const id of stop.targets.keys()) {
        for (const key of entries.get(id)!.keys()) results.add(byKey.get(key)!);
      }
    }
    onResults([...results]);
  }, [filtered, entries, targets, onResults]);
  const visible = filtered.slice(0, limit);
  const count = new Set(visible.flatMap(stop => [...stop.targets.keys()])).size;
  return <div className={stack}>
    <Picker label="Jogo de captura" placeholder="Escolha uma edição" styles={full}
      selectedKey={game} onSelectionChange={key => {
        if (key === game) return;
        setFocus(null);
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
      <SearchField label="Área, Pokémon, método ou horário" styles={full} value={query} onChange={value => { setQuery(value); setFocus(null); setLimit(8); }} />
      <span role="status">{visible.length > 0
        ? count + (count === 1 ? ' Pokémon em ' : ' Pokémon distintos em ') + visible.length + ' de ' + stops.length + (stops.length === 1 ? ' área' : ' áreas')
        : !entries.size ? 'Nenhum objetivo corresponde aos filtros da Dex.'
        : focus ? 'Nenhum alvo restante nesta área para a busca atual.'
        : query ? 'Nenhum encontro encontrado para esta busca.'
        : 'Sem encontros selvagens catalogados para estes objetivos nesta edição.'}</span>
      <span>Encontros da espécie ou variedade. Confira forma, sexo e origem no guia.</span>
      {focus && <ActionButton onPress={() => setFocus(null)}>Ver todas as áreas</ActionButton>}
      {visible.map(stop => <section key={stop.name}>
        <h3 className={style({ font: 'title-sm', margin: 0 })}>{stop.name} ({stop.targets.size})</h3>
        {!focus && stops.length > 1 && <ActionButton size="S" aria-label={'Focar em ' + stop.name}
          onPress={() => setFocus(stop.name)}>Só esta área</ActionButton>}
        <ul className={style({ paddingStart: 16, margin: 0 })}>
          {[...stop.targets].map(([id, contexts]) => <li key={id} className={style({ paddingY: 4 })}>
            {[...entries.get(id)!].map(([key, label]) =>
              <ToggleButton key={key} isSelected={selectedKeys.has(key)} onPress={() => onSelect(key)}>{label}</ToggleButton>)}
            <span>{[...contexts].join(' / ')}</span>
          </li>)}
        </ul>
      </section>)}
      {!focus && limit < stops.length && <ActionButton onPress={() => setLimit(limit + 8)}>Mostrar mais áreas</ActionButton>}
    </>)}
  </div>;
}
