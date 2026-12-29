import { plural } from '../../domain/text';
import { editionItem } from '../../ui/Edition';
import { CaptureLocations } from './CaptureLocations';
import { canRank, type Spot } from '../../domain/rank-spots';
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Badge } from '@react-spectrum/s2/Badge';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { loadEncounters, loadLocations, loadSpeciesDetail, type Bootstrap, type SpeciesEntry } from '../../data/catalog';
import { describeEvolution } from '../../domain/breeding';
import { AVAILABILITY_LABEL, BANK_LABEL, FACT_LABEL, breedingNoteLabel, encounterLines, originVersionIdentifier, prettify } from '../../data/origins-view';
import { methodById } from '../../catalog/acquisition-methods';
import { CATEGORY_LABEL, CATEGORY_ORDER, bestChance, isWildLine, sortGuide, type GuideEntry } from '../../domain/guide';
import { MARKS } from '../../domain/origin-marks';
import type { GuideSort, MethodPrefs } from '../../progress/method-prefs';
import { isExecutableNow } from '../../progress/method-visibility';
import { MarkChip } from './knowledge';

const EncounterTable = lazy(() => import('./EncounterTable'));

/** Cadeia completa de evolução (da raiz aos estágios finais) com os requisitos importados (PokéAPI); carregada só com o painel aberto. */
function EvolutionRequirements({ species, bootstrap }: { species: SpeciesEntry; bootstrap: Bootstrap }) {
  const [lines, setLines] = useState<string[] | null>(null);
  useEffect(() => {
    let alive = true;
    const byId = new Map(bootstrap.species.map((x) => [x.id, x]));
    void (async () => {
      let root = species;
      for (let g = 0; g < 6 && root.evolvesFromId; g++) { const up = byId.get(root.evolvesFromId); if (!up) break; root = up; }
      const out: string[] = [];
      const walk = async (id: number, depth: number): Promise<void> => {
        if (depth > 4) return;
        const d = await loadSpeciesDetail(id);
        for (const e of d?.evolvesTo ?? []) {
          const to = byId.get(e.to);
          const req = describeEvolution(e.trigger, e.condition).join(' · ') || 'requisito não informado nos dados';
          out.push(`${byId.get(id)?.name ?? id} → ${to?.name ?? e.to}${e.to === species.id ? ' (esta espécie)' : ''}: ${req}`);
          await walk(e.to, depth + 1);
        }
      };
      await walk(root.id, 0);
      if (alive) setLines(out);
    })().catch(() => alive && setLines([]));
    return () => { alive = false; };
  }, [species, bootstrap.species]);
  if (!lines?.length) return null;
  return (
    <div className={style({ font: 'body-sm' })}>
      <p className={style({ margin: 0 })}>Cadeia de evolução (dados importados). Obter por evolução exige a pré-evolução e o requisito; uma pré-evolução transferida mantém a origem dela.</p>
      <ul className={style({ margin: 0, paddingStart: 16 })}>{lines.map((l) => <li key={l}>{l}</li>)}</ul>
    </div>
  );
}
const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const small = style({ font: 'body-sm', margin: 0 });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });

/** Escopo do guia: espécie/sexo herdam a espécie (sexo, com ressalva); forma com variedade própria só mostra encontros dela; demais = lacuna. */
export type GuideScope = 'full' | 'female' | 'variety' | 'gap';
const SORT_ITEMS: { id: GuideSort; name: string }[] = [
  { id: 'direct', name: 'Obtenção direta' }, { id: 'chance', name: 'Maior chance de aparição' }, { id: 'steps', name: 'Menos etapas' },
  { id: 'owned', name: 'Possuídos' }, { id: 'bank', name: 'Prioridade do Bank' }, { id: 'effort', name: 'Menor esforço (sem estimativa; = etapas)' },
];

interface Props {
  entries: GuideEntry[]; hidden: { byPrefs: number; byGift: number }; scope: GuideScope; species: SpeciesEntry; pokemonId: number; bootstrap: Bootstrap;
  prefs: MethodPrefs; label: (o: string) => string; selectedIndex: number; onSelect: (i: number) => void; desiredLabel: string;
}

/** Uma leitura por geração, compartilhada pelo ranking e pelos detalhes por jogo. */
function useEncounterInfo(entries: GuideEntry[], species: SpeciesEntry, pokemonId: number, core: Bootstrap['core'], enabled: boolean, onlyPokemon: boolean) {
  const [info, setInfo] = useState<{ chance: Map<string, number | null>; present: Set<string>; spots: Spot[]; source: GuideEntry[]; failed: boolean } | null>(null);
  useEffect(() => {
    if (!enabled) { setInfo(null); return; }
    let alive = true;
    void (async () => {
      const spots: Spot[] = [];
      const loaded = new Map<number,Awaited<ReturnType<typeof loadEncounters>>>();
      let failed = false;
      const loc = await loadLocations();
      const chance = new Map<string, number | null>(), present = new Set<string>();
      for (const e of entries) {
        if (!alive) return;
        if (e.acquisition !== 'encounter' && !canRank(e)) continue;
        const ident = originVersionIdentifier(e.start);
        const v = ident ? core.versions.find((x) => x.identifier === ident) : undefined;
        const gen = v ? core.versionGroups.find((g) => g.id === v.versionGroupId)?.generationId : undefined;
        const sid = e.acquisition === 'evolution' && e.viaSpecies ? undefined : species.id;
        if (!v || !gen || sid === undefined) { chance.set(e.id, null); continue; }
        let rows = loaded.get(gen);
        if (!rows) {
          try { rows = await loadEncounters(sid, gen); loaded.set(gen,rows); }
          catch { failed = true; continue; }
        }
        const lines = encounterLines(rows, v.id, core, loc).filter(l => l.pokemonId === pokemonId);
        if (canRank(e)) for (const line of lines) if (isWildLine(line.method)) spots.push({entry:e,line});
        if (lines.length) present.add(e.id);
        chance.set(e.id, bestChance(lines.map((l) => ({ wild: isWildLine(l.method), chance: l.chance }))));
      }
      if (alive) setInfo({ chance, present, spots, source:entries, failed });
    })().catch(() => alive && setInfo({ chance: new Map(), present: new Set(), spots:[], source:entries, failed:true }));
    return () => { alive = false; };
  }, [entries, species.id, pokemonId, core, enabled, onlyPokemon]);
  return info?.source === entries ? info : null;
}

export function GuideTab({ entries, hidden, scope, species, pokemonId, bootstrap, prefs, label, selectedIndex, onSelect, desiredLabel }: Props) {
  const core = bootstrap.core;
  const [sort, setSort] = useState<GuideSort>(prefs.sort);
  const [game, setGame] = useState('all');
  const [cat, setCat] = useState('all');
  const [text, setText] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const variety = scope === 'variety';
  const info = useEncounterInfo(entries, species, pokemonId, core, scope !== 'gap', variety);

  const base = useMemo(() => (variety ? entries.filter((e) => e.acquisition === 'encounter' && info?.present.has(e.id)) : entries), [entries, variety, info]);
  const filtered = useMemo(() => base.filter((e) => (game === 'all' || e.start === game) && (cat === 'all' || e.category === cat)), [base, game, cat]);
  const sorted = useMemo(() => sortGuide(filtered, sort, { chance: info?.chance, prioritizeOwned: prefs.prioritizeOwned, preferOwnOt: prefs.preferOwnOt }), [filtered, sort, info, prefs.prioritizeOwned, prefs.preferOwnOt]);
  const byCat = useMemo(() => CATEGORY_ORDER.map((c) => [c, sorted.filter((e) => e.category === c)] as const).filter(([, l]) => l.length), [sorted]);
  const games = useMemo(() => [...new Set(base.map((e) => e.start))], [base]);
  const cats = useMemo(() => [...new Set(base.map((e) => e.category))], [base]);

  if (scope === 'gap') {
    return (
      <div className={style({ paddingTop: 12 })}>
        <InlineAlert variant="notice">
          <Heading>Sem dados de obtenção específicos desta forma</Heading>
          <Content>Os encontros, origens e rotas da espécie-base ({species.name}) <strong>não</strong> são herdados por esta forma: não há regra de herança verificada. Trata-se de lacuna de dados, não de impossibilidade. Dados específicos poderão ser adicionados por importação ou complemento.</Content>
        </InlineAlert>
      </div>
    );
  }
  if (variety && !info) return <div className={style({ paddingTop: 12 })}><ProgressCircle isIndeterminate aria-label="Carregando encontros da variedade" /></div>;

  const gameItems = [{ id: 'all', name: 'Todos os jogos' }, ...games.map((g) => ({ id: g, name: label(g) }))];
  const catItems = [{ id: 'all', name: 'Todas as categorias' }, ...cats.map((c) => ({ id: c as string, name: CATEGORY_LABEL[c] }))];
  const idx = (e: GuideEntry) => entries.indexOf(e);

  return (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12 })}>
      {scope === 'female' && <InlineAlert variant="notice"><Heading>Sexo: dados da espécie</Heading><Content>Encontros da espécie-base valem para exemplares fêmeas, mas a proporção de sexo não foi verificada: percentuais não são exibidos.</Content></InlineAlert>}
      {variety && <p className={muted}>Somente encontros desta variedade (PokéAPI). Rotas de transferência são as da espécie e não foram verificadas para a forma.</p>}
      {!info && <p className={muted} role="status">Comparando locais de captura…</p>}
      {info?.failed && <p role="alert" className={muted}>Não foi possível carregar todos os encontros. Confira a conexão e reabra o painel.</p>}
      {!!info?.spots.length && <CaptureLocations key={species.identifier+desiredLabel} spots={info.spots} label={label} target={desiredLabel} hideChance={scope==='female'} showRoute={e=>onSelect(idx(e))}/>}
      <h4 className={style({font:'title-sm',margin:0})}>Métodos e rotas por jogo</h4>
      <div className={row}>
        <Picker aria-label="Ordenar o guia" selectedKey={sort} onSelectionChange={(k) => setSort(k as GuideSort)} styles={style({ width: 200 })} items={SORT_ITEMS}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
        <Picker aria-label="Filtrar por jogo" selectedKey={game} onSelectionChange={(k) => setGame(String(k))} styles={style({ width: 160 })} items={gameItems}>{editionItem}</Picker>
        <Picker aria-label="Filtrar por método" selectedKey={cat} onSelectionChange={(k) => setCat(String(k))} styles={style({ width: 170 })} items={catItems}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
        <SearchField aria-label="Filtrar locais e condições" placeholder="Local ou condição" value={text} onChange={setText} styles={style({ width: 170 })} />
      </div>
      {sort === 'chance' && !info && <ProgressCircle isIndeterminate aria-label="Calculando chances" />}
      {sorted.length === 0 && (
        <InlineAlert variant="notice"><Heading>Nenhum método para exibir</Heading><Content>Não há método compatível com esta origem nos dados atuais ou os filtros/preferências o ocultam{hidden.byPrefs ? ` (${plural(hidden.byPrefs, 'oculto', 'ocultos')} pelas Configurações)` : ''}. Isso não significa impossibilidade.</Content></InlineAlert>
      )}
      {byCat.map(([c, list]) => (
        <section key={c} aria-label={CATEGORY_LABEL[c]} className={col}>
          <h4 className={style({ font: 'title-sm', margin: 0 })}>{CATEGORY_LABEL[c]} ({list.length})</h4>
          {list.map((e) => {
            const ident = originVersionIdentifier(e.start);
            const version = ident ? core.versions.find((v) => v.identifier === ident) : undefined;
            const generationId = version ? core.versionGroups.find((g) => g.id === version.versionGroupId)?.generationId : undefined;
            const expanded = open.has(e.id);
            const defs = e.methodIds.map(methodById).filter((m): m is NonNullable<ReturnType<typeof methodById>> => !!m);
            const mk = MARKS[e.mark];
            return (
              <Disclosure key={e.id} isExpanded={expanded} onExpandedChange={(v) => setOpen((s) => { const n = new Set(s); if (v) n.add(e.id); else n.delete(e.id); return n; })} styles={style({ width: 'full' })}>
                <DisclosureTitle>
                  <span className={row}>
                    <span>{label(e.start)}</span>
                    <Badge variant="neutral" fillStyle="subtle">{e.directness === 'direct' ? 'Direta' : `Indireta · ${plural(e.steps, 'etapa', 'etapas')}`}</Badge>
                    {e.owned === true && <Badge variant="positive" fillStyle="subtle">Possuo</Badge>}
                    {e.owned === false && <Badge variant="gray" fillStyle="subtle">Não possuo</Badge>}
                    {sort === 'chance' && info?.chance.get(e.id) != null && <Badge variant="informative" fillStyle="subtle">{`até ${info.chance.get(e.id)}% de aparição`}</Badge>}
                  </span>
                </DisclosureTitle>
                <DisclosurePanel>
                  <div className={col}>
                    <dl className={style({ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 12, rowGap: 4, font: 'body-sm' })}>
                      <dt className={style({ fontWeight: 'bold' })}>Origem resultante</dt>
                      <dd className={style({ margin: 0, display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' })}>
                        {e.receivers.map((r) => label(r)).join(' / ')} <MarkChip origin={e.origin} mark={e.mark} kind="obtained" /> {e.mark !== 'none' && <span className={muted}>{mk.name}</span>}
                      </dd>
                      <dt className={style({ fontWeight: 'bold' })}>Rota</dt>
                      <dd className={style({ margin: 0 })}>{[label(e.start), ...defs.map((d) => d.name), 'Pokémon Bank', 'Pokémon HOME'].join(' → ')}{e.hops.length === 0 ? ' (sem regra de transferência conhecida: lacuna)' : ''}</dd>
                      <dt className={style({ fontWeight: 'bold' })}>Obtenção</dt>
                      <dd className={style({ margin: 0 })}>{e.encounterMethods.length ? e.encounterMethods.map(prettify).join(', ') : 'não informada'}{e.viaSpecies ? ` · a partir de ${prettify(e.viaSpecies)}` : ''}</dd>
                      <dt className={style({ fontWeight: 'bold' })}>Disponibilidade</dt>
                      <dd className={style({ margin: 0 })}>{AVAILABILITY_LABEL[e.availability] ?? e.availability}{defs.some((d) => !isExecutableNow(d)) ? ' · inclui método não executável hoje' : ''}</dd>
                      <dt className={style({ fontWeight: 'bold' })}>Bank</dt>
                      <dd className={style({ margin: 0 })}>{BANK_LABEL[e.bank] ?? e.bank}</dd>
                    </dl>
                    {e.best.notes.map((n) => <p key={n} className={small}>{breedingNoteLabel(n) ?? n}</p>)}
                    {e.best.pendingFacts.length > 0 && <p className={small}>Requisitos do exemplar a conferir: {e.best.pendingFacts.map((f) => FACT_LABEL[f] ?? f).join('; ')}.</p>}
                    {defs.flatMap((d) => d.requirements.map((r) => `${d.name}: ${r}`)).map((r) => <p key={r} className={small}>{r}</p>)}
                    {expanded && e.acquisition === 'evolution' && <EvolutionRequirements species={species} bootstrap={bootstrap} />}
                    <ActionRow index={idx(e)} selected={selectedIndex === idx(e)} onSelect={onSelect} />
                    {expanded && (e.acquisition === 'encounter' || e.acquisition === 'evolution' || e.acquisition === 'complementary') && version && generationId && e.acquisition !== 'evolution' ? (
                      <Suspense fallback={<ProgressCircle isIndeterminate aria-label="Carregando encontros" />}>
                        <EncounterTable speciesId={species.id} versionId={version.id} generationId={generationId} core={core} label={label(e.start)} onlyPokemonId={variety ? pokemonId : undefined} filter={text} hidePercent={scope === 'female'} />
                      </Suspense>
                    ) : expanded ? <p className={muted}>{e.acquisition === 'evolution' ? 'Obtida por evolução: veja os encontros da pré-evolução.' : e.acquisition === 'breeding' ? 'Obtida por reprodução: sem tabela de encontros; veja as notas acima (genitores, Ditto, hipótese de origem).' : 'Sem tabela de encontros importada (lacuna, não impossibilidade).'}</p> : null}
                  </div>
                </DisclosurePanel>
              </Disclosure>
            );
          })}
        </section>
      ))}
      {(hidden.byPrefs > 0 || hidden.byGift > 0) && (
        <p className={muted}>
          {hidden.byPrefs > 0 ? `${plural(hidden.byPrefs, 'método oculto', 'métodos ocultos')} pelas preferências (Configurações → Métodos e recursos de obtenção). ` : ''}
          {hidden.byGift > 0 ? `${plural(hidden.byGift, 'presente ou distribuição de origem equivalente oculto', 'presentes ou distribuições de origem equivalente ocultos')} (opt-in nas Configurações). ` : ''}
          Ocultar não apaga nada.
        </p>
      )}
      <p className={muted}>
        Todos os métodos cuja <strong>origem resultante</strong> satisfaz «{desiredLabel}», qualquer que seja o jogo ou serviço de início.
        A chance é de <em>aparição</em> do encontro (não de captura com Poké Ball) e nunca é somada entre jogos, métodos, locais ou condições.
      </p>
    </div>
  );
}

function ActionRow({ index, selected, onSelect }: { index: number; selected: boolean; onSelect: (i: number) => void }) {
  return <div><ActionButton size="S" isQuiet={!selected} onPress={() => onSelect(index)}>{selected ? 'Rota exibida na aba Transferência' : 'Ver rota em Transferência'}</ActionButton></div>;
}
