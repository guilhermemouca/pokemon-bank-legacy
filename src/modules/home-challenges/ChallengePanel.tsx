import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@react-spectrum/s2/Badge';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { Link } from '@react-spectrum/s2/Link';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { ToastQueue } from '@react-spectrum/s2/Toast';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { useChallengeVersion, useProgressVersion } from '../../app/hooks';
import type { HcChallenge } from '../../catalog/hc';
import { loadOrigins, loadSeed, type Bootstrap } from '../../data/catalog';
import { BANK_LABEL, decodeCandidates, originLabel, versionNameMap } from '../../data/origins-view';
import {
  availabilityOf, bankInfoOf, completionOf, evaluateChallenge, exactGameOf, leavesOf, lifecycleOf, tiersOf,
  type EvalContexts, type LeafDetail,
} from '../../domain/challenges';
import { buildGuide, sortGuide, CATEGORY_LABEL as GUIDE_CATEGORY, type GuideEntry } from '../../domain/guide';
import { isMissing } from '../../domain/evidence';
import { NO_EQUIVALENCES } from '../../domain/origin-equivalence';
import type { MethodPrefs } from '../../progress/method-prefs';
import type { TransferRule } from '../../catalog/schema';
import { STATE_LABEL } from '../../data/origins-view';
import { controlChecked, nextStatus } from '../../domain/fill';
import { EvidenceBadge } from '../../ui/Evidence';
import { COMPLETION_LABEL, CONTINUITY_LABEL, LIFECYCLE_HELP, LIFECYCLE_LABEL, SECTION_LABEL, CATEGORY_LABEL } from './labels';

type Seed = Awaited<ReturnType<typeof loadSeed>>;
const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const small = style({ font: 'body-sm', margin: 0 });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const h3 = style({ font: 'title-sm', margin: 0 });
const STATUS_TEXT = { satisfied: 'Sim', unsatisfied: 'Não', unknown: 'Desconhecido' } as const;
const STATUS_VARIANT = { satisfied: 'positive', unsatisfied: 'neutral', unknown: 'notice' } as const;

interface Props { challenge: HcChallenge; bootstrap: Bootstrap; seed: Seed; rules: readonly TransferRule[]; contexts: EvalContexts; speciesName: (s: string) => string; methodPrefs: MethodPrefs }

export default function ChallengePanel({ challenge: c, bootstrap, seed, rules, contexts, speciesName, methodPrefs }: Props) {
  const { challenges, fillPrefs } = useApp();
  const fillMode = fillPrefs.modules['home-challenges'].mode;
  useChallengeVersion(); useProgressVersion();
  const ev = evaluateChallenge(c, contexts);
  const leaves = leavesOf(c.requirement, contexts);
  const bank = bankInfoOf(c, rules);
  const life = lifecycleOf(c);
  const confirmed = challenges.confirmedTiers(c.id);
  const completion = completionOf(c, confirmed);
  const names = useMemo(() => versionNameMap(bootstrap.core), [bootstrap.core]);
  const gameLabel = (g: string) => seed.games.get(g)?.title ?? g;
  const actionIds = leaves.filter((l) => l.requirement.kind === 'action').map((l) => (l.requirement as { actionId: string }).actionId);
  const availability = availabilityOf(c, Object.fromEntries([...seed.actions].map(([k, a]) => [k, a.deadline])), challenges.isActionDone, new Date());

  return (
    <div className={style({ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 })}>
      <div className={col}>
        <h2 className={style({ font: 'heading-sm', margin: 0 })}>{c.label}</h2>
        <p className={small}>Texto da tarefa (como listado pela fonte): <em>{c.taskText}</em></p>
        <p className={muted}>{c.officialName && isMissing(c.officialName) ? 'Nome oficial no app: não verificado.' : ''} Seção da fonte: {SECTION_LABEL[c.section]} · {CATEGORY_LABEL[c.category]}</p>
        <div className={row}>
          <Badge variant={life === 'active' ? 'positive' : life === 'legacy' ? 'notice' : 'neutral'} fillStyle="subtle">{LIFECYCLE_LABEL[life]}</Badge>
          <Badge variant={completion === 'completed' ? 'positive' : 'neutral'} fillStyle="subtle">{COMPLETION_LABEL[completion]}</Badge>
          <EvidenceBadge grade={c.evidence.grade} />
        </div>
        <p className={muted}>{LIFECYCLE_HELP[life]}</p>
        {c.note && <p className={small}>{c.note}</p>}
      </div>

      <section aria-labelledby="hc-bank" className={col}>
        <h3 id="hc-bank" className={h3}>Bank e continuidade</h3>
        <div className={row}>
          <Badge variant={bank.continuity === 'direct-bank-action' ? 'negative' : bank.continuity === 'existing-specimens' ? 'notice' : 'neutral'} fillStyle="subtle">{CONTINUITY_LABEL[bank.continuity]}</Badge>
          <Badge variant="neutral" fillStyle="subtle">{BANK_LABEL[bank.dependency]}</Badge>
          {bank.grade && <EvidenceBadge grade={bank.grade} />}
        </div>
        <p className={muted}>
          {bank.basis === 'declared' ? 'Dado documentado no catálogo (fonte comunitária).' : bank.basis === 'derived' ? 'Hipótese derivada das regras de transferência do catálogo (jogos de origem → HOME); não é declaração da fonte do desafio.' : 'Não há dados para determinar.'}
          {bank.continuity === 'existing-specimens' && ' Exemplares já transferidos ao HOME continuam valendo; novas transferências do Bank só até o encerramento do serviço.'}
          {availability === 'closed' && ' O prazo da ação direta no Bank já passou.'}
          {availability === 'open-until-deadline' && ' A ação direta no Bank ainda está dentro do prazo oficial.'}
        </p>
      </section>

      <section aria-labelledby="hc-req" className={col}>
        <h3 id="hc-req" className={h3}>Requisitos individuais</h3>
        <p className={muted}>Possuir ≠ satisfazer o requisito ≠ concluir. Avaliação com o jogo de origem exato; equivalências personalizadas e exigência de OT próprio da Living Dex não se aplicam aqui.</p>
        {ev.progress.total > 0 && <p className={small} role="status">Requisitos registrados (declarados na Living Dex): {ev.progress.done} de {ev.progress.total} · Posse declarada: {ev.possessionProgress.done} de {ev.possessionProgress.total}</p>}
        <ul className={style({ listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 })}>
          {leaves.map((l, i) => <li key={i}><Leaf leaf={l} bootstrap={bootstrap} names={names} gameLabel={gameLabel} speciesName={speciesName} methodPrefs={methodPrefs} seed={seed} /></li>)}
        </ul>
        {actionIds.map((a) => (
          <Checkbox key={a} isSelected={challenges.isActionDone(a)} onChange={(v) => { const r = challenges.setActionDone(a, v); if (!r.ok) ToastQueue.negative(r.error); }}>
            {`Ação realizada: ${seed.actions.get(a)?.label ?? a}${seed.actions.get(a)?.deadline ? ` (prazo ${seed.actions.get(a)!.deadline})` : ''}`}
          </Checkbox>
        ))}
      </section>

      <section aria-labelledby="hc-done" className={col}>
        <h3 id="hc-done" className={h3}>Conclusão confirmada no HOME</h3>
        <p className={muted}>Registro manual: marque somente depois de ver a conquista concluída no HOME. Isso não altera a Living Dex nem é inferido dela.</p>
        {tiersOf(c).map((t) => {
          const lvl = c.levels.find((l) => l.tier === t);
          const at = challenges.confirmedAt(c.id, t);
          const st = challenges.statusOfTier(c.id, t);
          const lvlText = c.levels.length ? `Nível ${t}${lvl?.target ? ` (alvo ${lvl.target})` : ''}` : 'Desafio';
          return (
            <Checkbox key={t} isSelected={controlChecked(st, fillMode)} onChange={() => { const r = challenges.setTierStatus(c.id, t, nextStatus(st, fillMode)); if (!r.ok) ToastQueue.negative(r.error); }}>
              {fillMode === 'registered' ? `${lvlText} confirmado no HOME` : `${lvlText} falta no HOME (pendente)`} — situação: {st === 'registered' ? 'registrado' : st === 'pending' ? 'pendente' : 'não avaliado'}{at && st === 'registered' ? ` (em ${at})` : ''}
            </Checkbox>
          );
        })}
        {challenges.lastError && <InlineAlert variant="negative"><Heading>Falha ao gravar</Heading><Content>{challenges.lastError}</Content></InlineAlert>}
      </section>

      <section aria-labelledby="hc-src" className={col}>
        <h3 id="hc-src" className={h3}>Fontes e evidência</h3>
        <ul className={style({ margin: 0, paddingStart: 16 })}>
          {c.evidence.sources.map((s) => { const src = seed.sources.get(s); return <li key={s} className={small}>{src ? <Link href={src.url} target="_blank" rel="noreferrer">{src.title}</Link> : s} {src ? `(${src.publisher}, consultada em ${src.consultedAt})` : ''}</li>; })}
        </ul>
        {c.evidence.note && <p className={muted}>{c.evidence.note}</p>}
        <p className={muted}>Recompensas e imagens não são catalogadas. Alguns desafios só aparecem no app após progresso parcial: oculto não significa impossível.</p>
      </section>
    </div>
  );
}

function Leaf({ leaf, bootstrap, names, gameLabel, speciesName, methodPrefs, seed }: { leaf: LeafDetail; bootstrap: Bootstrap; names: ReadonlyMap<string, string>; gameLabel: (g: string) => string; speciesName: (s: string) => string; methodPrefs: MethodPrefs; seed: Seed }) {
  const { store } = useApp();
  const r = leaf.requirement;
  if (r.kind === 'unverified') return <div className={col}><p className={small}>Requisito não verificado: {r.text}</p><Badge variant="neutral" fillStyle="subtle">Não verificado</Badge></div>;
  if (r.kind === 'action') return <div className={col}><p className={small}>Ação: {seed.actions.get(r.actionId)?.label ?? r.actionId}</p><Badge variant={STATUS_VARIANT[leaf.registered]} fillStyle="subtle">{`Ação feita: ${STATUS_TEXT[leaf.registered]}`}</Badge></div>;
  if (r.kind !== 'registered') return null;
  const key = r.subjectId.replace(/^species:/, '');
  const goal = store.get(key);
  const origins = r.originGameIds;
  return (
    <div className={col}>
      <div className={row}>
        <strong>{speciesName(r.subjectId)}</strong>
        <Link href={`#/origin-living-dex?open=${encodeURIComponent(key)}`}>Abrir na Origin Living Dex</Link>
      </div>
      <p className={small}>{origins ? `Origem exata: ${origins.map(gameLabel).join(' ou ')}` : 'Origem: qualquer'}{r.viaServiceId ? ` · via ${seed.services.get(r.viaServiceId)?.name ?? r.viaServiceId}` : ''}</p>
      <div className={row}>
        <Badge variant={STATUS_VARIANT[leaf.possessed]} fillStyle="subtle">{`Posse: ${STATUS_TEXT[leaf.possessed]}`}</Badge>
        <Badge variant={STATUS_VARIANT[leaf.registered]} fillStyle="subtle">{`Registrado no HOME (declarado): ${STATUS_TEXT[leaf.registered]}`}</Badge>
      </div>
      <p className={muted}>
        Na Living Dex: {STATE_LABEL[goal?.state ?? 'pending']}{goal?.obtainedOriginId ? ` · origem obtida declarada: ${exactGameOf(goal.obtainedOriginId) ? gameLabel(exactGameOf(goal.obtainedOriginId)!) : goal.obtainedOriginId}` : ' · sem origem obtida declarada'}.
        {leaf.possessed !== 'satisfied' && goal && goal.obtainedOriginId && origins && !origins.includes(exactGameOf(goal.obtainedOriginId) ?? '') ? ' A origem declarada não é uma das exigidas.' : ''}
      </p>
      {origins && <LeafGuide key={r.subjectId} speciesKey={key} bootstrap={bootstrap} names={names} required={origins} methodPrefs={methodPrefs} />}
    </div>
  );
}

/** Guia de obtenção reutilizado (mesmo motor e preferências de recursos da Living Dex), restrito às origens EXATAS do desafio. */
function LeafGuide({ speciesKey, bootstrap, names, required, methodPrefs }: { speciesKey: string; bootstrap: Bootstrap; names: ReadonlyMap<string, string>; required: readonly string[]; methodPrefs: MethodPrefs }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'ready' | 'error'; entries: GuideEntry[]; hidden: number; error?: string }>({ status: 'idle', entries: [], hidden: 0 });
  const sp = bootstrap.species.find((s) => s.identifier === speciesKey);
  useEffect(() => {
    if (!open || !sp) return;
    let alive = true;
    setState((s) => (s.status === 'ready' ? s : { ...s, status: 'loading' }));
    loadOrigins(sp.identifier, sp.id).then((rows) => {
      if (!alive) return;
      const g = buildGuide(decodeCandidates(rows), { desired: required[0]!, prefs: methodPrefs, eq: NO_EQUIVALENCES });
      const exact = new Set(required);
      const entries = g.entries.filter((e) => [e.origin, ...e.receivers].some((o) => exact.has(exactGameOf(o) ?? '')));
      setState({ status: 'ready', entries: sortGuide(entries, methodPrefs.sort, { prioritizeOwned: methodPrefs.prioritizeOwned, preferOwnOt: methodPrefs.preferOwnOt }).slice(0, 6), hidden: g.hidden.byPrefs });
    }, (e: Error) => alive && setState({ status: 'error', entries: [], hidden: 0, error: e.message }));
    return () => { alive = false; };
  }, [open, sp, required, methodPrefs]);
  return (
    <Disclosure isExpanded={open} onExpandedChange={setOpen}>
      <DisclosureTitle>Como obter (guia de obtenção)</DisclosureTitle>
      <DisclosurePanel>
        {state.status === 'loading' && <ProgressCircle isIndeterminate aria-label="Carregando guia" />}
        {state.status === 'error' && <InlineAlert variant="negative"><Heading>Falha ao carregar</Heading><Content>{state.error}</Content></InlineAlert>}
        {state.status === 'ready' && (state.entries.length === 0
          ? <p className={small}>Nenhum caminho conhecido para a origem exata com as suas preferências de recursos ({state.hidden} oculto(s) por preferências). Lacuna de dados, não impossibilidade.</p>
          : <ul className={style({ margin: 0, paddingStart: 16 })}>
            {state.entries.map((e) => <li key={e.id} className={small}>{`${GUIDE_CATEGORY[e.category]}: início em ${originLabel(e.start, names)} → origem ${originLabel(e.origin, names)} · ${e.steps} salto(s) · ${BANK_LABEL[e.bank] ?? e.bank}`}</li>)}
          </ul>)}
        <p className={muted}>As preferências de recursos (Configurações) valem aqui; equivalências personalizadas da Living Dex não são aplicadas.</p>
      </DisclosurePanel>
    </Disclosure>
  );
}
