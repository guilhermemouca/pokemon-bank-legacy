import { plural } from '../../domain/text';
import type { ReactNode } from 'react';
import { EditionIcon } from '../../ui/Edition';
import { RouteTile } from '../../ui/Tile';
import { Badge } from '@react-spectrum/s2/Badge';
import { Button } from '@react-spectrum/s2/Button';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { Link } from '@react-spectrum/s2/Link';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { EvidenceBadge } from '../../ui/Evidence';
import { prettify } from '../../data/origins-view';
import {
  ASSESSMENT_LABEL, BANK_DEP_LABEL, METHOD_STATUS_LABEL, MODULE_LABEL, MODULE_PATH, URGENCY_LABEL, effectiveBank, gapsOf, needLines, specimenSummary, urgencyOf, type Opportunity,
} from '../../domain/planner';
import { chanceText, levelText } from '../../data/origins-view';
import { originTaskKey } from '../../planner/task-drafts';
import { originEntryHref } from '../../app/routes';

const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const dl = style({ margin: 0, display: 'grid', gridTemplateColumns: { default: ['minmax(0, 1fr)'], md: ['minmax(120px, auto)', 'minmax(0, 1fr)'] }, columnGap: 12, rowGap: 8, font: 'body-sm' });
const dt = style({ fontWeight: 'bold' });
const dd = style({ margin: 0, paddingBottom: { default: 8, md: 0 }, minWidth: 0 });
const ul = style({ margin: 0, paddingStart: 20 });

export interface CardProps {
  face: ReactNode; o: Opportunity; now: string; expanded: boolean; onExpanded: (b: boolean) => void; inList: boolean; onAdd: () => void;
  vgLabel: (vg: number) => string; label: (origin: string) => string; encounterLoading: boolean;
}

export function bankBadge(o: Opportunity, now: string) {
  const u = urgencyOf(o, now);
  return <Badge variant={u === 0 ? 'negative' : u === 4 ? 'neutral' : u <= 2 ? 'notice' : 'positive'} fillStyle="subtle">{u === 0 ? 'Urgente — Bank' : URGENCY_LABEL[u]}</Badge>;
}

export function OpportunityCard({ face, o, now, expanded, onExpanded, inList, onAdd, vgLabel, label, encounterLoading }: CardProps) {
  const r = o.route;
  const bank = effectiveBank(o);
  const gaps = gapsOf(o);
  const enc = o.encounter;
  const mods = [...new Set(o.objectives.map((x) => x.module))];
  const originKey = originTaskKey(o.form ?? o.species, o.objectives.map((x) => x.id));
  return (
    <Disclosure isExpanded={expanded} onExpandedChange={onExpanded} styles={style({ width: 'full' })}>
      <DisclosureTitle>
        <span className="planner-art">{face}<span className={row}>
          <strong>{o.speciesName}{o.form ? ` (${prettify(o.form.split('/')[1] ?? o.form)})` : ''}</strong>
          <span className="planner-tiles">{mods.map((m) => <RouteTile key={m} id={m} size="S" />)}</span>
          <span className={muted}>{plural(o.objectives.length, 'objetivo', 'objetivos')} · {mods.map((m) => MODULE_LABEL[m]).join(', ')}</span>
          {bankBadge(o, now)}
          <Badge variant={o.assessment === 'confirmed' ? 'informative' : 'neutral'} fillStyle="subtle">{ASSESSMENT_LABEL[o.assessment]}</Badge>
          {r?.status === 'resolved' && <span className={muted}>{r.start && <EditionIcon id={r.start} />}{r.startLabel} · {plural(r.steps, 'etapa', 'etapas')}</span>}
          {o.specimensForSpecies > 1 && <Badge variant="notice" fillStyle="subtle">{`${o.specimensForSpecies} exemplares para a espécie`}</Badge>}
          {o.owned.length > 0 && <Badge variant="positive" fillStyle="subtle">Possuído relacionado</Badge>}
        </span></span>
      </DisclosureTitle>
      <DisclosurePanel>
        {expanded && (
          <div className={col}>
            <dl className={dl}>
              <dt className={dt}>Pokémon e variante</dt>
              <dd className={dd}>{o.speciesName}{o.form ? ` — forma ${prettify(o.form.split('/')[1] ?? o.form)}` : ' — variedade padrão (forma não exigida pelos objetivos)'}
                {originKey && <div><Link href={originEntryHref(originKey)}>Abrir na Origin Living Dex</Link></div>}
              </dd>
              <dt className={dt}>Objetivos potencialmente satisfeitos</dt>
              <dd className={dd}>
                <ul className={ul}>
                  {o.objectives.map((x) => (
                    <li key={x.id}>
                      <span className={row}>
                        <Link href={MODULE_PATH[x.module]}>{x.title}</Link>
                        <Badge variant={x.assessment === 'confirmed' ? 'informative' : 'neutral'} fillStyle="subtle">{ASSESSMENT_LABEL[x.assessment]}</Badge>
                        {x.module !== 'origin-living-dex' && <Badge variant="neutral" fillStyle="subtle">{METHOD_STATUS_LABEL[x.availability]}</Badge>}
                        <EvidenceBadge grade={x.grade} />
                      </span>
                      {x.action && <div className={muted}>Ação: {x.action}</div>}
                    </li>
                  ))}
                </ul>
                <p className={muted}>{specimenSummary(o)} Satisfeitos “potencialmente”: o planejador não altera o progresso; confirme em cada módulo.</p>
              </dd>
              <dt className={dt}>Jogo e local</dt>
              <dd className={dd}>
                {r?.status === 'resolved' ? <>{r.startLabel}{r.generation ? ` (geração ${r.generation})` : ''}</> : <span>{r?.message ?? 'Rota ainda não calculada.'}</span>}
                {enc?.status === 'ready' && (
                  <ul className={ul}>{enc.lines.slice(0, 12).map((l, i) => <li key={i}>{l.location}{l.area ? ` — ${l.area}` : ''}</li>)}{enc.lines.length > 12 && <li>… e mais {plural(enc.lines.length - 12, 'linha', 'linhas')}</li>}</ul>
                )}
                {encounterLoading && <span className={muted}> Carregando encontros…</span>}
                {enc && enc.status !== 'ready' && <div className={muted}>{enc.note}</div>}
              </dd>
              <dt className={dt}>Método e probabilidade de aparição</dt>
              <dd className={dd}>
                {r?.status === 'resolved' ? <>{r.methods.length ? r.methods.join(' → ') : prettify(r.category ?? 'direto')} · {r.encounterMethods.length ? r.encounterMethods.map(prettify).join(', ') : 'método de encontro não informado'}{r.viaSpecies ? ` · a partir de ${prettify(r.viaSpecies)}` : ''} · <Badge variant="neutral" fillStyle="subtle">{METHOD_STATUS_LABEL[r.methodStatus]}</Badge></> : '—'}
                {enc?.status === 'ready' && (
                  <ul className={ul}>
                    {enc.lines.slice(0, 8).map((l, i) => <li key={i}>{l.method}: {l.wild ? `aparição ${chanceText(l.chance)}` : 'sem % de aparição (não é encontro selvagem)'}{l.conditions.length ? ` · ${l.conditions.join(', ')}` : ''}</li>)}
                  </ul>
                )}
                {enc?.status === 'ready' && <div className={muted}>Probabilidade de aparição, não de captura; percentuais só se comparam dentro do mesmo grupo (jogo, local, método, condições).</div>}
                {!enc && r?.status === 'resolved' && <div className={muted}>Local, nível e probabilidade carregam ao expandir (se a rota for um encontro).</div>}
              </dd>
              <dt className={dt}>Nível necessário</dt>
              <dd className={dd}>{o.need.level ? `${o.need.level} (mínimo exigido pelos objetivos)` : 'Nenhum nível exigido pelos objetivos.'}{enc?.status === 'ready' && ` Encontros: nível ${levelText({ minLevel: Math.min(...enc.lines.map((l) => l.minLevel)), maxLevel: Math.max(...enc.lines.map((l) => l.maxLevel)) })}.`}</dd>
              <dt className={dt}>Movimentos necessários</dt>
              <dd className={dd}>
                {o.need.moves.length ? <>{o.need.moves.map(prettify).join(', ')} ({o.need.moves.length}/4)
                  <div className={muted}>{o.learnVg !== null && o.need.moves.length > 1 ? `Aprendizado individual coincide em ${vgLabel(o.learnVg)}; ordem, nível e método simultâneos não foram verificados.` : o.learnVg !== null ? `Aprendido em ${vgLabel(o.learnVg)}.` : 'Sem grupo de versões comum demonstrado.'}</div></> : 'Nenhum.'}
              </dd>
              <dt className={dt}>Habilidade necessária</dt>
              <dd className={dd}>{o.need.ability ? prettify(o.need.ability) : 'Nenhuma exigida.'}</dd>
              <dt className={dt}>OT e origem exigidos</dt>
              <dd className={dd}>
                {needLines(o.need).filter((l) => /OT/.test(l)).join('; ') || 'OT não exigido pelos objetivos.'} · Origem: {o.need.origin ? (o.need.origin.games?.length ? `exata: ${o.need.origin.games.map(label).join(' ou ')}` : `grupo ${o.need.origin.groups.map(label).join(' / ')}`) : 'não restrita pelos objetivos'}
                {r?.status === 'resolved' && r.otNote && <div className={muted}>Rota escolhida: {r.otNote} (regra geral por método; não presume o OT de exemplares existentes).</div>}
                {o.need.shiny && <div className={muted}>Exige Shiny.</div>}
              </dd>
              <dt className={dt}>Condições especiais</dt>
              <dd className={dd}>{o.need.conditions.length ? <ul className={ul}>{o.need.conditions.map((c) => <li key={c}>{c}</li>)}</ul> : 'Nenhuma informada.'}{o.objectives.flatMap((x) => x.howTo ?? []).length > 0 && <div className={muted}>Passos do catálogo: {[...new Set(o.objectives.flatMap((x) => x.howTo ?? []))].join(' · ')}</div>}</dd>
              <dt className={dt}>Rota de transferência</dt>
              <dd className={dd}>
                {r?.status === 'resolved' ? (
                  <>{[r.startLabel, ...r.hopLabels.map((h) => h.split(' → ').slice(1).join(' → '))].join(' → ')}{r.hops.length === 0 ? ' (sem regra de transferência conhecida: lacuna)' : ''}
                    <div className={muted}>Origem resultante: {r.originLabel}. {r.alternatives > 0 ? `${plural(r.alternatives, 'rota alternativa', 'rotas alternativas')} no guia da Origin Living Dex.` : ''}</div></>
                ) : '—'}
              </dd>
              <dt className={dt}>Dependência do Bank</dt>
              <dd className={dd}>{BANK_DEP_LABEL[bank]}{o.objectives.flatMap((x) => x.alternatives).map((a) => <div key={a} className={muted}>{a} (alternativa: não elimina a urgência atual)</div>)}</dd>
              <dt className={dt}>Evidência e lacunas</dt>
              <dd className={dd}>
                <span className={row}>{[...new Set(o.objectives.map((x) => x.grade))].map((g) => <EvidenceBadge key={g} grade={g} />)}{r?.evidenceNote && <span className={muted}>{r.evidenceNote}</span>}</span>
                {gaps.length ? <ul className={ul}>{gaps.map((g) => <li key={g}>{g}</li>)}</ul> : <div className={muted}>Nenhuma lacuna registrada.</div>}
              </dd>
              {o.owned.length > 0 && (<>
                <dt className={dt}>Pokémon já possuídos</dt>
                <dd className={dd}><ul className={ul}>{o.owned.map((u) => (
                  <li key={u.key}>{prettify(u.species)} ({u.state}) — {u.kind === 'evolve' ? 'precisa evoluir' : 'mesma espécie'} · origem {u.originSatisfied === 'yes' ? 'satisfaz' : u.originSatisfied === 'no' ? 'não satisfaz' : 'não avaliada'}
                    {u.actions.length > 0 && <ul className={ul}>{u.actions.map((a) => <li key={a}>{a}</li>)}</ul>}</li>
                ))}</ul></dd>
              </>)}
            </dl>
            <div className={row}>
              <Button variant="accent" isDisabled={inList} isPending={!inList && encounterLoading} onPress={onAdd}>{inList ? 'Já está na lista pessoal' : 'Adicionar à lista pessoal'}</Button>
            </div>
          </div>
        )}
      </DisclosurePanel>
    </Disclosure>
  );
}
