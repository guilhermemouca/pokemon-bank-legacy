import { plural } from '../../domain/text';
import { CrossLinkPrompts } from '../../ui/CrossLink';
import { useMemo, useSyncExternalStore } from 'react';
import { Badge } from '@react-spectrum/s2/Badge';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Link } from '@react-spectrum/s2/Link';
import { TableView, TableHeader, Column, TableBody, Row, Cell } from '@react-spectrum/s2/TableView';
import { ToastQueue } from '../../app/toasts';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import type { AbCatalog } from '../../catalog/ab';
import type { Bootstrap } from '../../data/catalog';
import { controlChecked, controlLabel, nextStatus, type FillMode } from '../../domain/fill';
import {
  ABILITY_BANK_LABEL, CATEGORY_LABEL, ELIGIBILITY_LABEL, hiddenBankRowsFor, type AbilityRoute, type AbilityView, type Holder,
} from '../../domain/abilitydex';
import { evidenceLabel } from '../../domain/evidence';
import type { MethodPrefs } from '../../progress/method-prefs';
import type { ProgressStore } from '../../progress/store';
import type { RegistryStore } from '../../progress/registry-store';
import { EvidenceBadge } from '../../ui/Evidence';
import { Easiest } from '../../ui/Easiest';
import { baseVg, hopsToHome, normalCounts, rankHolders } from '../../domain/easiest';
import { BANK_BADGE, HOW_LABEL, ROUTE_BANK_LABEL, STATUS_LABEL, pretty } from './labels';

const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const small = style({ font: 'body-sm', margin: 0 });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });
const h3 = style({ font: 'heading-xs', margin: 0 });
const MAX_ROWS = 400;

interface Props { view: AbilityView; /** Todas as habilidades, para saber quantas cada Pokémon pode ter. */ views: readonly AbilityView[]; bootstrap: Bootstrap; cat: AbCatalog; methodPrefs: MethodPrefs; store: ProgressStore; abilityDex: RegistryStore; mode: FillMode; ownedSpecies: ReadonlySet<string> }

const livingDexHref = (speciesIdent: string, pokemonIdent: string) => {
  const form = pokemonIdent.startsWith(`${speciesIdent}-`) ? pokemonIdent.slice(speciesIdent.length + 1) : '';
  return `#/origin-living-dex?open=${encodeURIComponent(form ? `${speciesIdent}/${form}` : speciesIdent)}`;
};

/** Guia da habilidade: separa o que é fato dos dados, regra de item, rota derivada e hipótese; nunca presume a habilidade de um exemplar possuído. */
export default function AbilityPanel({ view, views, bootstrap, cat, methodPrefs, store, abilityDex, mode, ownedSpecies }: Props) {
  useSyncExternalStore(abilityDex.subscribe, abilityDex.getVersion);
  useSyncExternalStore(store.subscribe, store.getVersion);
  const status = abilityDex.statusOf(view.key);
  const speciesByIdent = useMemo(() => new Map(bootstrap.species.map((s) => [s.identifier, s])), [bootstrap.species]);
  const vgName = useMemo(() => {
    const map = new Map<number, string>();
    for (const g of bootstrap.core.versionGroups) map.set(g.id, bootstrap.core.versions.filter((v) => v.versionGroupId === g.id).map((v) => v.name ?? pretty(v.identifier)).join(' / ') || pretty(g.identifier));
    return map;
  }, [bootstrap.core]);
  const games = (vgs: number[]) => (vgs.length ? vgs.map((v) => vgName.get(v) ?? String(v)).join('; ') : '—');
  const holderLabel = (h: Holder) => { const sp = speciesByIdent.get(h.speciesIdentifier); return sp && h.identifier === h.speciesIdentifier ? sp.name : `${sp?.name ?? pretty(h.speciesIdentifier)} (${pretty(h.identifier)})`; };
  const { special } = view;
  const normals = useMemo(() => normalCounts(views), [views]);
  const bases = [...new Set(view.routes.filter((r) => r.holder && HOW_LABEL[r.method]).flatMap((r) => r.games.map(baseVg)))].filter((b) => hopsToHome(b) !== null);

  const routeRows = useMemo(() => {
    const list = view.routes.map((r, i) => ({ r, i, owned: r.holder ? ownedSpecies.has(r.holder.speciesIdentifier) : false }));
    list.sort((a, b) => (methodPrefs.prioritizeOwned ? Number(b.owned) - Number(a.owned) : 0) || Number(!!b.r.changesOwned) - Number(!!a.r.changesOwned) || a.i - b.i);
    return list.map((x) => ({ ...x, id: `${x.r.id}:${x.i}` }));
  }, [view.routes, ownedSpecies, methodPrefs.prioritizeOwned]);
  const holderIdents = useMemo(() => new Set(view.holders.map((h) => h.speciesIdentifier)), [view.holders]);
  const altissimo = useMemo(() => hiddenBankRowsFor(cat, holderIdents), [cat, holderIdents]);
  const patch = cat.items.find((i) => i.id === 'ability-patch')!, capsule = cat.items.find((i) => i.id === 'ability-capsule')!;
  const normalHolders = view.holders.filter((h) => h.storable && !h.hidden && h.untilGeneration === 0).length;
  const hiddenHolders = view.holders.filter((h) => h.storable && h.hidden && h.untilGeneration === 0).length;
  const pastHolders = view.holders.filter((h) => h.untilGeneration !== 0).length;
  const temporaryHolders = view.holders.filter((h) => !h.storable);

  return (
    <div className={style({ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 })}>
      <CrossLinkPrompts target={`ab:${view.key}`} />
      <div className={col}>
        <p className={small}>Identificador {view.row.identifier} (id {view.row.id}) · introduzida na geração {view.row.generationId} · {CATEGORY_LABEL[view.category]}{view.pastOnly ? ' · habilidade substituída em gerações novas' : ''}</p>
        <div className={row}>
          <Badge variant={view.eligibility === 'eligible' ? 'informative' : 'neutral'} fillStyle="subtle">{ELIGIBILITY_LABEL[view.eligibility]}</Badge>
          <Badge variant={BANK_BADGE[view.bank]} fillStyle="subtle">{ABILITY_BANK_LABEL[view.bank]}</Badge>
          <EvidenceBadge grade={view.grade} />
          <Badge variant={status === 'registered' ? 'positive' : 'neutral'} fillStyle="subtle">{STATUS_LABEL[status]}</Badge>
        </div>
        <Checkbox isSelected={controlChecked(status, mode)} onChange={() => { const r = abilityDex.set(view.key, nextStatus(status, mode)); if (!r.ok) ToastQueue.negative(r.error); }}>{`${controlLabel(mode)} — declaração sua sobre a Ability Dex do HOME`}</Checkbox>
      </div>

      <Easiest data={bootstrap} store={store} prefs={methodPrefs} bases={bases} rank={(env, storable) => rankHolders(view, normals, storable, env)}
        how={(p) => { const how = HOW_LABEL[p.method] ?? ''; return p.method === 'capture' || p.method === 'capture-legacy' ? (normals.get(p.pokemonId) === 1 ? 'única habilidade comum' : 'uma das habilidades comuns') : how; }} />

      <section aria-labelledby="ab-facts" className={col}>
        <h3 id="ab-facts" className={h3}>O que cada fato significa</h3>
        <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
          <li><strong>Existe nos dados:</strong> sim (PokéAPI{view.row.mainSeries ? '' : '; fora da série principal'}). Existir não implica registro.</li>
          <li><strong>Associação a espécies/formas:</strong> {view.holders.length ? `${plural(normalHolders, 'variedade armazenável', 'variedades armazenáveis')} com a habilidade comum, ${hiddenHolders} com Hidden Ability${pastHolders ? `, ${pastHolders} só em gerações antigas` : ''}${temporaryHolders.length ? `, ${temporaryHolders.length} Mega/forma só de batalha (não armazenável)` : ''}.` : 'nenhuma variedade nos dados.'}{view.onlyAlternateForms ? ' Só em forma(s) alternativa(s).' : ''}</li>
          <li><strong>Registro no HOME:</strong> {ELIGIBILITY_LABEL[view.eligibility]}. {view.eligibility === 'eligible' ? cat.registration.general.text : 'Fora do denominador: consultável, sem afirmar que seja ou não registrável. Não poder armazenar uma forma não prova que a habilidade seja irregistrável, e vice-versa.'}</li>
          <li><strong>Obtenção:</strong> {ABILITY_BANK_LABEL[view.bank]} ({evidenceLabel(view.grade)}). Rotas derivadas dos dados e das regras de item; não presumem distribuição uniforme nem que um exemplar possuído tenha esta habilidade.</li>
          <li><strong>Registro confirmado:</strong> {STATUS_LABEL[status]} (somente por ação sua). Registrar a habilidade não exige possuir todos os Pokémon que a têm, nem OT próprio.</li>
        </ul>
      </section>

      {special && (
        <section aria-labelledby="ab-special" className={col}>
          <h3 id="ab-special" className={h3}>Caso especial</h3>
          <div className={row}><EvidenceBadge grade={special.evidence.grade} /><span className={small}>{special.kind === 'event-exclusive' ? 'Exclusiva de evento' : special.kind === 'fused-form' ? 'Forma fundida' : special.kind === 'form-bound' ? 'Ligada a forma' : 'Variante'}{special.forbids.length ? ` · não pode ser concedida por ${special.forbids.map((x) => cat.items.find((i) => i.id === x)?.label ?? x).join(' nem por ')}` : ''}</span></div>
          <p className={small}>{special.text}</p>
          {special.routes.length > 0 && (
            <ul aria-label="Rotas próprias" className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
              {special.routes.map((r) => <li key={r.id}><strong>{r.label}</strong> — {r.text} <EvidenceBadge grade={r.evidence.grade} /> ({ROUTE_BANK_LABEL[r.bank === 'bank-required' || r.bank === '3ds-bank' ? 'bank-required' : r.bank === 'none' ? 'none' : 'unknown']}{r.games.length ? `; ${games(r.games)}` : ''})</li>)}
            </ul>
          )}
        </section>
      )}

      <section aria-labelledby="ab-items" className={col}>
        <h3 id="ab-items" className={h3}>Ability Capsule e Ability Patch</h3>
        <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
          <li><strong>{capsule.label}:</strong> {capsule.effect} Jogos: {games(capsule.games)}. <EvidenceBadge grade={capsule.evidence.grade} /></li>
          <li><strong>{patch.label}:</strong> {patch.effect} Jogos: {games(patch.games)}; volta à comum: {games(patch.returnToNormalGames ?? [])}. <EvidenceBadge grade={patch.evidence.grade} /></li>
        </ul>
      </section>

      <section aria-labelledby="ab-routes" className={col}>
        <h3 id="ab-routes" className={h3}>Rotas de obtenção ou alteração (derivadas)</h3>
        <p className={muted}>“Possuído” vem da sua Living Dex; não presume que o exemplar tenha esta habilidade. Rotas que alteram um exemplar (Capsule/Patch) valem só se ele for de uma variedade listada e estiver em um dos jogos indicados.</p>
        <span role="status" aria-live="polite" className={small}>{plural(routeRows.length, 'rota', 'rotas')}{routeRows.length > MAX_ROWS ? ` (exibindo ${MAX_ROWS})` : ''}</span>
        <div className={style({ height: 320 })}>
          <TableView aria-label={`Rotas para ${view.name}`} density="compact" overflowMode="truncate" styles={style({ width: 'full', height: 'full' })}>
            <TableHeader>
              <Column id="p" isRowHeader width={190} minWidth={120}>Pokémon / forma</Column>
              <Column id="s" width={150} minWidth={100}>Slot</Column>
              <Column id="m" width={230} minWidth={140}>Método</Column>
              <Column id="g" width={220} minWidth={120}>Jogos</Column>
              <Column id="b" width={130} minWidth={100}>Bank</Column>
              <Column id="e" width={110} minWidth={90}>Evidência</Column>
              <Column id="o" width={150} minWidth={110}>Living Dex</Column>
            </TableHeader>
            <TableBody items={routeRows.slice(0, MAX_ROWS)} renderEmptyState={() => <div className={style({ padding: 16, textAlign: 'center' })}>Nenhuma rota derivada: sem Pokémon armazenável ou sem regra verificada.</div>}>
              {({ r, owned, id }: { r: AbilityRoute; owned: boolean; id: string }) => (
                <Row id={id} textValue={r.holder ? holderLabel(r.holder) : r.label}>
                  <Cell>{r.holder ? holderLabel(r.holder) : 'Rota própria'}</Cell>
                  <Cell>{r.holder ? `${r.holder.hidden ? 'Oculta' : 'Comum'}${r.holder.untilGeneration ? ` (até a geração ${r.holder.untilGeneration})` : ''}` : '—'}</Cell>
                  <Cell>{r.label}{r.changesOwned ? ' (altera exemplar)' : ''}</Cell>
                  <Cell>{games(r.games)}</Cell>
                  <Cell>{ROUTE_BANK_LABEL[r.bank]}</Cell>
                  <Cell>{evidenceLabel(r.grade)}</Cell>
                  <Cell>{r.holder ? <Link href={livingDexHref(r.holder.speciesIdentifier, r.holder.identifier)}>{owned ? 'Possuído — abrir' : 'Abrir'}</Link> : '—'}</Cell>
                </Row>
              )}
            </TableBody>
          </TableView>
        </div>
        {temporaryHolders.length > 0 && (
          <p className={small}>Fora das rotas por não serem armazenáveis: {temporaryHolders.map((h) => `${holderLabel(h)} (${h.formClass === 'mega' ? 'Mega Evolução' : 'forma só de batalha'})`).join('; ')}.</p>
        )}
      </section>

      {altissimo.length > 0 && (
        <section aria-labelledby="ab-doc" className={col}>
          <h3 id="ab-doc" className={h3}>Documentado pela comunidade: Hidden Ability e Bank nos jogos de 3DS</h3>
          <div className={row}><EvidenceBadge grade={cat.hiddenBank.evidence.grade} /><span className={small}>Fonte: Altissimo (Bank Impacts), consultada em {cat.hiddenBank.evidence.verifiedAt}.</span></div>
          <p className={muted}>{cat.hiddenBank.note}</p>
          <ul aria-label="Espécies da tabela do Altissimo" className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
            {altissimo.map((r) => (
              <li key={`${r.target}:${r.species}:${r.formNote ?? ''}`}>
                <strong>{speciesByIdent.get(r.species)?.name ?? pretty(r.species)}</strong>{r.formNote ? ` (${r.formNote})` : ''} — {r.target === 'xy-oras' ? 'X/Y/ORAS' : 'Sun/Moon/USUM'}: {r.methods.join('; ')}
                {ownedSpecies.has(r.species) && <> · <Badge variant="informative" fillStyle="subtle">Possuído na Living Dex</Badge></>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
