import { plural } from '../../domain/text';
import { EditionIcon, editionItem } from '../../ui/Edition';
import { FamilySummary, useFamily } from './family-context';
import { GigantamaxToggle } from './GigantamaxToggle';
import { dexTarget, candidateFits, ancestorId, introductionGroup } from '../../domain/dex-target';
import { ownOtNotes } from '../../domain/own-ot';
import { ProgressIcon } from './ProgressIcon';
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Badge } from '@react-spectrum/s2/Badge';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { Link } from '@react-spectrum/s2/Link';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { Button } from '@react-spectrum/s2/Button';
import { applicableProfiles } from '../../progress/trainer-profiles';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { Tabs, TabList, Tab, TabPanel } from '@react-spectrum/s2/Tabs';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import { useApp } from '../../app/context';
import { BANK_DEADLINE } from '../../domain/special';
import { originTaskDraftHref } from '../../app/routes';
import { useGoal, useProgressVersion } from '../../app/hooks';
import { loadManifest, loadOrigins, loadSpeciesDetail, loadSeed, type Bootstrap, type Manifest, type SpeciesEntry } from '../../data/catalog';
import {
  ACQUISITION_LABEL, AVAILABILITY_LABEL, BANK_LABEL, FACT_LABEL, GOAL_STATE_ORDER, NOTE_LABEL, ROUTE_LABEL, STATE_LABEL, VERDICT_LABEL,
  decodeCandidates, isObtainedState, originKindLabel, originLabel, originVersionIdentifier, prettify, versionNameMap,
  type Cand, type OriginOption,
} from '../../data/origins-view';
import { locationText, type BoxEntry, type BoxLayout } from '../../domain/boxes';
import { groupOptions } from '../../domain/origin-groups';
import { CUSTOM_EQUIVALENCES, evaluateOrigin, groupById, groupOf } from '../../domain/origin-equivalence';
import { entryOrigin } from '../../domain/entry-origin';
import { buildGuide, sortGuide, type GuideEntry } from '../../domain/guide';
import { MARKS } from '../../domain/origin-marks';
import { GuideTab, type GuideScope } from './GuideTab';
import { MarkChip } from './knowledge';
import { SpecimenForm } from './SpecimenForm';
import type { SpeciesDetail } from '../../importer/types';
import type { GoalState } from '../../progress/schema';
import { CrossLinkPrompts } from '../../ui/CrossLink';
import { EvidenceBadge } from '../../ui/Evidence';
import { FALLBACK_TEXT, Sprite, spriteSource } from './Sprite';
import './hunt.css';
import { undoable } from './mobile';

/** A aba escolhida permanece ao passar para o Pokémon seguinte. */
let lastTab = 'obtain';

type Seed = typeof import('../../data/seed');

interface Loaded { options: OriginOption[]; cands: Cand[]; detail: SpeciesDetail | null; seed: Seed; manifest: Manifest | null }
type Load = { status: 'loading' } | { status: 'error'; message: string } | ({ status: 'ready' } & Loaded);

const h3 = style({ font: 'heading-sm', margin: 0 });
const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const small = style({ font: 'body-sm', margin: 0 });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const pickedLine = style({ font: 'body', margin: 0, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' });

interface PanelProps { entry: BoxEntry; species: SpeciesEntry; bootstrap: Bootstrap; layout: BoxLayout; inDialog?: boolean; onSelect: (key: string) => void; onLocate: (key: string) => void; onNextMissing?: () => void }

export default function DetailPanel({ entry, species, bootstrap, layout, inDialog, onSelect, onLocate, onNextMissing }: PanelProps) {
  const { store, methodPrefs, profiles } = useApp();
  const key = entry.key;
  const preferred = dexTarget(entry);
  const ancestor = bootstrap.species.find(s => s.id === ancestorId(entry));
  const source = ancestor && (entry.kind === 'form' || entry.speciesId === 866) ? ancestor : species;
  const methods = ownOtNotes(entry, preferred);
  const goal = useGoal(key);
  useProgressVersion();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [altIndex, setAltIndex] = useState(0);
  const [tab, setTabState] = useState(lastTab);
  const setTab = (next: string) => { lastTab = next; setTabState(next); };

  useEffect(() => {
    let alive = true;
    setLoad({ status: 'loading' });
    Promise.all([loadOrigins(source.identifier, source.id), loadSpeciesDetail(species.id), loadSeed(), loadManifest().catch(() => null)]).then(
      ([rows, detail, seed, manifest]) => {
        const candidates = decodeCandidates(rows).filter(c => candidateFits(entry, c.origin, c.pathId));
        const cands = source.id === species.id ? candidates : candidates.map(c => ({
          ...c, acquisition:'evolution', viaSpecies:c.viaSpecies ?? source.identifier,
          grade: c.grade === 'unverified' || c.grade === 'conflicting' ? c.grade : 'inferred',
        }));
        if (alive) setLoad({ status: 'ready', options: groupOptions(cands, o => groupOf(o).id), cands, detail, seed, manifest });
      },
      (e: Error) => alive && setLoad({ status: 'error', message: e.message }),
    );
    return () => { alive = false; };
  }, [source.identifier, source.id, species.id, attempt, key]);

  const names = useMemo(() => versionNameMap(bootstrap.core), [bootstrap.core]);
  // Escopo de herança: formas NÃO herdam encontros/origens da espécie-base sem regra aplicável (D-024).
  const scope: GuideScope = entry.kind === 'species' ? 'full' : entry.kind === 'female' ? 'female' : entry.pokemonId !== entry.speciesId ? 'variety' : 'gap';

  const chosenGroup = goal?.desiredOriginId ? groupOf(goal.desiredOriginId).id : undefined;
  const guide = useMemo(() => {
    if (load.status !== 'ready') return { entries: [] as GuideEntry[], hidden: { byPrefs: 0, byGift: 0 }, desired: undefined as string | undefined };
    const desired = chosenGroup ?? preferred;
    if (!desired) return { entries: [] as GuideEntry[], hidden: { byPrefs: 0, byGift: 0 }, desired };
    const g = buildGuide(load.cands, { desired, prefs: methodPrefs });
    return { entries: sortGuide(g.entries, methodPrefs.sort, { prioritizeOwned: methodPrefs.prioritizeOwned, preferOwnOt: methodPrefs.preferOwnOt }), hidden: g.hidden, desired };
  }, [load, scope, preferred, chosenGroup, methodPrefs]);
  const spriteIds = useMemo(() => new Set(bootstrap.sprites.defaultFront), [bootstrap.sprites]);
  const locs = layout.locations.get(key) ?? [];
  const primary = locs.find((l) => !l.alias) ?? locs[0];
  const evolvesFrom = useFamily()?.byKey.get(key)?.members.find(m=>m.entry.key===key)?.parent;
  const siblings = [...layout.entries.values()].filter((e) => e.speciesId === species.id && e.key !== key);
  const dexNumber = `#${String(species.id).padStart(4, '0')}`;
  const state: GoalState = goal?.state ?? 'pending';
  const selected = guide.desired;
  const option = load.status === 'ready' ? load.options.find(o => o.origin === selected) : undefined;
  const cand = guide.entries[Math.min(altIndex, Math.max(guide.entries.length - 1, 0))]?.best ?? option?.best;
  const apply = (r: { ok: boolean; errors?: string[] }) => {
    if (!r.ok) ToastQueue.negative(`Não foi possível salvar: ${r.errors?.join('; ') ?? 'erro desconhecido'}`);
  };
  const changeState = (next: GoalState) => {
    if (next === 'transferred' && !cand?.hops.length) {
      ToastQueue.negative(load.status === 'ready'
        ? 'Escolha uma origem com rota conhecida antes de marcar como transferido.'
        : 'Carregue o guia de transferência antes de marcar como transferido.');
      return;
    }
    const r = store.setState(key, next, { transferRouteRuleIds: next === 'transferred' ? cand?.hops : undefined });
    if (r.ok) undoable(store, `${entry.label}: ${STATE_LABEL[next]}.`);
    else apply(r);
  };

  const header = (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 12, padding: 12, borderRadius: 'lg', backgroundColor: 'layer-2', borderWidth: 1, borderStyle: 'solid', borderColor: 'gray-200' })}>
    <div className={inDialog ? 'hunt-head' : 'hunt-head hunt-head-tall'}>
      <div className={style({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 })}>
        <div className="hunt-ball"><Sprite sprites={bootstrap.sprites} ids={spriteIds} pokemonId={entry.pokemonId} fallbackId={entry.speciesId} size={96} female={entry.kind === 'female'} formKey={entry.formKey} /></div>
        {entry.kind !== 'species' && spriteSource(spriteIds, entry.pokemonId, entry.speciesId, true, entry.kind === 'female', entry.formKey) !== 'own' && <span className={muted} title={FALLBACK_TEXT}>Sprite da espécie-base (substituto)</span>}
      </div>
      <div className="hunt-info">
        {!inDialog && <h2 className={style({ font: 'heading', margin: 0 })}>{entry.label} <span className={muted}>{dexNumber}</span></h2>}
        <div className={row}>
          <Badge variant="gray" fillStyle="subtle">{`Geração ${species.generationId}`}</Badge>
          {species.flags & 1 ? <Badge variant="gray" fillStyle="subtle">Bebê</Badge> : null}
          {species.flags & 2 ? <Badge variant="gray" fillStyle="subtle">Lendário</Badge> : null}
          {species.flags & 4 ? <Badge variant="gray" fillStyle="subtle">Mítico</Badge> : null}
        </div>
        {primary && (
          <div className={row + ' hunt-where'}>
            <span className={small}>{locationText(primary)}</span>
            <ActionButton size="S" isQuiet onPress={() => onLocate(key)}>Ver na caixa</ActionButton>
            <ActionButton size="S" isQuiet onPress={async () => {
              try { await navigator.clipboard.writeText(`${dexNumber} ${entry.label} · ${locationText(primary)}`); ToastQueue.positive('Posição copiada.'); }
              catch { ToastQueue.info('Não foi possível copiar; selecione o texto da posição.'); }
            }}>{inDialog ? 'Copiar' : 'Copiar posição'}</ActionButton>
          </div>
        )}
        {locs.filter((l) => l !== primary).map((l) => <p key={l.boxId} className={muted}>Também aparece em {locationText(l)} (mesmo objetivo, sem duplicar progresso)</p>)}
        {ancestor && <p className={muted}>Origem via {ancestor.name} · {groupOf(preferred).label}. Confira o jogo da evolução antes de transferir.</p>}
        {evolvesFrom && <p className={muted}>Evolui de {evolvesFrom}</p>}
      </div>
    </div>
      <div className="hunt-steps" role="group" aria-label="Etapa da caça">
        {([['pending', 'Falta'], ['planned', 'Caçando'], ['obtained', 'Obtido'], ['registration_confirmed', 'HOME']] as const).map(([id, name]) =>
          <ToggleButton key={id} isEmphasized isSelected={id === (state === 'transferred' ? 'obtained' : state)} onChange={() => { if (id !== (state === 'transferred' ? 'obtained' : state)) changeState(id); }}>{name}</ToggleButton>)}
      </div>
      <div className={style({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 })}>
        {(onNextMissing || (!inDialog && !isObtainedState(state))) && <Button variant="accent" onPress={() => {
          if (!isObtainedState(state)) {
            const r = store.setState(key, 'obtained');
            if (!r.ok) { apply(r); return; }
            undoable(store, `${entry.label} obtido.`);
          }
          onNextMissing?.();
        }}>{isObtainedState(state) ? 'Próximo faltante' : onNextMissing ? 'Peguei! Próximo' : 'Peguei!'}</Button>}
        {entry.gigantamaxEligible && <GigantamaxToggle entry={entry} expanded />}
      </div>
    </div>
  );
  const progress = (
    <section aria-labelledby="dp-state" className={col}>
      <CrossLinkPrompts target={`old:${key}`} />
      <div className={row}>
        <h3 id="dp-state" className={h3}>Meu progresso</h3>
        <span role="status" className={small}>{STATE_LABEL[state]}</span>
      </div>
      {!isObtainedState(state) && <p className={muted}>Registrar no HOME também registra a obtenção.</p>}
      <Picker label="Ajustar etapa" selectedKey={state} onSelectionChange={(k) => changeState(k as GoalState)} items={[...GOAL_STATE_ORDER].reverse().map((s) => ({ id: s, name: STATE_LABEL[s] }))}>
        {(s) => <PickerItem id={s.id}>{s.name}</PickerItem>}
      </Picker>
      <Link href={originTaskDraftHref(key, `Verificar ${entry.label}`)}>Criar tarefa para este objetivo</Link>
    </section>
  );
  const related = siblings.length > 0 && (
    <Disclosure>
      <DisclosureTitle>{`Outros objetivos desta espécie (${siblings.length})`}</DisclosureTitle>
      <DisclosurePanel><SiblingsList siblings={siblings} layout={layout} stateOf={(id) => store.stateOf(id)} onSelect={onSelect} /></DisclosurePanel>
    </Disclosure>
  );
  const speciesNote = entry.kind !== 'species' && (
    <InlineAlert variant="notice">
      <Heading>{entry.kind === 'female' ? 'Objetivo de sexo' : 'Objetivo de forma'}</Heading>
      <Content>Este objetivo tem estado e origem próprios e <strong>não herda</strong> automaticamente os encontros de {species.name}. {entry.kind === 'female' ? 'Sexo: usa a espécie com ressalva (proporção de sexo não verificada).' : entry.pokemonId !== entry.speciesId ? 'Exibe só encontros desta variedade (PokéAPI).' : 'Não há dados específicos desta forma (lacuna).'} Compatibilidade com o HOME: não confirmada individualmente.</Content>
    </InlineAlert>
  );

  if (load.status === 'loading') {
    return <div className={style({ paddingY: 16, paddingX: { default: 16, isInDialog: 0 }, display: 'flex', flexDirection: 'column', gap: 12 })({ isInDialog: !!inDialog })}>{header}{progress}{related}<ProgressCircle isIndeterminate aria-label="Carregando guia de obtenção" /></div>;
  }
  if (load.status === 'error') {
    return (
      <div className={style({ paddingY: 16, paddingX: { default: 16, isInDialog: 0 }, display: 'flex', flexDirection: 'column', gap: 12 })({ isInDialog: !!inDialog })}>
        {header}
        {progress}
        {related}
        <InlineAlert variant="negative">
          <Heading>Guia de obtenção indisponível</Heading>
          <Content>{load.message}. Verifique a conexão para carregar o guia.</Content>
        </InlineAlert>
        <ActionButton onPress={() => setAttempt((n) => n + 1)}>Tentar novamente</ActionButton>
      </div>
    );
  }

  const { options, detail, seed, manifest } = load;
  const label = (o: string) => (o.startsWith('group:') ? groupById(o)?.label ?? o : originLabel(o, names));
  const groups = [...new Set([preferred, ...(ancestor ? [introductionGroup(entry)] : []), ...methods.map(m => m.group), ...options.map(o => o.origin), ...(chosenGroup ? [chosenGroup] : [])])];
  const storedOk = groups.includes(chosenGroup ?? '') && (chosenGroup === preferred || (ancestor && chosenGroup === introductionGroup(entry)) || methods.some(m => m.group === chosenGroup) || options.some(o => o.origin === chosenGroup));
  const gIdx = groups.indexOf(selected ?? preferred);
  const selInfo = selected ? groupOf(selected) : null;
  const obtained = goal?.obtainedOriginId;
  const ev = isObtainedState(state) ? evaluateOrigin(selected, obtained, methodPrefs.equivalences) : null;
  const eo = entryOrigin(goal, preferred ?? null, methodPrefs.equivalences);
  const choose = (origin: string) => { setAltIndex(0); apply(store.selectOrigin(key, origin)); };
  const originSection = (
      <section aria-labelledby="dp-origin" className={col}>
        <h3 id="dp-origin" className={h3}>Origem desejada</h3>
        {groups.length > 0 && (
          <>
            {selInfo ? (
              <p className={pickedLine}>
                <MarkChip origin={selected} mark={eo.desiredMark} kind="desired" /><strong>{selInfo.label}</strong>
                {selected === preferred ? <span className={muted}>· preferencial</span> : preferred ? <span className={muted}>· preferencial: {label(preferred)}</span> : null}
              </p>
            ) : (
              <InlineAlert variant="notice"><Heading>Origem desejada não definida</Heading><Content>Escolha um grupo de origem.</Content></InlineAlert>
            )}
            {selInfo && <p className={muted}>{selInfo.platform}{selInfo.region && <> · <EditionIcon id={selInfo.region} region />{selInfo.region}</>}{selInfo.generation ? ` · Geração ${selInfo.generation}` : ''} · {MARKS[selInfo.mark].name}{gIdx >= 0 ? ` · grupo ${gIdx + 1} de ${groups.length}` : ''}</p>}
            {goal?.desiredOriginId && !storedOk && (
              <InlineAlert variant="notice"><Heading>Origem salva fora dos candidatos</Heading><Content>A origem selecionada anteriormente ({label(groupOf(goal.desiredOriginId).id)}) não tem rota estruturada neste grupo. Seu dado salvo não foi alterado.</Content></InlineAlert>
            )}
            <div className={style({ display: 'flex', gap: 4, alignItems: 'end' })}>
              <ActionButton aria-label="Grupo de origem anterior" isDisabled={gIdx <= 0} onPress={() => choose(groups[gIdx - 1]!)}><ChevronLeft /></ActionButton>
              <Picker label="Grupo de origem" selectedKey={selected ?? null} placeholder="Escolher grupo" onSelectionChange={(k) => choose(String(k))} styles={style({ flexGrow: 1, minWidth: 0, maxWidth: 'full' })}
                items={groups.map(id => ({id, name: label(id)}))}>
                {editionItem}
              </Picker>
              <ActionButton aria-label="Próximo grupo de origem" isDisabled={gIdx >= groups.length - 1} onPress={() => choose(groups[gIdx + 1]!)}><ChevronRight /></ActionButton>
            </div>
            {selInfo && selInfo.members.length > 0 && (
              <Disclosure styles={style({ width: 'full' })}>
                <DisclosureTitle>{`Jogos do grupo (${selInfo.members.filter((m) => !m.includes(' ')).length})`}</DisclosureTitle>
                <DisclosurePanel>
                  <p className={small}>Estes jogos pertencem ao grupo. A disponibilidade do exemplar depende do método e da versão.</p>
                  <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
                    {selInfo.members.map((m) => <li key={m}>{m.includes(' ') ? `${m} — não verificado: não conta como membro` : label(`game:${m.endsWith(':vc') ? `${m.slice(0, -3)}-vc` : m}`)}</li>)}
                  </ul>
                  {selInfo.pending?.length ? <p className={muted}>Pendente de verificação: {selInfo.pending.join('; ')}.</p> : null}
                </DisclosurePanel>
              </Disclosure>
            )}
            {chosenGroup && preferred && selected !== preferred && <div><ActionButton size="S" onPress={() => apply(store.selectOrigin(key, undefined))}>Voltar à preferencial</ActionButton></div>}
          </>
        )}
      </section>
  );
  const first = guide.entries[0];
  const trainers = selected ? applicableProfiles(profiles, selected) : [];
  const trainer = trainers[0]?.name ?? profiles.nickname;
  const daysLeft = Math.floor((Date.parse(BANK_DEADLINE) - Date.now()) / 86_400_000);
  const summary = !isObtainedState(state) && selInfo && <dl className="hunt-summary" aria-label="Resumo da caça">
    <div><dt>Onde</dt><dd><EditionIcon id={first?.start ?? selected!} name={label(first?.start ?? selected!)} />{label(first?.start ?? selected!)}</dd></div>
    <div><dt>Caminho</dt><dd>{first ? `${first.directness === 'direct' ? 'Direto' : 'Indireto'} · ${first.steps} ${first.steps === 1 ? 'etapa' : 'etapas'}` : 'Sem rota no catálogo'}</dd></div>
    <div data-warn={(first && BANK_LABEL[first.bank]?.startsWith('Depende')) || undefined}><dt>Bank</dt><dd>{!first ? '—' : BANK_LABEL[first.bank] ?? first.bank}{first && BANK_LABEL[first.bank]?.startsWith('Depende') && daysLeft > 0 ? ` · ${daysLeft} dias` : ''}</dd></div>
    <div><dt>OT</dt><dd>{trainer ?? <Link href="#/profile">Cadastrar</Link>}</dd></div>
  </dl>;

  return (
    <div className={style({ paddingX: { default: 16, isInDialog: 0 }, paddingTop: 0, paddingBottom: 16, display: 'flex', flexDirection: 'column', gap: 16 })({ isInDialog: !!inDialog })}>
      {header}
      {summary}
      {speciesNote}
      {methods.length > 0 && <section className={col} aria-label="Como obter">
        <h3 className={h3}>{entry.key === 'greninja/battle-bond' ? 'Battle Bond · OT fixo' : 'Como obter · prioridade ao seu OT'}</h3>
        {methods.map(({group,method},i) => <div key={i} style={{borderInlineStart:'3px solid currentColor',paddingInlineStart:10}}>
          <strong><EditionIcon id={group} />{label(group)}</strong>
          <p className={small}>{method}</p>
          {group !== selected && <ActionButton size="S" onPress={() => choose(group)}>Usar esta origem</ActionButton>}
        </div>)}
        <span className={muted}>Guia parcial de referência. Verifique as condições de OT e de forma antes da captura. Eventos e pesquisas podem exigir acesso anterior. A disponibilidade da transferência é avaliada à parte.</span>
      </section>}
      <Tabs aria-label="Detalhes de obtenção" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))}>
        <TabList aria-label="Seções">
          <Tab id="obtain">Como obter</Tab>
          <Tab id="alts">Alternativas</Tab>
          <Tab id="route">Transferência</Tab>
          <Tab id="evidence">Fontes</Tab>
        </TabList>
        <TabPanel id="obtain">
          {!guide.entries.length ? <p className={small}>Sem rota detalhada para este grupo no catálogo de encontros.</p> : (
            <GuideTab entries={guide.entries} hidden={guide.hidden} scope={scope} species={species} pokemonId={entry.pokemonId} bootstrap={bootstrap} prefs={methodPrefs} label={label}
              selectedIndex={altIndex} onSelect={(i) => { setAltIndex(i); setTab('route'); }} desiredLabel={selInfo?.label ?? 'origem não definida'} />
          )}
        </TabPanel>
        <TabPanel id="alts"><AlternativesTab options={options} selected={selected} choose={choose} label={label} /></TabPanel>
        <TabPanel id="route">
          {cand ? <RouteTab entries={guide.entries} cand={cand} altIndex={altIndex} setAlt={setAltIndex} seed={seed} label={label} /> : <p className={small}>Sem rota para exibir.</p>}
        </TabPanel>
        <TabPanel id="evidence">
          <EvidenceTab cand={cand} seed={seed} manifest={manifest} sprites={bootstrap.sprites} />
          {detail && <p className={muted}>Variedades da espécie na PokéAPI: {detail.varieties.length}. Nenhuma é presumida armazenável no HOME; a seleção das caixas é uma especificação curada e não verificada.</p>}
        </TabPanel>
      </Tabs>
      {inDialog ? <Disclosure><DisclosureTitle>Meu progresso</DisclosureTitle><DisclosurePanel>{progress}</DisclosurePanel></Disclosure> : progress}
      {related}
      <FamilySummary id={entry.key} onSelect={onSelect}/>

      {inDialog ? <Disclosure><DisclosureTitle>Origem desejada</DisclosureTitle><DisclosurePanel>{originSection}</DisclosurePanel></Disclosure> : originSection}

      {isObtainedState(state) && (
        <section aria-labelledby="dp-specimen" className={col}>
          <h3 id="dp-specimen" className={h3}>Exemplar obtido</h3>
          <SpecimenForm goal={goal} desired={selected} profiles={profiles} eq={methodPrefs.equivalences} onChange={(d) => apply(store.setSpecimen(key, d))} />
          {ev?.verdict === 'different' && (
            <InlineAlert variant="notice"><Heading>Origem obtida difere da desejada</Heading><Content>O exemplar fica registrado como obtido ({obtained ? label(obtained) : ''}), mas o objetivo de origem ({selInfo?.label}) <strong>não</strong> está cumprido. Marca desejada: {MARKS[eo.desiredMark].name}; obtida: {eo.obtainedMark ? MARKS[eo.obtainedMark].name : '—'}.</Content></InlineAlert>
          )}
          {ev?.verdict === 'satisfied' && (
            <p className={small}>{ev.via === 'custom-equivalence' ? `Aceita pela equivalência personalizada «${CUSTOM_EQUIVALENCES.find((e) => e.id === ev.equivalenceId)?.label ?? ''}»; o jogo de origem registrado (${obtained ? label(obtained) : ''}) não foi alterado.` : `Origem obtida (${obtained ? label(obtained) : ''}) pertence ao grupo desejado.`} {eo.obtainedMark && <MarkChip origin={obtained} mark={eo.obtainedMark} kind="obtained" />}</p>
          )}
        </section>
      )}

    </div>
  );
}

// ------------------------------------------------------------------ Alternativas e objetivos da espécie

function AlternativesTab({ options, selected, choose, label }: { options: OriginOption[]; selected: string | undefined; choose: (o: string) => void; label: (o: string) => string }) {
  if (options.length <= 1) return <p className={small}>Não há outros grupos de origem conhecidos para esta espécie.</p>;
  return (
    <ul className={style({ margin: 0, padding: 0, paddingTop: 12, listStyleType: 'none', display: 'flex', flexDirection: 'column', gap: 12 })}>
      {options.map((o) => {
        const g = groupOf(o.origin);
        return (
          <li key={o.origin} className={col}>
            <div className={row}>
              <MarkChip origin={o.origin} mark={g.mark} kind="desired" />
              <strong className={style({ font: 'title-sm' })}>{label(o.origin)}</strong>
              <ActionButton size="S" isQuiet={o.origin !== selected} onPress={() => choose(o.origin)} aria-pressed={o.origin === selected}>{o.origin === selected ? 'Selecionada' : 'Selecionar'}</ActionButton>
            </div>
            <span className={muted}>{g.platform}{g.region && <> · <EditionIcon id={g.region} region />{g.region}</>}{g.generation ? ` · Geração ${g.generation}` : ''} · {plural(o.all.length, 'caminho de obtenção', 'caminhos de obtenção')}</span>
          </li>
        );
      })}
    </ul>
  );
}

function SiblingsList({ siblings, layout, stateOf, onSelect }: { siblings: BoxEntry[]; layout: BoxLayout; stateOf: (k: string) => GoalState; onSelect: (k: string) => void }) {
  if (!siblings.length) return null;
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 12 })}>
      <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm', display: 'flex', flexDirection: 'column', gap: 4 })}>
        {siblings.slice(0, 40).map((s) => {
          const l = layout.locations.get(s.key)?.[0];
          return <li key={s.key}><Link onPress={() => onSelect(s.key)}>{s.label}</Link>{` · ${STATE_LABEL[stateOf(s.key)]}`}{l ? ` · ${locationText(l)}` : ''}</li>;
        })}
      </ul>
      {siblings.length > 40 && <p className={muted}>e mais {siblings.length - 40}.</p>}
    </div>
  );
}

// ------------------------------------------------------------------ Obtenção

function AltPicker({ entries, altIndex, setAlt, label }: { entries: GuideEntry[]; altIndex: number; setAlt: (n: number) => void; label: (o: string) => string }) {
  if (entries.length < 2) return null;
  return (
    <Picker label="Início da rota" selectedKey={String(Math.min(altIndex, entries.length - 1))} onSelectionChange={(k) => setAlt(Number(k))}
      items={entries.map((e, i) => ({ id: String(i), game: e.start, name: `${label(e.start)} · ${e.directness === 'direct' ? 'direta' : 'indireta'} · ${plural(e.steps, 'etapa', 'etapas')}${e.bank === 'required' ? ' · Bank' : ''}` }))}>
      {editionItem}
    </Picker>
  );
}

// ------------------------------------------------------------------ Rotas

const nodeLabel = (id: string, seed: Seed, label: (o: string) => string) =>
  seed.services.get(id)?.name ?? (id.startsWith('game:') || id.startsWith('version:') ? label(id) : prettify(id.slice(id.indexOf(':') + 1)));

function RouteTab({ entries, cand, altIndex, setAlt, seed, label }: { entries: GuideEntry[]; cand: Cand; altIndex: number; setAlt: (n: number) => void; seed: Seed; label: (o: string) => string }) {
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 12 })}>
      <AltPicker entries={entries} altIndex={altIndex} setAlt={setAlt} label={label} />
      <div className={row}>
        <Badge variant={cand.routeStatus === 'rule-backed' ? 'informative' : cand.routeStatus === 'blocked' ? 'negative' : 'notice'} fillStyle="subtle">{ROUTE_LABEL[cand.routeStatus] ?? cand.routeStatus}</Badge>
        <Badge variant="neutral" fillStyle="subtle">{`Veredito: ${VERDICT_LABEL[cand.verdict] ?? cand.verdict}`}</Badge>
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
                  <Disclosure styles={style({ width: 'full' })}>
                    <DisclosureTitle>Detalhes da regra</DisclosureTitle>
                    <DisclosurePanel><p className={small}>
                    {r.via ? `Via ${nodeLabel(r.via, seed, label)}. ` : ''}{BANK_LABEL[r.bankDependency] ?? r.bankDependency}.
                    {r.closesAt ? ` Encerra em ${new Date(r.closesAt).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })}.` : ''}
                    {r.conditions.length ? ` Condições: ${r.conditions.map((c) => ('reason' in c ? c.reason : c.kind)).join('; ')}.` : ''}
                    {r.metadataChanges.some((m) => m.kind === 'note') ? ` ${r.metadataChanges.map((m) => (m.kind === 'note' ? m.text : '')).join(' ')}` : ''}
                  </p></DisclosurePanel>
                  </Disclosure>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {cand.pendingFacts.length > 0 && (
        <Disclosure styles={style({ width: 'full' })}>
          <DisclosureTitle>{`Fatos do exemplar necessários para avaliar a rota (${cand.pendingFacts.length})`}</DisclosureTitle>
          <DisclosurePanel>
            <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>{cand.pendingFacts.map((x) => <li key={x}>{FACT_LABEL[x] ?? x}</li>)}</ul>
          </DisclosurePanel>
        </Disclosure>
      )}
      {entries.length > 1 && <p className={small}>{entries.length} inícios compatíveis com a origem desejada; use o seletor acima para comparar as rotas.</p>}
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
          Origem deste candidato: {cand.provenance === 'engine-inferred' ? 'deduzida pelas regras do projeto a partir dos dados importados (não é uma fonte externa)' : 'caminho do catálogo complementar'}. Grau de evidência: <EvidenceBadge grade={cand.grade} />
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
