import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Badge } from '@react-spectrum/s2/Badge';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { Link } from '@react-spectrum/s2/Link';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { Tabs, TabList, Tab, TabPanel } from '@react-spectrum/s2/Tabs';
import { ToastQueue } from '@react-spectrum/s2/Toast';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import { useApp } from '../../app/context';
import { useGoal } from '../../app/hooks';
import { loadManifest, loadOrigins, loadSpeciesDetail, loadSeed, type Bootstrap, type Manifest, type SpeciesEntry } from '../../data/catalog';
import {
  ACQUISITION_LABEL, AVAILABILITY_LABEL, BANK_LABEL, FACT_LABEL, GOAL_STATE_ORDER, NOTE_LABEL, ROUTE_LABEL, STATE_LABEL, VERDICT_LABEL,
  decodeCandidates, groupOrigins, isObtainedState, originKindLabel, originLabel, originVersionIdentifier, prettify, versionNameMap,
  type Cand, type OriginOption,
} from '../../data/origins-view';
import type { SpeciesDetail } from '../../importer/types';
import type { GoalState } from '../../progress/schema';
import { EvidenceBadge } from '../../ui/Evidence';
import { Sprite } from './Sprite';

const EncounterTable = lazy(() => import('./EncounterTable'));
type Seed = typeof import('../../data/seed');

interface Loaded { options: OriginOption[]; detail: SpeciesDetail | null; seed: Seed; manifest: Manifest | null }
type Load = { status: 'loading' } | { status: 'error'; message: string } | ({ status: 'ready' } & Loaded);

const h3 = style({ font: 'heading-sm', margin: 0 });
const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const small = style({ font: 'body-sm', margin: 0 });

export default function DetailPanel({ entry, bootstrap }: { entry: SpeciesEntry; bootstrap: Bootstrap }) {
  const { store } = useApp();
  const goal = useGoal(entry.identifier);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [altIndex, setAltIndex] = useState(0);
  const [tab, setTab] = useState('obtain');

  useEffect(() => {
    let alive = true;
    setLoad({ status: 'loading' });
    Promise.all([loadOrigins(entry.identifier, entry.id), loadSpeciesDetail(entry.id), loadSeed(), loadManifest().catch(() => null)]).then(
      ([rows, detail, seed, manifest]) => alive && setLoad({ status: 'ready', options: groupOrigins(decodeCandidates(rows)), detail, seed, manifest }),
      (e: Error) => alive && setLoad({ status: 'error', message: e.message }),
    );
    return () => { alive = false; };
  }, [entry.identifier, entry.id, attempt]);

  const names = useMemo(() => versionNameMap(bootstrap.core), [bootstrap.core]);
  const region = bootstrap.core.regions.find((r) => r.id === bootstrap.core.generations.find((g) => g.id === entry.generationId)?.regionId);
  const spriteIds = useMemo(() => new Set(bootstrap.sprites.defaultFront), [bootstrap.sprites]);
  const evolvesFrom = entry.evolvesFromId ? bootstrap.species.find((s) => s.id === entry.evolvesFromId) : undefined;

  const header = (
    <div className={style({ display: 'flex', gap: 12, alignItems: 'center' })}>
      <Sprite sprites={bootstrap.sprites} ids={spriteIds} pokemonId={entry.id} size={96} />
      <div className={col}>
        <h2 className={style({ font: 'heading', margin: 0 })}>{entry.name} <span className={style({ font: 'body', color: 'neutral-subdued' })}>#{String(entry.id).padStart(4, '0')}</span></h2>
        <div className={row}>
          <Badge variant="gray" fillStyle="subtle">{`Geração ${entry.generationId}${region?.name ? ` · ${region.name}` : ''}`}</Badge>
          {entry.flags & 1 ? <Badge variant="gray" fillStyle="subtle">Bebê</Badge> : null}
          {entry.flags & 2 ? <Badge variant="gray" fillStyle="subtle">Lendário</Badge> : null}
          {entry.flags & 4 ? <Badge variant="gray" fillStyle="subtle">Mítico</Badge> : null}
        </div>
        {evolvesFrom && <p className={small}>Evolui de {evolvesFrom.name}</p>}
      </div>
    </div>
  );

  if (load.status === 'loading') {
    return <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 })}>{header}<ProgressCircle isIndeterminate aria-label="Carregando detalhes" /></div>;
  }
  if (load.status === 'error') {
    return (
      <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 })}>
        {header}
        <InlineAlert variant="negative">
          <Heading>Detalhes indisponíveis</Heading>
          <Content>{load.message}. Os detalhes são carregados sob demanda; verifique a conexão. Seu progresso não foi afetado.</Content>
        </InlineAlert>
        <ActionButton onPress={() => setAttempt((n) => n + 1)}>Tentar novamente</ActionButton>
      </div>
    );
  }

  const { options, detail, seed, manifest } = load;
  const label = (o: string) => originLabel(o, names);
  const preferred = options[0]?.origin;
  const storedOk = goal?.desiredOriginId && options.some((o) => o.origin === goal.desiredOriginId);
  const selected = storedOk ? goal!.desiredOriginId! : preferred;
  const idx = Math.max(0, options.findIndex((o) => o.origin === selected));
  const option = options[idx];
  const cand = option?.all[Math.min(altIndex, option.all.length - 1)];
  const state: GoalState = goal?.state ?? 'pending';
  const obtained = goal?.obtainedOriginId;

  const apply = (r: { ok: boolean; errors?: string[] }) => {
    if (!r.ok) ToastQueue.negative(`Não foi possível salvar: ${(r as { errors: string[] }).errors.join('; ')}`);
  };
  const choose = (origin: string) => { setAltIndex(0); apply(store.selectOrigin(entry.identifier, origin)); };
  const changeState = (next: GoalState) => {
    if (next === 'transferred' && !(cand?.hops.length)) {
      ToastQueue.negative('Não é possível marcar como transferido: não há rota de transferência conhecida para a origem e o início selecionados (lacuna de dados). Escolha outra origem/alternativa.');
      return;
    }
    apply(store.setState(entry.identifier, next, { defaultObtainedOrigin: selected, transferRouteRuleIds: next === 'transferred' ? cand?.hops : undefined }));
  };
  const optionName = (o: OriginOption) => {
    const marks = [o.origin === preferred ? 'preferencial' : '', o.origin === obtained && isObtainedState(state) ? 'obtida' : ''].filter(Boolean);
    return marks.length ? `${label(o.origin)} (${marks.join(', ')})` : label(o.origin);
  };

  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 })}>
      {header}

      <section aria-labelledby="dp-origin" className={col}>
        <h3 id="dp-origin" className={h3}>Origem</h3>
        {options.length === 0 ? (
          <InlineAlert variant="notice">
            <Heading>Sem dados de obtenção</Heading>
            <Content>Não há encontro importado, evolução herdável nem caminho complementar para esta espécie. Isso é uma lacuna de dados e <strong>não</strong> significa que a obtenção seja impossível.</Content>
          </InlineAlert>
        ) : (
          <>
            <ul className={style({ margin: 0, padding: 0, listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: 8 })} aria-label="Origens: preferencial, selecionada e obtida">
              <li className={row}><Badge variant="informative" fillStyle="outline">Preferencial</Badge><span>{label(preferred!)}</span></li>
              <li className={row}><Badge variant="blue" fillStyle="bold">Selecionada</Badge><span>{label(selected!)}{selected === preferred ? ' (igual à preferencial)' : ''}</span></li>
              <li className={row}>
                <Badge variant={isObtainedState(state) ? 'positive' : 'neutral'} fillStyle={isObtainedState(state) ? 'bold' : 'subtle'}>Obtida</Badge>
                <span>{isObtainedState(state) ? (obtained ? label(obtained) : 'origem não declarada') : 'ainda não declarada (estado ' + STATE_LABEL[state].toLowerCase() + ')'}</span>
              </li>
            </ul>
            <p className={small}>Preferencial = primeira origem na ordem do motor de regras (faixa de evidência, geração, região); não é conclusão de legalidade. Obtida = declarada por você.</p>
            {goal?.desiredOriginId && !storedOk && (
              <InlineAlert variant="notice"><Heading>Origem salva fora dos candidatos</Heading><Content>A origem selecionada anteriormente ({label(goal.desiredOriginId)}) não consta nos candidatos atuais; exibindo a preferencial. Seu dado salvo não foi alterado.</Content></InlineAlert>
            )}
            <div className={style({ display: 'flex', gap: 4, alignItems: 'end' })}>
              <ActionButton aria-label="Origem anterior" isDisabled={idx <= 0} onPress={() => choose(options[idx - 1]!.origin)}><ChevronLeft /></ActionButton>
              <Picker label="Origem selecionada" selectedKey={selected} onSelectionChange={(k) => choose(String(k))} styles={style({ flexGrow: 1, minWidth: 0 })} items={options.map((o) => ({ id: o.origin, name: optionName(o) }))}>
                {(o) => <PickerItem id={o.id}>{o.name}</PickerItem>}
              </Picker>
              <ActionButton aria-label="Próxima origem" isDisabled={idx >= options.length - 1} onPress={() => choose(options[idx + 1]!.origin)}><ChevronRight /></ActionButton>
            </div>
            <div className={row}>
              <span className={small}>Origem {idx + 1} de {options.length}</span>
              {selected !== preferred && <ActionButton size="S" onPress={() => choose(preferred!)}>Voltar à preferencial</ActionButton>}
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="dp-state" className={col}>
        <h3 id="dp-state" className={h3}>Meu progresso</h3>
        <Picker label="Estado" selectedKey={state} onSelectionChange={(k) => changeState(k as GoalState)} items={GOAL_STATE_ORDER.map((s) => ({ id: s, name: STATE_LABEL[s] }))}>
          {(s) => <PickerItem id={s.id}>{s.name}</PickerItem>}
        </Picker>
        {isObtainedState(state) && options.length > 0 && (
          <Picker label="Origem efetivamente obtida" selectedKey={obtained ?? null} placeholder="Não declarada" onSelectionChange={(k) => apply(store.setObtainedOrigin(entry.identifier, String(k)))} items={options.map((o) => ({ id: o.origin, name: label(o.origin) }))}>
            {(o) => <PickerItem id={o.id}>{o.name}</PickerItem>}
          </Picker>
        )}
        <p className={small}>Selecionar o Pokémon ou a origem não altera o estado; só você muda o estado aqui. Salvo automaticamente neste navegador.</p>
      </section>

      <Tabs aria-label="Detalhes de obtenção" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))}>
        <TabList aria-label="Seções">
          <Tab id="obtain">Obtenção</Tab>
          <Tab id="route">Rotas</Tab>
          <Tab id="forms">Formas</Tab>
          <Tab id="evidence">Fontes</Tab>
        </TabList>
        <TabPanel id="obtain">
          {option && cand ? <ObtainTab option={option} cand={cand} altIndex={altIndex} setAlt={setAltIndex} entry={entry} bootstrap={bootstrap} seed={seed} detail={detail} label={label} /> : <p className={small}>Sem candidatos.</p>}
        </TabPanel>
        <TabPanel id="route">
          {option && cand ? <RouteTab option={option} cand={cand} altIndex={altIndex} setAlt={setAltIndex} seed={seed} label={label} /> : <p className={small}>Sem candidatos.</p>}
        </TabPanel>
        <TabPanel id="forms"><FormsTab detail={detail} entry={entry} /></TabPanel>
        <TabPanel id="evidence"><EvidenceTab cand={cand} seed={seed} manifest={manifest} sprites={bootstrap.sprites} /></TabPanel>
      </Tabs>
    </div>
  );
}

// ------------------------------------------------------------------ Obtenção

function AltPicker({ option, altIndex, setAlt, label }: { option: OriginOption; altIndex: number; setAlt: (n: number) => void; label: (o: string) => string }) {
  if (option.all.length < 2) return null;
  return (
    <Picker label="Início / rota alternativa" selectedKey={String(altIndex)} onSelectionChange={(k) => setAlt(Number(k))}
      items={option.all.map((c, i) => ({ id: String(i), name: `${label(c.start)} · ${c.hops.length} salto(s)${c.bank === 'required' ? ' · depende do Bank' : ''}` }))}>
      {(o) => <PickerItem id={o.id}>{o.name}</PickerItem>}
    </Picker>
  );
}

function ObtainTab({ option, cand, altIndex, setAlt, entry, bootstrap, seed, detail, label }: {
  option: OriginOption; cand: Cand; altIndex: number; setAlt: (n: number) => void; entry: SpeciesEntry; bootstrap: Bootstrap; seed: Seed; detail: SpeciesDetail | null; label: (o: string) => string;
}) {
  const core = bootstrap.core;
  const startIdent = originVersionIdentifier(cand.start);
  const version = startIdent ? core.versions.find((v) => v.identifier === startIdent) : undefined;
  const generationId = version ? core.versionGroups.find((g) => g.id === version.versionGroupId)?.generationId : undefined;
  const encounterSpecies = cand.acquisition === 'evolution' && cand.viaSpecies ? bootstrap.species.find((s) => s.identifier === cand.viaSpecies) : cand.acquisition === 'encounter' ? entry : undefined;
  const varieties = useMemo(() => new Map((detail?.varieties ?? []).map((v) => [v.id, v.identifier])), [detail]);
  const game = seed.games.get(cand.start);
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12 })}>
      <AltPicker option={option} altIndex={altIndex} setAlt={setAlt} label={label} />
      <dl className={style({ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 12, rowGap: 8, font: 'body-sm' })}>
        <dt className={style({ fontWeight: 'bold' })}>Jogo de captura</dt>
        <dd className={style({ margin: 0 })}>{label(cand.start)} — {originKindLabel(cand.start, game?.edition)}</dd>
        <dt className={style({ fontWeight: 'bold' })}>Obtenção</dt>
        <dd className={style({ margin: 0 })}>{ACQUISITION_LABEL[cand.acquisition] ?? cand.acquisition}{cand.viaSpecies ? ` — a partir de ${prettify(cand.viaSpecies)}` : ''}</dd>
        <dt className={style({ fontWeight: 'bold' })}>Métodos</dt>
        <dd className={style({ margin: 0 })}>{cand.methods.length ? cand.methods.map(prettify).join(', ') : 'não informados'}</dd>
        <dt className={style({ fontWeight: 'bold' })}>Disponibilidade</dt>
        <dd className={style({ margin: 0 })}>{AVAILABILITY_LABEL[cand.availability] ?? cand.availability}</dd>
        <dt className={style({ fontWeight: 'bold' })}>Bank</dt>
        <dd className={style({ margin: 0 })}>{BANK_LABEL[cand.bank] ?? cand.bank}</dd>
      </dl>
      {cand.notes.map((n) => <p key={n} className={small}>{NOTE_LABEL[n] ?? n}</p>)}
      {encounterSpecies && version && generationId ? (
        <section aria-label="Locais e encontros" className={col}>
          <h4 className={style({ font: 'title-sm', margin: 0 })}>Locais e encontros — {label(cand.start)}{encounterSpecies !== entry ? ` (de ${encounterSpecies.name})` : ''}</h4>
          <Suspense fallback={<ProgressCircle isIndeterminate aria-label="Carregando encontros" />}>
            <EncounterTable speciesId={encounterSpecies.id} versionId={version.id} generationId={generationId} core={core} label={label(cand.start)} varieties={varieties} />
          </Suspense>
        </section>
      ) : (
        <InlineAlert variant="notice">
          <Heading>Sem tabela de encontros</Heading>
          <Content>{cand.acquisition === 'complementary' ? 'Este caminho vem do catálogo complementar (evento, presente, demo etc.) e não há tabela de encontros importada.' : 'Não há dados de encontro importados para este jogo.'} Isso não significa impossibilidade.</Content>
        </InlineAlert>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Rotas

const nodeLabel = (id: string, seed: Seed, label: (o: string) => string) =>
  seed.services.get(id)?.name ?? (id.startsWith('game:') || id.startsWith('version:') ? label(id) : prettify(id.slice(id.indexOf(':') + 1)));

function RouteTab({ option, cand, altIndex, setAlt, seed, label }: { option: OriginOption; cand: Cand; altIndex: number; setAlt: (n: number) => void; seed: Seed; label: (o: string) => string }) {
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12 })}>
      <AltPicker option={option} altIndex={altIndex} setAlt={setAlt} label={label} />
      <div className={row}>
        <Badge variant={cand.routeStatus === 'rule-backed' ? 'informative' : cand.routeStatus === 'blocked' ? 'negative' : 'notice'} fillStyle="subtle">{ROUTE_LABEL[cand.routeStatus] ?? cand.routeStatus}</Badge>
        <Badge variant="neutral" fillStyle="subtle">Veredito: {VERDICT_LABEL[cand.verdict] ?? cand.verdict}</Badge>
        <Badge variant={cand.bank === 'required' ? 'notice' : 'neutral'} fillStyle="subtle">{BANK_LABEL[cand.bank] ?? cand.bank}</Badge>
        <EvidenceBadge grade={cand.grade} />
      </div>
      {cand.routeStatus === 'gap' && (
        <InlineAlert variant="notice"><Heading>Rota não confirmada</Heading><Content>Nenhuma regra de transferência conhecida leva este jogo ao HOME. É lacuna de dados: a rota <strong>não</strong> é apresentada como confirmada nem como impossível.</Content></InlineAlert>
      )}
      {cand.hops.length > 0 && (
        <ol aria-label="Saltos da rota até o HOME" className={style({ margin: 0, paddingStart: 20, display: 'flex', flexDirection: 'column', gap: 12 })}>
          {cand.hops.map((id) => {
            const r = seed.rules.get(id);
            return (
              <li key={id}>
                <div className={row}>
                  <strong>{r ? `${nodeLabel(r.from, seed, label)} → ${nodeLabel(r.to, seed, label)}` : id}</strong>
                  {r ? <EvidenceBadge grade={r.evidence.grade} /> : <Badge variant="neutral" fillStyle="subtle">Regra não encontrada no catálogo</Badge>}
                </div>
                {r && (
                  <p className={small}>
                    {r.via ? `Via ${nodeLabel(r.via, seed, label)}. ` : ''}{BANK_LABEL[r.bankDependency] ?? r.bankDependency}.
                    {r.closesAt ? ` Encerra em ${new Date(r.closesAt).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })}.` : ''}
                    {r.conditions.length ? ` Condições: ${r.conditions.map((c) => ('reason' in c ? c.reason : c.kind)).join('; ')}.` : ''}
                    {r.metadataChanges.some((m) => m.kind === 'note') ? ` ${r.metadataChanges.map((m) => (m.kind === 'note' ? m.text : '')).join(' ')}` : ''}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {cand.pendingFacts.length > 0 && (
        <div>
          <h4 className={style({ font: 'title-sm', margin: 0 })}>Fatos do exemplar necessários para avaliar a rota</h4>
          <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>{cand.pendingFacts.map((f) => <li key={f}>{FACT_LABEL[f] ?? f}</li>)}</ul>
        </div>
      )}
      {option.all.length > 1 && (
        <p className={small}>{option.all.length} alternativas de início para esta origem; use o seletor acima para compará-las.</p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Formas

function FormsTab({ detail, entry }: { detail: SpeciesDetail | null; entry: SpeciesEntry }) {
  if (!detail) return <p className={small}>Sem detalhes de formas importados.</p>;
  const items = detail.varieties.flatMap((v) => v.forms.map((f) => ({ ...f, variety: v })));
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 12 })}>
      <p className={small}>A checklist é por espécie ({entry.name}). Nenhuma forma abaixo é tratada como exemplar obrigatório: a compatibilidade com o HOME não foi verificada.</p>
      <ul className={style({ margin: 0, padding: 0, listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: 8 })}>
        {items.map((f) => {
          const transient = f.kind === 'mega' || f.kind === 'battle-only';
          const isDefault = f.variety.isDefault && f.kind === 'default';
          return (
            <li key={f.id} className={row}>
              <span>{prettify(f.identifier)}</span>
              {isDefault ? <Badge variant="gray" fillStyle="subtle">Forma padrão da espécie</Badge>
                : transient ? <Badge variant="neutral" fillStyle="subtle">Transformação temporária — não é exemplar</Badge>
                : <Badge variant="notice" fillStyle="subtle">Compatibilidade desconhecida — não confirmada como obrigatória</Badge>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------ Fontes

function EvidenceTab({ cand, seed, manifest, sprites }: { cand: Cand | undefined; seed: Seed; manifest: Manifest | null; sprites: Bootstrap['sprites'] }) {
  const path = cand?.pathId ? seed.paths.get(cand.pathId) : undefined;
  const rules = (cand?.hops ?? []).map((h) => seed.rules.get(h)).filter((r): r is NonNullable<typeof r> => !!r);
  const ids = new Set<string>([...(path?.evidence.sources ?? []), ...rules.flatMap((r) => r.evidence.sources)]);
  const srcs = [...ids].map((id) => seed.sources.get(id)).filter((s): s is NonNullable<typeof s> => !!s);
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12 })}>
      {cand && (
        <p className={small}>
          Origem deste candidato: {cand.provenance === 'engine-inferred' ? 'inferida pelo motor de regras do projeto a partir dos dados importados (não é fonte externa)' : 'caminho do catálogo complementar'}. Grau de evidência: <EvidenceBadge grade={cand.grade} />
        </p>
      )}
      <h4 className={style({ font: 'title-sm', margin: 0 })}>Referências das regras desta rota</h4>
      {srcs.length === 0 ? (
        <p className={small}>Nenhuma fonte registrada para esta rota (ausente — não implica que a informação seja falsa).</p>
      ) : (
        <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm', display: 'flex', flexDirection: 'column', gap: 8 })}>
          {srcs.map((s) => (
            <li key={s.id}>
              <Link href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</Link> — {s.publisher} ({s.kind === 'official' ? 'oficial' : s.kind === 'community' ? 'comunitária' : s.kind}; consultada em {s.consultedAt})
            </li>
          ))}
        </ul>
      )}
      <h4 className={style({ font: 'title-sm', margin: 0 })}>Dados importados</h4>
      <p className={small}>
        {manifest ? `Encontros, espécies e formas: PokéAPI (CSV, revisão ${manifest.source.revision.slice(0, 10)}, BSD-3-Clause). ` : ''}
        Dados importados não são evidência de legalidade, de registro no HOME ou de transferência. Sprites: repositório PokeAPI/sprites (revisão {sprites.revision.slice(0, 10)}); arte © The Pokémon Company, carregada de fonte externa e não redistribuída por este projeto.
      </p>
    </div>
  );
}
