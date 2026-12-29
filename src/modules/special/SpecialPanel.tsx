import { plural } from '../../domain/text';
import { useMemo, useSyncExternalStore } from 'react';
import { Badge } from '@react-spectrum/s2/Badge';
import { Button } from '@react-spectrum/s2/Button';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Link } from '@react-spectrum/s2/Link';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import type { SpEntry } from '../../catalog/sp';
import sources from '../../catalog/seed/sources.json';
import type { Bootstrap } from '../../data/catalog';
import { controlChecked, controlLabel, nextStatus, type FillMode } from '../../domain/fill';
import { POSSESSED_STATES } from '../../domain/movedex-owned';
import {
  ACQUISITION_LABEL, BANK_LABEL, GROUP_LABEL, KIND_LABEL, STATUS_LABEL_SP, availabilityAt, candidatesFor, checkOt, daysToBankEnd, groupOf, isMarkable, type SpecimenFacts,
} from '../../domain/special';
import { subjectOf as originSubject } from '../../progress/store';
import { useApp } from '../../app/context';
import { EvidenceBadge } from '../../ui/Evidence';
import { CrossLinkPrompts } from '../../ui/CrossLink';
import { spSpecimenId } from '../../progress/special-links';
import { OT_LABEL, QR_LABEL, STATUS_BADGE, STATUS_LABEL } from './labels';

const col = style({ display: 'flex', flexDirection: 'column', gap: 8, padding: 12 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const small = style({ font: 'body-sm', margin: 0 });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const h3 = style({ font: 'heading-xs', margin: 0 });
const list = style({ margin: 0, paddingStart: 20, font: 'body-sm' });
const srcById = new Map((sources as { id: string; title: string; url: string }[]).map((s) => [s.id, s]));

interface Props { entry: SpEntry; bootstrap: Bootstrap; now: string; mode: FillMode; onClose: () => void }

/** Guia do objetivo: natureza, disponibilidade, condições, fontes e associação explícita de exemplares da Origin Living Dex. */
export default function SpecialPanel({ entry: e, bootstrap, now, mode }: Props) {
  const { special, specialLinks, store } = useApp();
  useSyncExternalStore(special.subscribe, special.getVersion);
  useSyncExternalStore(specialLinks.subscribe, specialLinks.getVersion);
  useSyncExternalStore(store.subscribe, store.getVersion);
  const av = availabilityAt(e, now);
  const st = special.statusOf(e.id);
  const species = e.dex ? bootstrap.species.find((s) => s.id === e.dex) : undefined;
  const days = daysToBankEnd(now);

  const owned = useMemo(() => {
    const byIdent = new Map(bootstrap.species.map((s) => [s.identifier, s]));
    const out: { key: string; label: string; facts: SpecimenFacts; subjectId: string; shiny?: boolean; origin?: string }[] = [];
    for (const [key, g] of store.entries()) {
      if (!POSSESSED_STATES.has(g.state)) continue;
      const sp = byIdent.get(key.split('/')[0]!);
      const origin = g.obtainedOriginId?.startsWith('game:') ? g.obtainedOriginId : undefined;
      out.push({
        key, label: `${sp?.name ?? key}${key.includes('/') ? ` (${key.split('/')[1]})` : ''}`, subjectId: originSubject(key), shiny: g.shiny, origin,
        facts: { dex: sp?.id, shiny: g.shiny, originGameId: origin, ot: { otKind: g.otKind, otName: g.otName, otAccepted: g.otAccepted } },
      });
    }
    return out.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, bootstrap.species, store.getVersion()]);

  const linked = specialLinks.specimenIdsOf(e.id);
  const candidates = e.kind === 'physical' ? owned.filter((o) => candidatesFor([e], o.facts).length > 0 && !specialLinks.isLinked(e.id, spSpecimenId(o.key))) : [];
  const ownerOf = (sid: string) => owned.find((o) => spSpecimenId(o.key) === sid);

  const mark = () => { const r = special.set(e.id, nextStatus(st, mode)); if (!r.ok) ToastQueue.negative(r.error); };
  const link = (o: (typeof owned)[number]) => {
    const r = specialLinks.link(e.id, { originKey: o.key, subjectId: o.subjectId, shiny: o.shiny, recordedOriginGameId: o.origin });
    if (!r.ok) return ToastQueue.negative(r.error);
    if (special.statusOf(e.id) !== 'registered') special.set(e.id, 'registered');
    ToastQueue.positive(`${o.label} associado a “${e.name}” e objetivo marcado como registrado (declaração sua).`);
  };
  const unlink = (sid: string) => {
    specialLinks.unlink(e.id, sid);
    if (specialLinks.isOrphanEntry(e.id) && special.statusOf(e.id) === 'registered') {
      ToastQueue.info('Objetivo sem exemplares associados; a marcação foi mantida.', { actionLabel: 'Desfazer marcação', onAction: () => { special.set(e.id, 'unassessed'); } });
    }
  };

  return (
    <div className={col}>
      <CrossLinkPrompts target={`sp:${e.id}`} />
      <div className={row}>
        <Badge variant="informative" fillStyle="subtle">{KIND_LABEL[e.kind]}</Badge>
        <Badge variant="neutral" fillStyle="subtle">{ACQUISITION_LABEL[e.acquisition]}</Badge>
        <Badge variant={STATUS_BADGE[av.status]} fillStyle="subtle">{STATUS_LABEL_SP[av.status]}</Badge>
        <Badge variant={e.bank === 'required' ? 'negative' : 'neutral'} fillStyle="subtle">{BANK_LABEL[e.bank]}</Badge>
        <Badge variant="notice" fillStyle="subtle">{GROUP_LABEL[groupOf(e)]}</Badge>
        <EvidenceBadge grade={e.evidence.grade} />
      </div>
      <div className={row}>
        <Checkbox isDisabled={!isMarkable(e)} isSelected={controlChecked(st, mode)} onChange={mark}>{controlLabel(mode)}</Checkbox>
        <span className={small}>Situação: <strong>{STATUS_LABEL[st]}</strong></span>
        {species && <span className={small}>{`#${species.id} ${species.name}`}</span>}
      </div>
      {!isMarkable(e) && <p className={muted}>{e.kind === 'temporary-form' ? 'Forma temporária: não é um exemplar armazenável; não pode ser marcada.' : 'Não verificado: fora do denominador e das operações em massa; não pode ser marcado até haver evidência.'}</p>}

      <h3 className={h3}>Disponibilidade</h3>
      <p className={small}>
        {STATUS_LABEL_SP[av.status]} (catálogo, em {e.availability.asOf}){av.reason === 'announced-opened-unverified' ? ' — a data anunciada já chegou, mas a disponibilidade e a compatibilidade com o HOME seguem não verificadas' : ''}
        {e.availability.closesAt ? ` · encerra em ${e.availability.closesAt}` : ''}{e.availability.opensOn ? ` · anunciado a partir de ${e.availability.opensOn}` : ''}. {e.availability.note ?? ''}
      </p>
      {e.bank === 'required' && <p className={small}>{av.bankClosed ? 'O prazo do Bank já passou: novos exemplares por esta via não chegam mais ao HOME. Exemplares já obtidos continuam registráveis.' : `Depende do Bank: restam ${plural(days, 'dia', 'dias')} até 26/02/2027 03:00 UTC. Um método encerrado hoje não impede registrar um exemplar que você já tenha.`}</p>}
      {e.bankNote && <p className={small}>{e.bankNote}</p>}
      {e.acquisition === 'announced-alternative' && <InlineAlert variant="notice"><AlertHeading>Alternativa futura anunciada</AlertHeading><AlertContent>Não está disponível antes do evento, não presume compatibilidade com o HOME e não substitui a origem histórica desejada.</AlertContent></InlineAlert>}

      {e.kind === 'registration-only' && e.qr && (
        <>
          <h3 className={h3}>Registro por QR Code</h3>
          <InlineAlert variant={e.qr.status === 'functional-documented' ? 'informative' : 'notice'}>
            <AlertHeading>{QR_LABEL[e.qr.status]}</AlertHeading>
            <AlertContent>
              Só registra a entrada na Pokédex; não gera exemplar físico. {e.qr.note}
              {e.qr.url ? <> <Link href={e.qr.url} target="_blank" rel="noreferrer">Abrir QR Code</Link></> : ' Nenhum QR Code é exibido.'}
              {e.qr.infoUrl && <> <Link href={e.qr.infoUrl} target="_blank" rel="noreferrer">Informações do leitor de QR (Serebii)</Link></>}
            </AlertContent>
          </InlineAlert>
        </>
      )}

      {e.howTo.length > 0 && (<><h3 className={h3}>Como obter</h3><ul className={list}>{e.howTo.map((t) => <li key={t}>{t}</li>)}</ul></>)}
      {e.conditions.length > 0 && (<><h3 className={h3}>Condições</h3><ul className={list}>{e.conditions.map((t) => <li key={t}>{t}</li>)}</ul></>)}

      <h3 className={h3}>Características do exemplar</h3>
      <ul className={list}>
        <li>{OT_LABEL[e.ot.policy]}{e.ot.name ? `: ${e.ot.name}${e.ot.tid ? ` (ID ${e.ot.tid})` : ''}` : ''}{e.ot.note ? ` — ${e.ot.note}` : ''}</li>
        {e.requires.shiny && <li>Shiny</li>}
        {e.requires.ball && <li>Poké Ball: {e.requires.ball}</li>}
        {e.requires.level && <li>Nível: {e.requires.level}</li>}
        {e.requires.nature && <li>Natureza: {e.requires.nature}</li>}
        {e.requires.ability && <li>Habilidade: {e.requires.ability}</li>}
        {e.requires.ribbon && <li>Fita: {e.requires.ribbon}</li>}
        {e.requires.name && <li>Apelido: {e.requires.name}</li>}
        {e.games.length > 0 && <li>Jogos: {e.games.join('; ')}</li>}
      </ul>

      {e.gaps.length > 0 && (<><h3 className={h3}>Lacunas e divergências</h3><ul className={list}>{e.gaps.map((t) => <li key={t}>{t}</li>)}</ul></>)}

      <h3 className={h3}>Módulos relacionados</h3>
      <div className={row}>
        {e.links.originDex && <Link href={`#/origin-living-dex?open=${encodeURIComponent(e.links.originDex)}`}>Origin Living Dex</Link>}
        {e.links.homeChallenge && <Link href="#/home-challenges">HOME Challenges</Link>}
        {e.links.ability && <Link href="#/ability-dex">Ability Dex</Link>}
        {e.links.move && <Link href="#/move-dex">Move Dex</Link>}
      </div>

      {e.kind === 'physical' && isMarkable(e) && (
        <>
          <h3 className={h3}>Exemplares associados</h3>
          <p className={muted}>Um Pokémon comum da Origin Living Dex nunca conta sozinho como especial. Associe explicitamente um exemplar que você possui; o mesmo exemplar pode satisfazer vários objetivos.</p>
          {linked.length === 0 && <p className={small}>Nenhum exemplar associado.</p>}
          <ul className={list}>
            {linked.map((sid) => {
              const o = ownerOf(sid);
              const ot = o ? checkOt(e, o.facts.ot ?? {}) : 'unknown';
              return (
                <li key={sid}>
                  {o?.label ?? sid} {e.ot.policy === 'fixed' && <Badge variant={ot === 'ok' ? 'positive' : 'notice'} fillStyle="subtle">{ot === 'ok' ? 'OT conferido' : ot === 'mismatch' ? 'OT diverge do fixo' : 'OT não declarado'}</Badge>}{' '}
                  <Button variant="secondary" size="S" onPress={() => unlink(sid)} aria-label={`Desassociar ${o?.label ?? sid}`}>Desassociar</Button> · outros objetivos deste exemplar: {specialLinks.entryIdsOf(sid).filter((x) => x !== e.id).length}
                </li>
              );
            })}
          </ul>
          <h3 className={h3}>Candidatos da sua Origin Living Dex</h3>
          {candidates.length === 0 ? <p className={small}>Nenhum exemplar possuído é compatível pelos dados declarados (espécie, shiny, origem, OT).</p> : (
            <ul className={list}>
              {candidates.slice(0, 20).map((o) => (
                <li key={o.key}>{o.label}{' '}<Button variant="secondary" size="S" onPress={() => link(o)} aria-label={`Associar ${o.label} a ${e.name}`}>Associar</Button></li>
              ))}
            </ul>
          )}
          <p className={muted}>Critérios não declarados no exemplar (Poké Ball, nível, fita etc.) exigem a sua conferência.</p>
        </>
      )}

      <h3 className={h3}>Fontes</h3>
      <ul className={list}>
        {e.evidence.sources.map((id) => { const s = srcById.get(id); return <li key={id}>{s ? <Link href={s.url} target="_blank" rel="noreferrer">{s.title}</Link> : id}</li>; })}
        {e.evidence.sources.length === 0 && <li>Nenhuma fonte consultada ({e.evidence.note ?? 'sem evidência'}).</li>}
      </ul>
      <p className={muted}>Verificado em {e.evidence.verifiedAt ?? 'não verificado'}. Fontes comunitárias não equivalem a confirmação oficial.</p>
    </div>
  );
}
