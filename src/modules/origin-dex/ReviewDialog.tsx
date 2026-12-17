import { useMemo, useState } from 'react';
import { Tabs, TabList, Tab, TabPanel } from '@react-spectrum/s2/Tabs';
import { TableView, TableHeader, Column, TableBody, Row, Cell } from '@react-spectrum/s2/TableView';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { useProgressVersion } from '../../app/hooks';
import { orphanedKeys, type BoxLayout, type ReviewForm } from '../../domain/boxes';
import { HOME_STATUS_LABEL } from '../../catalog/home-forms';
import { STATE_LABEL } from '../../data/origins-view';

const pretty = (s: string) => s.split('-').map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(' ');
const FORM_KIND: Record<string, string> = { o: 'Permanente (PokéAPI)', b: 'Só de batalha', m: 'Mega Evolução' };
const table = style({ width: 'full', height: 360 });
const muted = style({ font: 'body-sm', color: 'neutral-subdued', margin: 0 });

/**
 * Área de revisão: nada é descartado em silêncio. (1) excluídas por comprovadamente não armazenáveis; (2) compatibilidade
 * desconhecida (inclui as não classificadas); (3) objetivos com progresso que não existem mais no layout (recuperáveis).
 * Distingue compatibilidade com o Bank, transferência ao HOME, armazenamento físico e registro na Pokédex.
 */
export function ReviewPanel({ layout }: { layout: BoxLayout }) {
  const { store } = useApp();
  const version = useProgressVersion();
  const [tab, setTab] = useState('excluded');
  const orphans = useMemo(() => orphanedKeys(layout, [...store.entries()].map(([k]) => k)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, store, version]);
  const rows = (list: ReviewForm[]) => list.map((r) => ({ id: `${r.speciesIdentifier}/${r.formKey}`, species: pretty(r.speciesIdentifier), form: pretty(r.formKey), kind: FORM_KIND[r.kind] ?? r.kind, status: HOME_STATUS_LABEL[r.home.status], why: `${r.home.reason}${r.home.dexRegistrable ? ' Pode ser registrável na Pokédex sem armazenamento individual (não verificado).' : ''}` }));
  const excluded = useMemo(() => rows(layout.review.excluded), [layout]);
  const unknown = useMemo(() => rows(layout.review.unknown), [layout]);
  const orphanRows = useMemo(() => orphans.map((k) => ({ id: k, key: k, state: STATE_LABEL[store.stateOf(k)] })), [orphans, store]);
  const cols = (
    <TableHeader>
      <Column id="species" isRowHeader width={140}>Espécie</Column>
      <Column id="form" width={150}>Forma</Column>
      <Column id="kind" width={150}>Tipo</Column>
      <Column id="status" width={230}>Situação no HOME</Column>
      <Column id="why" width={420}>Motivo e evidência</Column>
    </TableHeader>
  );
  const body = (items: ReturnType<typeof rows>) => (
    <TableBody items={items}>
      {(r) => <Row id={r.id}><Cell>{r.species}</Cell><Cell>{r.form}</Cell><Cell>{r.kind}</Cell><Cell>{r.status}</Cell><Cell>{r.why}</Cell></Row>}
    </TableBody>
  );
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
      <p className={muted}>
        Itens abaixo ficam fora das caixas e do denominador. Fonte: lista de formas não armazenáveis do PokéPC (verificada pela fonte em 2026-09-24); Bulbapedia não foi consultada.
        A existência de variedade na PokéAPI não prova armazenabilidade.
      </p>
      <Tabs aria-label="Área de revisão" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))}>
        <TabList aria-label="Seções da revisão">
          <Tab id="excluded">{`Não armazenáveis (${excluded.length})`}</Tab>
          <Tab id="unknown">{`Compatibilidade desconhecida (${unknown.length})`}</Tab>
          <Tab id="orphans">{`Objetivos fora das caixas (${orphanRows.length})`}</Tab>
        </TabList>
        <TabPanel id="excluded"><TableView aria-label="Formas excluídas das caixas" density="compact" overflowMode="wrap" styles={table}>{cols}{body(excluded)}</TableView></TabPanel>
        <TabPanel id="unknown"><TableView aria-label="Formas de compatibilidade desconhecida" density="compact" overflowMode="wrap" styles={table}>{cols}{body(unknown)}</TableView></TabPanel>
        <TabPanel id="orphans">
          {orphanRows.length === 0 ? <p className={muted}>Nenhum objetivo com progresso ficou fora do layout atual.</p> : (
            <TableView aria-label="Objetivos com progresso fora do layout" density="compact" styles={table}>
              <TableHeader><Column id="key" isRowHeader>Objetivo</Column><Column id="state" width={200}>Estado preservado</Column></TableHeader>
              <TableBody items={orphanRows}>{(r) => <Row id={r.id}><Cell>{r.key}</Cell><Cell>{r.state}</Cell></Row>}</TableBody>
            </TableView>
          )}
          <p className={muted}>Objetivos removidos ou reclassificados nunca são apagados: o progresso permanece salvo e aparece aqui.</p>
        </TabPanel>
      </Tabs>
    </div>
  );
}
export default ReviewPanel;
