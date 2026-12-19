import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import { Meter } from '@react-spectrum/s2/Meter';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import './go-dex.css';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import Refresh from '@react-spectrum/s2/icons/Refresh';
import { useBootstrap } from '../../app/useCatalog';
import { Loading } from '../../app/App';
import { Sprite } from '../origin-dex/Sprite';
import { GO_BOX_SIZE, buildEntries, chunkBoxes, goProgress, nextOverride, releaseOf, type GoEntry, type ReleaseInfo } from '../../domain/go-dex';
import { useGoData } from './useGoData';

const COLS = 6;
const GRID = style({ display: 'grid', gap: 4, minWidth: 0 });
const CELL = style({
  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0, padding: 4, minWidth: 0, borderRadius: 'default', borderWidth: 1, borderStyle: 'solid',
  borderColor: { default: 'gray-300', isSent: 'accent-900', isEdited: 'orange-900' }, backgroundColor: { default: 'layer-1', isSent: 'informative-subtle', isUnavailable: 'gray-100' },
  color: 'neutral', font: 'detail-sm', cursor: 'pointer', textAlign: 'center', boxSizing: 'border-box',
});
const BOX_HEAD = style({ display: 'flex', alignItems: 'center', gap: 8, paddingX: 8, paddingY: 4, borderRadius: 'default', backgroundColor: 'gray-100', font: 'ui-sm' });
const MUTED = style({ color: 'neutral-subdued' });
const NAME = style({ maxWidth: 'full', truncate: true });

type View = 'all' | 'missing' | 'sent' | 'unreleased';
type Mode = 'mark' | 'edit';
const VIEWS: { id: View; name: string }[] = [{ id: 'all', name: 'Todos' }, { id: 'missing', name: 'Faltam (lançados)' }, { id: 'sent', name: 'Já no HOME' }, { id: 'unreleased', name: 'Não lançados' }];
const pad = (n: number) => String(n).padStart(3, '0');
const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const fmtDateTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca');
const SRC: Record<string, string> = { raid: 'reide', egg: 'ovo', event: 'evento' };

/** Living Dex dos Pokémon do GO enviados ao HOME: uma entrada por espécie (sem sexo/formas), caixas de 30, lançamentos vindos de APIs. */
export default function GoLivingDex() {
  const { data, error: dataError } = useBootstrap();
  const go = useGoData();
  const { state, cache } = go;
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('all');
  const [mode, setMode] = useState<Mode>('mark');
  const [box, setBox] = useState(0);
  const [count, setCount] = useState<1 | 2 | 3>(2);
  const [active, setActive] = useState(1);
  const gridsRef = useRef<HTMLDivElement>(null);

  const entries = useMemo(() => (data ? buildEntries(data.species, cache.species) : []), [data, cache.species]);
  const spriteIds = useMemo(() => new Set(data?.sprites.defaultFront ?? []), [data]);
  const sent = useMemo(() => new Set(state.sent), [state.sent]);
  const info = useMemo(() => new Map<number, ReleaseInfo>(entries.map((e) => [e.dex, releaseOf(e.dex, cache, state)])), [entries, cache, state]);
  const progress = useMemo(() => goProgress(entries, cache, state), [entries, cache, state]);
  const boxes = useMemo(() => chunkBoxes(entries), [entries]);
  const names = useMemo(() => new Map(entries.map((e) => [e.dex, e.name])), [entries]);

  if (dataError) return <div role="alert" className={style({ padding: 16 })}>Não foi possível carregar o catálogo: {dataError}</div>;
  if (!data || !go.ready || boxes.length === 0) return <Loading />;

  const q = query.trim().toLowerCase();
  const matches = (e: GoEntry) => {
    if (q && !e.name.toLowerCase().includes(q) && String(e.dex) !== q.replace(/^#/, '').replace(/^0+/, '')) return false;
    const r = info.get(e.dex)!;
    if (view === 'missing') return r.status !== 'unreleased' && !sent.has(e.dex);
    if (view === 'sent') return sent.has(e.dex);
    if (view === 'unreleased') return r.status === 'unreleased';
    return true;
  };
  const filtering = q !== '' || view !== 'all';
  const current = Math.min(box, boxes.length - 1);
  const shown = boxes.slice(current, current + count);

  const toggle = (e: GoEntry) => {
    const r = info.get(e.dex)!;
    if (mode === 'edit') {
      go.update((s) => {
        const o = nextOverride(s.overrides[String(e.dex)]);
        const overrides = { ...s.overrides };
        if (o) overrides[String(e.dex)] = o; else delete overrides[String(e.dex)];
        return { ...s, overrides };
      });
      return;
    }
    if (r.status === 'unreleased' && !sent.has(e.dex)) return;
    go.update((s) => ({ ...s, sent: s.sent.includes(e.dex) ? s.sent.filter((n) => n !== e.dex) : [...s.sent, e.dex].sort((a, b) => a - b) }));
  };

  const focusSlot = (b: number, slot: number) => {
    setActive(b * GO_BOX_SIZE + slot);
    requestAnimationFrame(() => gridsRef.current?.querySelector<HTMLElement>(`[data-i="${b * GO_BOX_SIZE + slot}"]`)?.focus());
  };
  const onKey = (ev: KeyboardEvent<HTMLElement>) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!el) return;
    const i = Number(el.dataset.i);
    const last = entries.length - 1;
    const to = ev.key === 'ArrowRight' ? i + 1 : ev.key === 'ArrowLeft' ? i - 1 : ev.key === 'ArrowDown' ? i + COLS : ev.key === 'ArrowUp' ? i - COLS : ev.key === 'Home' ? i - (i % COLS) : ev.key === 'End' ? Math.min(i - (i % COLS) + COLS - 1, last) : null;
    if (to === null || to < 0 || to > last) return;
    ev.preventDefault();
    const tb = Math.floor(to / GO_BOX_SIZE);
    if (tb < current || tb >= current + count) setBox(tb);
    focusSlot(tb, to % GO_BOX_SIZE);
  };

  const cellLabel = (e: GoEntry, r: ReleaseInfo) => {
    const seen = state.seen[String(e.dex)];
    return `#${pad(e.dex)} ${e.name}. ${sent.has(e.dex) ? 'No HOME. ' : ''}${r.status === 'unreleased' ? 'Não lançado no GO. ' : r.status === 'likely' ? 'Provavelmente lançado. ' : ''}${r.overridden ? 'Lançamento corrigido por você. ' : ''}${seen ? `Visto por último em ${shortDate(seen.last)}.` : ''}`;
  };

  const nowList = cache.active.map((d) => names.get(d) ?? `#${d}`);
  const upcoming = cache.upcoming.slice(0, 40);
  const boxItems = boxes.map((b, i) => ({ id: String(i), name: `Caixa ${i + 1} — #${pad(b[0]!.dex)}–#${pad(b.at(-1)!.dex)}` }));

  return (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, minWidth: 0 })}>
      <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 })}>
        <h1 className={style({ font: 'title-lg', margin: 0 })}>Pokémon GO Living Dex</h1>
        <Button variant="secondary" size="S" isPending={go.busy} onPress={() => void go.refresh(true)}><Refresh /> Atualizar dados</Button>
      </div>
      <p className={style({ margin: 0, font: 'body-sm' }) + ' ' + MUTED}>
        Uma espécie por vaga (sem sexo nem formas), em caixas de 30. Marque os Pokémon que você já enviou do GO para o HOME. Lançamentos, reides, ovos e eventos vêm de APIs públicas; atualizado em {fmtDateTime(cache.catalogAt)} (catálogo) e {fmtDateTime(cache.sightingsAt)} (aparições).
      </p>
      <Meter label="No HOME / lançados no GO" value={progress.available ? Math.round((progress.sent / progress.available) * 100) : 0} valueLabel={`${progress.sent} de ${progress.available} (${progress.missing} faltam · ${progress.total - progress.available} ainda não lançados)`} styles={style({ maxWidth: 520 })} />

      {go.problems.length > 0 && (
        <InlineAlert variant="notice"><AlertHeading>Algumas fontes não responderam</AlertHeading><AlertContent><ul className={style({ margin: 0, paddingStart: 20 })}>{go.problems.map((p) => <li key={p}>{p}</li>)}</ul>Os últimos dados em cache continuam em uso.</AlertContent></InlineAlert>
      )}
      {cache.species.length === 0 && !go.busy && (
        <InlineAlert variant="notice"><AlertHeading>Sem dados do Pokémon GO</AlertHeading><AlertContent>Ainda não foi possível baixar o Game Master. Todas as espécies aparecem como não lançadas; use «Atualizar dados» com conexão ou corrija manualmente no modo «Editar lançamento».</AlertContent></InlineAlert>
      )}
      {go.saveError && <div role="alert" className={style({ color: 'negative', font: 'body-sm' })}>Não foi possível salvar: {go.saveError}</div>}

      <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' })}>
        <SearchField aria-label="Buscar por nome ou número" value={query} onChange={setQuery} styles={style({ width: 200 })} />
        <Picker aria-label="Mostrar" selectedKey={view} onSelectionChange={(k) => setView(k as View)} items={VIEWS} styles={style({ width: 190 })}>{(v) => <PickerItem id={v.id}>{v.name}</PickerItem>}</Picker>
        <SegmentedControl aria-label="Ação ao clicar numa espécie" selectedKey={mode} onSelectionChange={(k) => setMode(k as Mode)}>
          <SegmentedControlItem id="mark">Marcar no HOME</SegmentedControlItem>
          <SegmentedControlItem id="edit">Editar lançamento</SegmentedControlItem>
        </SegmentedControl>
      </div>
      {mode === 'edit' && <p role="status" className={style({ margin: 0, font: 'body-sm' })}>Cada clique alterna: automático → lançado → não lançado → automático. Use quando um Pokémon for lançado e a fonte ainda não refletir (ou o contrário).</p>}

      <div role="group" aria-label="Navegação entre caixas" className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' })}>
        <ActionButton aria-label="Caixa anterior" isDisabled={current <= 0} onPress={() => setBox(current - 1)}><ChevronLeft /></ActionButton>
        <Picker aria-label="Ir para a caixa" selectedKey={String(current)} onSelectionChange={(k) => setBox(Number(k))} items={boxItems} styles={style({ width: 240, maxWidth: 'full' })}>{(i) => <PickerItem id={i.id}>{i.name}</PickerItem>}</Picker>
        <ActionButton aria-label="Próxima caixa" isDisabled={current >= boxes.length - 1} onPress={() => setBox(current + 1)}><ChevronRight /></ActionButton>
        <SegmentedControl aria-label="Caixas visíveis" selectedKey={String(count)} onSelectionChange={(k) => setCount(Number(k) as 1 | 2 | 3)}>
          <SegmentedControlItem id="1">1</SegmentedControlItem><SegmentedControlItem id="2">2</SegmentedControlItem><SegmentedControlItem id="3">3</SegmentedControlItem>
        </SegmentedControl>
      </div>

      <div ref={gridsRef} onKeyDown={onKey} style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))' }}>
        {shown.map((b, bi) => {
          const bIndex = current + bi;
          const done = b.filter((e) => sent.has(e.dex)).length;
          const avail = b.filter((e) => info.get(e.dex)!.status !== 'unreleased').length;
          return (
            <section key={bIndex} aria-label={`Caixa ${bIndex + 1}`} className={style({ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 })}>
              <div className={BOX_HEAD}><strong>Caixa {bIndex + 1}</strong><span className={MUTED}>#{pad(b[0]!.dex)}–#{pad(b.at(-1)!.dex)} · {done}/{avail} lançados</span></div>
              <div className={GRID} style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
                {b.map((e, si) => {
                  const idx = bIndex * GO_BOX_SIZE + si;
                  const r = info.get(e.dex)!;
                  const isSent = sent.has(e.dex);
                  const dim = (filtering && !matches(e)) || r.status === 'unreleased';
                  const seen = state.seen[String(e.dex)];
                  const live = cache.active.includes(e.dex);
                  return (
                    <button
                      key={e.dex} type="button" data-i={idx} tabIndex={idx === active ? 0 : -1} aria-pressed={mode === 'mark' ? isSent : undefined}
                      aria-label={cellLabel(e, r)} title={`${r.reason}${seen ? ` · visto por último (${SRC[seen.src]}) em ${shortDate(seen.last)}` : ''}`}
                      onClick={() => { setActive(idx); toggle(e); }} onFocus={() => setActive(idx)}
                      className={`pbl-go-cell ${CELL({ isSent, isEdited: r.overridden, isUnavailable: r.status === 'unreleased' })}`}
                      style={{ opacity: dim ? (r.status === 'unreleased' ? 0.55 : 0.35) : 1 }}
                    >
                      <span style={{ filter: r.status === 'unreleased' ? 'grayscale(1)' : undefined, display: 'flex' }}>
                        <Sprite sprites={data.sprites} ids={spriteIds} pokemonId={e.dex} size={56} />
                      </span>
                      <span className={MUTED}>#{pad(e.dex)}</span>
                      <span className={NAME}>{e.name}</span>
                      <span className={MUTED} aria-hidden="true">
                        {isSent ? '✓ HOME' : r.status === 'unreleased' ? 'não lançado' : live ? 'em jogo' : seen ? shortDate(seen.last) : r.status === 'likely' ? 'provável' : '\u00a0'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <Disclosure>
        <DisclosureTitle>Em jogo agora e em breve ({nowList.length} agora · {upcoming.length} em breve)</DisclosureTitle>
        <DisclosurePanel>
          <p className={style({ margin: 0, font: 'body-sm' })}><strong>Agora</strong> (reides, ovos e eventos em andamento): {nowList.length ? nowList.join(', ') : 'sem dados'}.</p>
          <p className={style({ margin: 0, font: 'body-sm', marginTop: 8 })}><strong>Em breve</strong>:</p>
          <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
            {upcoming.length === 0 ? <li>sem eventos futuros listados</li> : upcoming.map((u) => <li key={u.dex}>{names.get(u.dex) ?? `#${u.dex}`} — {shortDate(u.date)} ({u.event})</li>)}
          </ul>
        </DisclosurePanel>
      </Disclosure>
      <Disclosure>
        <DisclosureTitle>Fontes e limitações</DisclosureTitle>
        <DisclosurePanel>
          <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>
            <li>Lista de espécies e ícones: pokemon-go-api (Game Master do jogo), atualizado a cada 24 h ao abrir esta página. Segunda fonte: pogoapi.net (pode estar defasada: «provável» = só uma fonte indica lançamento).</li>
            <li>Reides, ovos e eventos: ScrapedDuck (dados do LeekDuck), consultados a cada hora ao abrir a página.</li>
            <li>«Visto por último» só existe a partir da primeira vez que este aplicativo observou o Pokémon; nenhuma fonte pública fornece o histórico completo. Ficam salvos no seu progresso (entram nos backups).</li>
            <li>Lançado/não lançado é inferido; sua correção manual sempre prevalece. Cache das fontes fica só neste dispositivo.</li>
          </ul>
        </DisclosurePanel>
      </Disclosure>
    </div>
  );
}
