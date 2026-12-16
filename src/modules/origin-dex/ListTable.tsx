import { useMemo } from 'react';
import { TableView, TableHeader, Column, TableBody, Row, Cell } from '@react-spectrum/s2/TableView';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { useProgressVersion } from '../../app/hooks';
import { locationText, primaryLocation, type BoxEntry, type BoxLayout } from '../../domain/boxes';
import { originMatch } from '../../domain/origin-groups';
import { STATE_LABEL, originLabel, versionNameMap } from '../../data/origins-view';
import type { Core } from '../../importer/types';
import type { Sprites } from '../../data/catalog';
import { Sprite } from './Sprite';

/** Tabela compacta e virtualizada (TableView do Spectrum 2): sprite, número, nome, forma, origens, estado e caixa. */
export function ListTable({ entries, layout, core, sprites, spriteIds, selectedKey, onSelect, empty }: {
  entries: BoxEntry[]; layout: BoxLayout; core: Core; sprites: Sprites; spriteIds: ReadonlySet<number>; selectedKey: string | null; onSelect: (k: string | null) => void; empty: string;
}) {
  const { store } = useApp();
  const version = useProgressVersion();
  const names = useMemo(() => versionNameMap(core), [core]);
  const rows = useMemo(() => entries.map((e) => {
    const g = store.get(e.key);
    const l = primaryLocation(layout, e.key);
    const state = g?.state ?? 'pending';
    const m = originMatch(g?.desiredOriginId, g?.obtainedOriginId);
    return {
      id: e.key, entry: e,
      form: e.kind === 'female' ? 'Fêmea' : e.formKey ? e.formKey.split('-').map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ') : '—',
      desired: g?.desiredOriginId ? originLabel(g.desiredOriginId, names) : 'Preferencial (padrão)',
      obtained: g?.obtainedOriginId ? `${originLabel(g.obtainedOriginId, names)}${m === 'differs' ? ' (difere da desejada)' : ''}` : '—',
      state: STATE_LABEL[state],
      where: l ? locationText(l) : '—',
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [entries, layout, names, store, version]);
  return (
    <TableView
      aria-label="Tabela de entradas da Origin Living Dex"
      density="compact"
      overflowMode="truncate"
      selectionMode="single"
      selectionStyle="highlight"
      selectedKeys={selectedKey ? new Set([selectedKey]) : new Set()}
      onSelectionChange={(k) => onSelect(k === 'all' ? null : ((([...k][0] as string | undefined)) ?? null))}
      styles={style({ width: 'full', height: 'full' })}
    >
      <TableHeader>
        <Column id="sprite" width={76} minWidth={76}>Sprite</Column>
        <Column id="no" width={88} minWidth={80}>Nº</Column>
        <Column id="name" isRowHeader width={160} minWidth={120}>Nome</Column>
        <Column id="form" width={140} minWidth={96}>Forma</Column>
        <Column id="desired" width={190} minWidth={120}>Origem desejada</Column>
        <Column id="obtained" width={190} minWidth={120}>Origem obtida</Column>
        <Column id="state" width={150} minWidth={110}>Estado</Column>
        <Column id="box" width={230} minWidth={150}>Localização</Column>
      </TableHeader>
      <TableBody items={rows} dependencies={[version, names]} renderEmptyState={() => <div className={style({ padding: 24, textAlign: 'center' })}>{empty}</div>}>
        {(r) => (
          <Row id={r.id} textValue={r.entry.label}>
            <Cell><Sprite sprites={sprites} ids={spriteIds} pokemonId={r.entry.pokemonId} fallbackId={r.entry.speciesId} size={40} /></Cell>
            <Cell>{`#${String(r.entry.speciesId).padStart(4, '0')}`}</Cell>
            <Cell>{r.entry.kind === 'species' ? r.entry.label : r.entry.label.replace(/ \(.*\)$/, '')}</Cell>
            <Cell>{r.form}</Cell>
            <Cell>{r.desired}</Cell>
            <Cell>{r.obtained}</Cell>
            <Cell>{r.state}</Cell>
            <Cell>{r.where}</Cell>
          </Row>
        )}
      </TableBody>
    </TableView>
  );
}
