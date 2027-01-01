import type { ReactNode } from 'react';
import { GigantamaxToggle } from './GigantamaxToggle';
import { ProgressIcon } from './ProgressIcon';
import { useMemo } from 'react';
import { TableView, TableHeader, Column, TableBody, Row, Cell } from '@react-spectrum/s2/TableView';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { useProgressVersion } from '../../app/hooks';
import { locationText, primaryLocation, type BoxEntry, type BoxLayout } from '../../domain/boxes';
import { entryOrigin } from '../../domain/entry-origin';
import { groupOf } from '../../domain/origin-equivalence';
import { MarkChip, usePreferred, useSelection } from './knowledge';
import { STATE_LABEL, originLabel, versionNameMap } from '../../data/origins-view';
import type { DexSort } from '../../domain/dex-order';
import type { Core } from '../../importer/types';
import type { Sprites } from '../../data/catalog';
import { Sprite } from './Sprite';

/** Tabela compacta e virtualizada (TableView do Spectrum 2): sprite, número, nome, forma, origens, estado e caixa. */
export function ListTable({ entries, layout, core, sprites, spriteIds, selectedKey, onSelect, empty, inlinePanel, narrow, sort, onSort }: {
  sort: DexSort | null; onSort: (next: DexSort) => void;
  narrow: boolean;
  inlinePanel: boolean; entries: BoxEntry[]; layout: BoxLayout; core: Core; sprites: Sprites; spriteIds: ReadonlySet<number>; selectedKey: string | null; onSelect: (k: string | null) => void; empty: ReactNode;
}) {
  const { store, methodPrefs } = useApp();
  const preferred = usePreferred();
  const sel = useSelection();
  const version = useProgressVersion();
  const names = useMemo(() => versionNameMap(core), [core]);
  const rows = useMemo(() => entries.map((e) => {
    const g = store.get(e.key);
    const l = primaryLocation(layout, e.key);
    const state = g?.state ?? 'pending';
    const o = entryOrigin(g, preferred?.[e.key] ?? null, methodPrefs.equivalences);
    const differs = o.evaluation.verdict === 'different';
    return {
      id: e.key, entry: e,
      form: e.kind === 'female' ? 'Fêmea' : e.formKey ? e.formKey.split('-').map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ') : '—',
      o, differs,
      desired: o.desired ? `${groupOf(o.desired).label}${o.desiredSource === 'preferred' ? ' (preferencial)' : ''}` : 'Sem dado de origem',
      obtained: o.obtained ? `${originLabel(o.obtained, names)}${differs ? ' (difere da desejada)' : o.evaluation.via === 'custom-equivalence' ? ' (equivalência)' : ''}` : '—',
      progress: state, state: STATE_LABEL[state],
      where: l ? locationText(l) : '—',
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [entries, layout, names, store, version, preferred, methodPrefs.equivalences]);
  return (
    <TableView
      aria-label="Tabela de entradas da Origin Living Dex"
      density={narrow ? 'spacious' : 'compact'}
      overflowMode="truncate"
      selectionMode="multiple"
      selectionStyle={sel.quick ? "checkbox" : "highlight"}
      selectedKeys={sel.keys.size > 0 ? new Set(sel.keys) : selectedKey ? new Set([selectedKey]) : new Set()}
      onSelectionChange={(k) => {
        // 0–1 linha = abrir no painel (como nas outras visões); 2+ = seleção múltipla da edição em massa (chaves estáveis, independentes do filtro).
        const keys = k === 'all' ? entries.map((e) => e.key) : ([...k] as string[]);
        // Sem painel lateral (tela estreita) o painel é um diálogo modal: abri-lo ao selecionar impediria estender a seleção; então só a ação da linha
        // (Enter, duplo clique/toque) o abre e qualquer seleção alimenta a edição em massa.
        if (sel.quick || !inlinePanel || keys.length >= 2) { if (keys.length) sel.replace(keys); else sel.clear(); return; }
        sel.clear();
        onSelect(keys[0] ?? null);
      }}
      onAction={sel.quick ? undefined : (k) => onSelect(String(k))}
      {...(sort ? { sortDescriptor: sort } : {})}
      onSortChange={(d) => onSort({ column: String(d.column), direction: d.direction })}
      styles={style({ width: 'full', height: 'full' })}
    >
      <TableHeader>
        <Column allowsSorting id="name" isRowHeader width={narrow ? 188 : 240} minWidth={148}>Pokémon</Column>
        <Column allowsSorting id="state" width={narrow ? 160 : 150} minWidth={110}>Estado</Column>
        <Column allowsSorting id="box" width={230} minWidth={150}>Localização</Column>
        <Column allowsSorting id="form" width={140} minWidth={96}>Forma</Column>
        <Column allowsSorting id="desired" width={230} minWidth={140}>Origem desejada</Column>
        <Column allowsSorting id="obtained" width={230} minWidth={140}>Origem obtida</Column>
      </TableHeader>
      <TableBody items={rows} dependencies={[version, names, preferred, methodPrefs.equivalences]} renderEmptyState={() => empty}>
        {(r) => (
          <Row id={r.id} textValue={r.entry.label}>
            <Cell><span className={style({ display: 'flex', alignItems: 'center', gap: 4 })}>
              <Sprite sprites={sprites} ids={spriteIds} pokemonId={r.entry.pokemonId} fallbackId={r.entry.speciesId} size={narrow ? 40 : 32} female={r.entry.kind === 'female'} formKey={r.entry.formKey} />
              <span className={narrow ? style({ minWidth: 0 }) : style({ minWidth: 0, display: 'flex', gap: 4, alignItems: 'baseline' })}><span className={style({ display: 'block', truncate: true })}>{r.entry.label}</span><small>{`#${String(r.entry.speciesId).padStart(4, '0')}`}</small></span>
            </span></Cell>
            <Cell><span className={style({ display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' })}><ProgressIcon state={r.progress} /> <span className={r.state === 'Obtido' || r.state === 'No HOME' ? 'list-done' : undefined}>{r.state}</span> {r.entry.gigantamaxEligible && <GigantamaxToggle entry={r.entry}/>}</span></Cell>
            <Cell>{r.where}</Cell>
            <Cell>{r.form}</Cell>
            <Cell><span className={style({ display: 'inline-flex', gap: 4, alignItems: 'center' })}><MarkChip origin={r.o.desired} mark={r.o.desiredMark} kind="desired" />{r.desired}</span></Cell>
            <Cell>{r.o.obtainedMark ? <span className={style({ display: 'inline-flex', gap: 4, alignItems: 'center' })}><MarkChip origin={r.o.obtained} mark={r.o.obtainedMark} kind="obtained" divergent={r.differs} />{r.obtained}</span> : r.obtained}</Cell>
          </Row>
        )}
      </TableBody>
    </TableView>
  );
}
