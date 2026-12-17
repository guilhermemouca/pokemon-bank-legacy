import { useMemo } from 'react';
import { TableView, TableHeader, Column, TableBody, Row, Cell } from '@react-spectrum/s2/TableView';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { useProgressVersion } from '../../app/hooks';
import { locationText, primaryLocation, type BoxEntry, type BoxLayout } from '../../domain/boxes';
import { entryOrigin } from '../../domain/entry-origin';
import { groupOf } from '../../domain/origin-equivalence';
import { MarkChip, usePreferred } from './knowledge';
import { STATE_LABEL, originLabel, versionNameMap } from '../../data/origins-view';
import type { Core } from '../../importer/types';
import type { Sprites } from '../../data/catalog';
import { Sprite } from './Sprite';

/** Tabela compacta e virtualizada (TableView do Spectrum 2): sprite, número, nome, forma, origens, estado e caixa. */
export function ListTable({ entries, layout, core, sprites, spriteIds, selectedKey, onSelect, empty }: {
  entries: BoxEntry[]; layout: BoxLayout; core: Core; sprites: Sprites; spriteIds: ReadonlySet<number>; selectedKey: string | null; onSelect: (k: string | null) => void; empty: string;
}) {
  const { store, methodPrefs } = useApp();
  const preferred = usePreferred();
  const version = useProgressVersion();
  const names = useMemo(() => versionNameMap(core), [core]);
  const rows = useMemo(() => entries.map((e) => {
    const g = store.get(e.key);
    const l = primaryLocation(layout, e.key);
    const state = g?.state ?? 'pending';
    const o = entryOrigin(g, e.kind === 'species' ? preferred?.[e.key] ?? null : null, methodPrefs.equivalences);
    const differs = o.evaluation.verdict === 'different';
    return {
      id: e.key, entry: e,
      form: e.kind === 'female' ? 'Fêmea' : e.formKey ? e.formKey.split('-').map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ') : '—',
      o, differs,
      desired: o.desired ? `${groupOf(o.desired).label}${o.desiredSource === 'preferred' ? ' (preferencial)' : ''}` : 'Sem dado de origem',
      obtained: o.obtained ? `${originLabel(o.obtained, names)}${differs ? ' (difere da desejada)' : o.evaluation.via === 'custom-equivalence' ? ' (equivalência)' : ''}` : '—',
      state: STATE_LABEL[state],
      where: l ? locationText(l) : '—',
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [entries, layout, names, store, version, preferred, methodPrefs.equivalences]);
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
        <Column id="desired" width={230} minWidth={140}>Origem desejada</Column>
        <Column id="obtained" width={230} minWidth={140}>Origem obtida</Column>
        <Column id="state" width={150} minWidth={110}>Estado</Column>
        <Column id="box" width={230} minWidth={150}>Localização</Column>
      </TableHeader>
      <TableBody items={rows} dependencies={[version, names, preferred, methodPrefs.equivalences]} renderEmptyState={() => <div className={style({ padding: 24, textAlign: 'center' })}>{empty}</div>}>
        {(r) => (
          <Row id={r.id} textValue={r.entry.label}>
            <Cell><Sprite sprites={sprites} ids={spriteIds} pokemonId={r.entry.pokemonId} fallbackId={r.entry.speciesId} size={40} female={r.entry.kind === 'female'} /></Cell>
            <Cell>{`#${String(r.entry.speciesId).padStart(4, '0')}`}</Cell>
            <Cell>{r.entry.kind === 'species' ? r.entry.label : r.entry.label.replace(/ \(.*\)$/, '')}</Cell>
            <Cell>{r.form}</Cell>
            <Cell><span className={style({ display: 'inline-flex', gap: 4, alignItems: 'center' })}><MarkChip mark={r.o.desiredMark} kind="desired" />{r.desired}</span></Cell>
            <Cell>{r.o.obtainedMark ? <span className={style({ display: 'inline-flex', gap: 4, alignItems: 'center' })}><MarkChip mark={r.o.obtainedMark} kind="obtained" divergent={r.differs} />{r.obtained}</span> : r.obtained}</Cell>
            <Cell>{r.state}</Cell>
            <Cell>{r.where}</Cell>
          </Row>
        )}
      </TableBody>
    </TableView>
  );
}
