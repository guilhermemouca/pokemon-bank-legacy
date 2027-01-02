import { titleCase, plural } from '../../domain/text';
import { editionItem } from '../../ui/Edition';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Badge } from '@react-spectrum/s2/Badge';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Link } from '@react-spectrum/s2/Link';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { TableView, TableHeader, Column, TableBody, Row, Cell } from '@react-spectrum/s2/TableView';
import { TypeTag } from '../../ui/TypeTag';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import type { MvCatalog } from '../../catalog/mv';
import { loadMoveLearn, loadPokemonTable, type Bootstrap, type loadSeed } from '../../data/catalog';
import { BANK_LABEL } from '../../data/origins-view';
import { allRulesList } from '../home-challenges/seed-view';
import { bankRouteOf } from '../../domain/challenges';
import { controlChecked, controlLabel, nextStatus, type FillMode } from '../../domain/fill';
import {
  BANK_CLASS_LABEL, CLASS_NAME, ELIGIBILITY_LABEL, KIND_LABEL, VG_REPRESENTATIVE, learnOptions, movesetFor, movesetForRoute, routeTierOf, SWITCH_VGS,
  type LearnOption, type MoveView,
} from '../../domain/movedex';
import { evidenceLabel } from '../../domain/evidence';
import type { MethodPrefs } from '../../progress/method-prefs';
import type { ProgressStore } from '../../progress/store';
import type { RegistryStore } from '../../progress/registry-store';
import { POSSESSED_STATES } from '../../domain/movedex-owned';
import { EvidenceBadge } from '../../ui/Evidence';
import { METHOD_LABEL, STATUS_LABEL } from './labels';
import { MoveEase } from './MoveEase';

type Seed = Awaited<ReturnType<typeof loadSeed>>;
const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const small = style({ font: 'body-sm', margin: 0 });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const h3 = style({ font: 'heading-xs', margin: 0 });
const MAX_ROWS = 4000;

interface Props { view: MoveView; /** Todos os movimentos, para dizer o que mais o mesmo Pokémon resolve. */ views: readonly MoveView[]; bootstrap: Bootstrap; cat: MvCatalog; seed: Seed; methodPrefs: MethodPrefs; store: ProgressStore; moveDex: RegistryStore; mode: FillMode }

/** Guia de obtenção: o que está documentado (comunidade) + o que os dados da PokéAPI mostram, sempre rotulado e separado. */
export default function MovePanel({ view, views, bootstrap, cat, seed, methodPrefs, store, moveDex, mode }: Props) {
  const { row: m } = view;
  useSyncExternalStore(moveDex.subscribe, moveDex.getVersion);
  useSyncExternalStore(store.subscribe, store.getVersion);
  const status = moveDex.statusOf(view.key);
  const rules = useMemo(() => allRulesList(seed), [seed]);
  const [vgFilter, setVgFilter] = useState<string>('switch');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [data, setData] = useState<{ options: LearnOption[]; pokemon: Map<number, [number, string]> } | null>(null);
  const [smeargle, setSmeargle] = useState<number[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([loadMoveLearn(m.id), loadPokemonTable(), loadMoveLearn(166)]).then(([shard, table, sketch]) => {
      if (!alive) return;
      setData({ options: learnOptions(shard, 1), pokemon: new Map(table.rows.map((r) => [r[0], [r[1], r[2]] as [number, string]])) });
      const vgs = new Set<number>();
      for (const o of learnOptions(sketch, 1)) if (o.pokemonId === 235) vgs.add(o.vg);
      setSmeargle([...vgs].sort((a, b) => a - b));
      // sem aprendizes em Switch (ex.: movimento removido), mostra todos os jogos em vez de uma tabela vazia
      setVgFilter((cur) => (cur === 'switch' && !learnOptions(shard, 1).some((o) => SWITCH_VGS.includes(o.vg)) ? 'all' : cur));
    }, (e: Error) => alive && setError(e.message));
    return () => { alive = false; };
  }, [m.id]);

  const speciesById = useMemo(() => new Map(bootstrap.species.map((s) => [s.id, s])), [bootstrap.species]);
  const vgName = useMemo(() => {
    const map = new Map<number, string>();
    for (const g of bootstrap.core.versionGroups) map.set(g.id, bootstrap.core.versions.filter((v) => v.versionGroupId === g.id).map((v) => v.name ?? titleCase(v.identifier)).join(' / ') || titleCase(g.identifier));
    return map;
  }, [bootstrap.core]);
  const ownedGame = (vg: number) => bootstrap.core.versions.some((v) => v.versionGroupId === vg && (methodPrefs.ownedGames.includes(`game:${v.identifier}`) || methodPrefs.ownedGames.includes(`version:${v.identifier}`)));
  const ownedSpecies = useMemo(() => {
    const set = new Set<string>();
    for (const [key, g] of store.entries()) if (POSSESSED_STATES.has(g.state)) set.add(key.split('/')[0]!);
    return set;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, store.getVersion()]);
  const bankOfVg = useMemo(() => {
    const cache = new Map<number, ReturnType<typeof bankRouteOf>>();
    return (vg: number) => cache.get(vg) ?? (cache.set(vg, bankRouteOf(VG_REPRESENTATIVE[vg] ?? '', rules)), cache.get(vg)!);
  }, [rules]);

  const rows = useMemo(() => {
    if (!data) return [];
    const list = data.options.filter((o) => {
      if (vgFilter === 'switch' ? !SWITCH_VGS.includes(o.vg) : vgFilter !== 'all' && o.vg !== Number(vgFilter)) return false;
      if (methodFilter !== 'all' && o.method !== Number(methodFilter)) return false;
      if (!methodPrefs.showUnowned && !ownedGame(o.vg)) return false;
      return true;
    }).map((o) => {
      const [speciesId, ident] = data.pokemon.get(o.pokemonId) ?? [0, String(o.pokemonId)];
      const sp = speciesById.get(speciesId);
      const owned = sp ? ownedSpecies.has(sp.identifier) : false;
      return { o, speciesId, sp, ident, owned, id: `${o.pokemonId}:${o.vg}:${o.method}` };
    });
    list.sort((a, b) => (methodPrefs.prioritizeOwned ? Number(b.owned) - Number(a.owned) : 0) || a.speciesId - b.speciesId || a.o.pokemonId - b.o.pokemonId || b.o.vg - a.o.vg || a.o.method - b.o.method);
    // um Pokémon pode aprender o mesmo movimento em níveis diferentes no mesmo jogo: o id inclui a posição
    return list.map((r, i) => ({ ...r, id: `${r.id}:${i}` }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, vgFilter, methodFilter, speciesById, ownedSpecies, methodPrefs.prioritizeOwned, methodPrefs.showUnowned, methodPrefs.ownedGames]);

  const learnedVgs = [...new Set((data?.options ?? []).map((o) => o.vg))].sort((a, b) => a - b);
  const entry = view.entry;
  const specLabel = (ident: string, speciesName?: string) => (speciesName && ident !== speciesName.toLowerCase() ? `${speciesName} (${titleCase(ident)})` : speciesName ?? titleCase(ident));
  const livingDexHref = (speciesIdent: string, pokemonIdent: string) => {
    const form = pokemonIdent.startsWith(`${speciesIdent}-`) ? pokemonIdent.slice(speciesIdent.length + 1) : '';
    return `#/origin-living-dex?open=${encodeURIComponent(form ? `${speciesIdent}/${form}` : speciesIdent)}`;
  };

  return (
    <div className={style({ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 })}>
      <div className={col}>
        <p className={small}><TypeTag typeId={m.typeId} /> {CLASS_NAME[m.classId] ?? m.classId} · introduzido na geração {m.generationId} · {KIND_LABEL[view.kind]}</p>
        <div className={row}>
          <Badge variant={view.eligibility === 'eligible' ? 'informative' : 'neutral'} fillStyle="subtle">{ELIGIBILITY_LABEL[view.eligibility]}</Badge>
          <Badge variant={view.bank === 'bank-documented' ? 'negative' : view.bank === 'switch' ? 'positive' : 'notice'} fillStyle="subtle">{BANK_CLASS_LABEL[view.bank]}</Badge>
          <EvidenceBadge grade={view.grade} />
          <Badge variant={status === 'registered' ? 'positive' : 'neutral'} fillStyle="subtle">{STATUS_LABEL[status]}</Badge>
        </div>
        <Checkbox isSelected={controlChecked(status, mode)} onChange={() => { const r = moveDex.set(view.key, nextStatus(status, mode)); if (!r.ok) ToastQueue.negative(r.error); }}>{`${controlLabel(mode)} — declaração sua sobre a Move Dex do HOME`}</Checkbox>
      </div>

      {data ? <MoveEase view={view} views={views} entry={view.entry} options={data.options} data={bootstrap} store={store} prefs={methodPrefs} moveDex={moveDex} /> : !error && <ProgressCircle isIndeterminate aria-label="Carregando aprendizado" />}

      <section aria-labelledby="mv-facts" className={col}>
        <h3 id="mv-facts" className={h3}>O que cada fato significa</h3>
        <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
          <li><strong>Existe nos dados:</strong> sim (PokéAPI). Existir não implica registro.</li>
          <li><strong>Aprendizado:</strong> {m.vgMask === 0 ? 'nenhum aprendiz nos dados importados (evento, temporário, exclusivo ou lacuna).' : `${learnedVgs.length ? plural(learnedVgs.length, 'grupo de jogos com aprendizes', 'grupos de jogos com aprendizes') : '… grupos de jogos com aprendizes'} nos dados.`}</li>
          <li><strong>Transferência / Bank:</strong> {BANK_CLASS_LABEL[view.bank]} ({evidenceLabel(view.grade)}).</li>
          <li><strong>Registro no HOME:</strong> {ELIGIBILITY_LABEL[view.eligibility]}. {view.eligibility === 'eligible' ? cat.registration.general.text : 'Fora do denominador confirmado: consultável, sem afirmar que seja ou não registrável.'}</li>
          <li><strong>Registro confirmado:</strong> {STATUS_LABEL[status]} (somente por ação sua).</li>
        </ul>
        <p className={muted}>Troca de movimentos no HOME: {cat.registration.changeMovesNote.text}</p>
      </section>

      {entry && (
        <section aria-labelledby="mv-doc" className={col}>
          <h3 id="mv-doc" className={h3}>Documentado pela comunidade (não oficial)</h3>
          <div className={row}><EvidenceBadge grade={entry.evidence.grade} /><span className={small}>Fonte: Altissimo (Bank-Exclusive), seção Moves, consultada em {entry.evidence.verifiedAt}.</span></div>
          {entry.note && <p className={small}>{entry.note}</p>}
          {entry.routes.length > 0 ? (
            <>
              <p className={small}>Exemplos de Pokémon e níveis (amostra, <strong>não exaustiva</strong>). Ao transferir, o moveset original <strong>não é preservado</strong>: {movesetForRoute(entry.routes[0]!.source, cat).text}</p>
              <ul aria-label="Rotas documentadas" className={style({ margin: 0, paddingStart: 20, font: 'body' })}>
                {entry.routes.map((r) => {
                  const sp = bootstrap.species.find((s) => s.identifier === r.species);
                  return (
                    <li key={`${r.source}-${r.species}`}>
                      <strong>{sp?.name ?? titleCase(r.species)}</strong>{r.formNote ? ` (${r.formNote})` : ''}, nível {r.minLevel}{r.maxLevel ? `–${r.maxLevel}` : '+'} — {r.source === 'go' ? 'Pokémon GO → HOME' : 'FireRed/LeafGreen (Switch) → HOME'}
                      {ownedSpecies.has(r.species) && <> · <Badge variant="informative" fillStyle="subtle">Possuído na Living Dex</Badge></>}
                      {' '}<Link href={livingDexHref(r.species, r.species)}>Origin Living Dex</Link>
                    </li>
                  );
                })}
              </ul>
              <p className={muted}>“Possuído” vem da sua Living Dex; não presume que o exemplar conheça o movimento nem que esteja no nível indicado.</p>
            </>
          ) : (
            <p className={small}>Nenhuma alternativa por FRLG Switch ou GO foi documentada para este movimento. Relançamentos hipotéticos de Ruby/Sapphire/Emerald não são alternativas disponíveis. Dependência de exemplares já transferidos: só quem já tem, no HOME, um Pokémon que aprendeu o movimento pelo Bank consegue registrá-lo; confira seus exemplares.</p>
          )}
        </section>
      )}

      <section aria-labelledby="mv-learn" className={col}>
        <h3 id="mv-learn" className={h3}>Aprendizado nos dados da PokéAPI</h3>
        <p className={muted}>Aprender em um jogo não significa poder transferir nem registrar. A coluna de rota usa as regras de transferência do catálogo (Bank/HOME) e o moveset resultante só é afirmado onde há fonte; nos demais fica “não presumido”. Evolução e mudança de forma: veja o método “Mudança de forma” e os aprendizes da pré-evolução (a PokéAPI lista por variedade).</p>
        {error && <InlineAlert variant="negative"><Heading>Falha ao carregar o aprendizado</Heading><Content>{error}</Content></InlineAlert>}
        {data && (
          <>
            <div className={row}>
              <Picker aria-label="Jogo" selectedKey={vgFilter} onSelectionChange={(k) => setVgFilter(String(k))} styles={style({ width: 240 })}
                items={[{ id: 'switch', name: 'Jogos de Switch' }, { id: 'all', name: 'Todos os jogos' }, ...learnedVgs.map((v) => ({ id: String(v), name: vgName.get(v) ?? String(v) }))]}>{editionItem}</Picker>
              <Picker aria-label="Método" selectedKey={methodFilter} onSelectionChange={(k) => setMethodFilter(String(k))} styles={style({ width: 200 })}
                items={[{ id: 'all', name: 'Todos os métodos' }, ...[...new Set(data.options.map((o) => o.method))].sort((a, b) => a - b).map((x) => ({ id: String(x), name: METHOD_LABEL[x] ?? `Método ${x}` }))]}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
              <span role="status" aria-live="polite" className={small}>{plural(rows.length, 'linha', 'linhas')}{rows.length > MAX_ROWS ? ` (exibindo ${MAX_ROWS})` : ''}</span>
            </div>
            <div className={style({ height: 320 })}>
              <TableView aria-label={`Pokémon que aprendem ${m.name}`} density="compact" overflowMode="truncate" styles={style({ width: 'full', height: 'full' })}>
                <TableHeader>
                  <Column id="p" isRowHeader width={170} minWidth={120}>Pokémon</Column>
                  <Column id="g" width={190} minWidth={120}>Jogo</Column>
                  <Column id="m" width={120} minWidth={90}>Método</Column>
                  <Column id="l" width={70} minWidth={60}>Nível</Column>
                  <Column id="r" width={230} minWidth={140}>Rota ao HOME</Column>
                  <Column id="s" width={230} minWidth={140}>Moveset resultante</Column>
                  <Column id="o" width={150} minWidth={110}>Living Dex</Column>
                </TableHeader>
                <TableBody items={rows.slice(0, MAX_ROWS)} renderEmptyState={() => <div className={style({ padding: 16, textAlign: 'center' })}>Nenhum aprendiz neste filtro.</div>}>
                  {(r) => {
                    const tier = routeTierOf(r.o.vg), dep = bankOfVg(r.o.vg), ms = movesetFor(r.o.vg, cat);
                    return (
                      <Row id={r.id} textValue={r.ident}>
                        <Cell>{r.sp ? specLabel(r.ident, r.sp.name) : titleCase(r.ident)}</Cell>
                        <Cell>{vgName.get(r.o.vg) ?? r.o.vg}{ownedGame(r.o.vg) ? ' (possuído)' : ''}</Cell>
                        <Cell>{METHOD_LABEL[r.o.method] ?? r.o.method}</Cell>
                        <Cell>{r.o.level ? r.o.level : '—'}</Cell>
                        <Cell>{tier === 'switch' ? 'Direto ao HOME' : tier === '3ds' ? 'Via Bank' : tier === 'legacy' ? 'Cadeia de transferência' : 'Sem rota conhecida'} · {BANK_LABEL[dep.dependency]}</Cell>
                        <Cell>{ms.mode === 'preserved' ? 'Preservado (documentado)' : ms.mode === 'unknown' ? 'Não presumido' : 'Substituído; Change Moves (documentado)'}</Cell>
                        <Cell>{r.owned && r.sp ? <Link href={livingDexHref(r.sp.identifier, r.ident)}>Possuído — abrir</Link> : r.sp ? <Link href={livingDexHref(r.sp.identifier, r.ident)}>Abrir</Link> : '—'}</Cell>
                      </Row>
                    );
                  }}
                </TableBody>
              </TableView>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="mv-sketch" className={col}>
        <h3 id="mv-sketch" className={h3}>Sketch (Smeargle)</h3>
        {view.kind === 'standard' ? (
          <p className={small}>{cat.sketch.text} <EvidenceBadge grade={cat.sketch.evidence.grade} /> {smeargle ? (smeargle.length ? `Smeargle aprende Sketch (dados importados) em: ${smeargle.map((v) => vgName.get(v) ?? v).join('; ')}.` : 'Smeargle não aprende Sketch nos dados importados.') : ''}</p>
        ) : <p className={small}>Não aplicável/não verificado para “{KIND_LABEL[view.kind]}”.</p>}
      </section>
    </div>
  );
}
