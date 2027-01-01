import { useEffect, useState } from 'react';
import { TableView, TableHeader, Column, TableBody, Row, Cell } from '@react-spectrum/s2/TableView';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { loadEncounters, loadLocations } from '../../data/catalog';
import { chanceCell, compareEncounterLines, encounterLines, levelText, type EncounterLine } from '../../data/origins-view';
import { conditionText, placeName } from '../../domain/condition-text';
import { methodName } from '../../domain/rank-spots';
import type { Core } from '../../importer/types';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; lines: EncounterLine[] };

/** Locais, níveis, probabilidades e condições de uma espécie numa versão. Dados importados da PokéAPI (não são evidência de legalidade). */
export default function EncounterTable({ speciesId, versionId, generationId, core, label, varieties, onlyPokemonId, filter, hidePercent }: {
  speciesId: number; versionId: number; generationId: number; core: Core; label: string; varieties?: ReadonlyMap<number, string>;
  /** Variedade específica: só linhas desse pokemon.id (formas NÃO herdam os encontros da espécie-base). */
  onlyPokemonId?: number;
  /** Filtro textual (local, método, condições). */
  filter?: string;
  /** Não exibe percentuais (ex.: sexo/forma sem dado de proporção próprio). */
  hidePercent?: boolean;
}) {
  const [s, setS] = useState<State>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    setS({ status: 'loading' });
    Promise.all([loadEncounters(speciesId, generationId), loadLocations()]).then(
      ([rows, loc]) => alive && setS({ status: 'ready', lines: encounterLines(rows, versionId, core, loc).filter((l) => onlyPokemonId === undefined || l.pokemonId === onlyPokemonId) }),
      (e: Error) => alive && setS({ status: 'error', message: e.message }),
    );
    return () => { alive = false; };
  }, [speciesId, versionId, generationId, core]);

  if (s.status === 'loading') return <ProgressCircle isIndeterminate aria-label="Carregando encontros" />;
  if (s.status === 'error') {
    return <InlineAlert variant="negative"><Heading>Encontros indisponíveis</Heading><Content>{s.message}. Verifique a conexão; este dado é carregado sob demanda.</Content></InlineAlert>;
  }
  const q = (filter ?? '').trim().toLowerCase();
  const lines = q ? s.lines.filter((l) => `${l.location} ${l.area} ${l.method} ${l.conditions.join(' ')} ${l.conditions.map(conditionText).join(' ')}`.toLowerCase().includes(q)) : s.lines;
  if (s.lines.length === 0) {
    return (
      <InlineAlert variant="notice">
        <Heading>Sem dados de encontro importados</Heading>
        <Content>Não há linhas de encontro para esta espécie em {label} na fonte importada. Isso <strong>não</strong> significa que a obtenção seja impossível (pode ser presente, troca, evento, evolução ou lacuna da fonte).</Content>
      </InlineAlert>
    );
  }
  return (
    <TableView aria-label={`Encontros em ${label}`} density="compact" overflowMode="wrap" styles={style({ width: 'full', height: 288 })}>
      <TableHeader>
        <Column id="loc" isRowHeader width={150}>Local</Column>
        <Column id="method" width={120}>Método</Column>
        <Column id="lvl" width={64}>Nível</Column>
        <Column id="chance" width={140}>Chance de aparição</Column>
        <Column id="cond" width={170}>Condições</Column>
      </TableHeader>
      <TableBody items={[...lines].sort(compareEncounterLines)} renderEmptyState={() => <div className={style({ padding: 12 })}>Nenhuma linha corresponde ao filtro.</div>}>
        {(l) => (
          <Row id={l.id}>
            <Cell>{placeName(l.location, l.area) + (l.pokemonId !== speciesId ? ` — variedade ${varieties?.get(l.pokemonId) ?? `#${l.pokemonId}`}` : '')}</Cell>
            <Cell>{methodName[l.method] ?? l.method}</Cell>
            <Cell>{levelText(l)}</Cell>
            <Cell>{hidePercent ? 'Não informada' : chanceCell(l)}</Cell>
            <Cell>{l.conditions.length ? l.conditions.map(conditionText).join('; ') : '—'}</Cell>
          </Row>
        )}
      </TableBody>
    </TableView>
  );
}
