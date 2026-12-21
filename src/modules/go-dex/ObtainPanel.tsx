import { useEffect, useState, type Ref } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { evolutionCost, hitsFor, type EvoCost, type GoCache, type ReleaseInfo } from '../../domain/go-dex';

const API = 'https://pokemon-go-api.github.io/pokemon-go-api/api/pokedex/id';
const pad = (n: number) => String(n).padStart(3, '0');
const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const FORM: Record<string, string> = { ALOLA: 'de Alola', GALARIAN: 'de Galar', HISUIAN: 'de Hisui', PALDEA: 'de Paldea' };
const MUTED = style({ color: 'neutral-subdued' });
const memo = new Map<number, Promise<unknown>>(); // requisições em voo/concluídas deduplicadas por sessão
const fetchSpecies = (dex: number, signal: AbortSignal) => {
  let p = memo.get(dex);
  if (!p) {
    p = fetch(`${API}/${dex}.json`, { signal }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<unknown>; });
    memo.set(dex, p);
    p.catch(() => memo.delete(dex));
  }
  return p;
};

type Evo = { state: 'idle' } | { state: 'loading' } | { state: 'error'; msg: string } | { state: 'done'; cost: EvoCost | null };
const panel = style({ display: 'flex', flexDirection: 'column', gap: 4, padding: { default: 12, isBare: 0 }, borderRadius: 'lg', backgroundColor: { default: 'informative-subtle', isBare: 'transparent' }, minWidth: 0 });


/** Como obter uma espécie que falta: aparições atuais e futuras (ScrapedDuck/LeekDuck, no cache) + evolução (pokemon-go-api, sob demanda). */
export function ObtainPanel({ panelRef, dex, name, info, cache, evo, names, onClose, bare }: {
  panelRef: Ref<HTMLElement>; dex: number; name: string; info: ReleaseInfo; cache: GoCache; evo: ReadonlyMap<number, number>; names: ReadonlyMap<number, string>; onClose: () => void;
  /** Dentro do diálogo: título e botão de fechar já vêm do diálogo. */
  bare?: boolean;
}) {
  const parent = evo.get(dex);
  const [ev, setEv] = useState<Evo>({ state: 'idle' });
  useEffect(() => {
    if (!parent) { setEv({ state: 'idle' }); return; }
    const ctl = new AbortController();
    setEv({ state: 'loading' });
    fetchSpecies(parent, ctl.signal).then((j) => { if (!ctl.signal.aborted) setEv({ state: 'done', cost: evolutionCost(j, name) }); },
      (e: Error) => { if (e.name !== 'AbortError') setEv({ state: 'error', msg: e.message }); });
    return () => ctl.abort();
  }, [parent, name]);

  const { now, soon, skipped } = hitsFor(dex, cache, evo);
  const nm = (d: number) => names.get(d) ?? `#${d}`;
  const viaTxt = (v: number | undefined) => (v ? ` — capture ${nm(v)} e evolua` : '');
  const pn = parent ? names.get(parent) ?? `#${parent}` : null;
  const none = now.length === 0 && soon.length === 0;
  return (
    <section ref={panelRef} tabIndex={-1} aria-label={`Como obter ${name}`} className={panel({ isBare: bare })}>
      {!bare && <div className={style({ display: 'flex', alignItems: 'center', gap: 8 })}>
        <h2 className={style({ font: 'heading-sm', margin: 0, flexGrow: 1 })}>Como obter: {name} (#{pad(dex)})</h2>
        <ActionButton size="S" onPress={onClose}>Fechar</ActionButton>
      </div>}
      {info.blocked && <p className={style({ margin: 0, font: 'body-sm' })}><strong>Bloqueado:</strong> {info.reason}</p>}
      <p className={style({ margin: 0, font: 'body-sm' })}><strong>Em jogo agora</strong> (Confirmado, ScrapedDuck/LeekDuck{cache.sightingsAt ? `, lido em ${new Date(cache.sightingsAt).toLocaleDateString('pt-BR')}` : ''}):</p>
      <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>{now.length === 0 ? <li>nenhuma aparição atual em reide, ovo ou evento</li> : now.map((s) => <li key={s.src + s.detail + (s.via ?? '')}>{s.detail}{s.end ? ` (até ${shortDate(s.end)})` : ''}{viaTxt(s.via)}</li>)}</ul>
      <p className={style({ margin: 0, font: 'body-sm' })}><strong>Em breve</strong> (eventos anunciados):</p>
      <ul className={style({ margin: 0, paddingStart: 20, font: 'body-sm' })}>{soon.length === 0 ? <li>nenhum evento futuro listado</li> : soon.map((u) => <li key={u.event + u.date + (u.via ?? '')}>{shortDate(u.date)} — {u.event}{viaTxt(u.via)}</li>)}</ul>
      {skipped.length > 0 && (
        <p className={style({ margin: 0, font: 'detail-sm' }) + ' ' + MUTED}>
          Desconsiderado: {[...new Set(skipped.map((x) => `${nm(x.dex)}${x.form ? ' ' + FORM[x.form] : ''}`))].join(', ')} (a forma que aparece não evolui para {name}).
        </p>
      )}
      {parent && (
        <p className={style({ margin: 0, font: 'body-sm' })}>
          <strong>Evolução</strong> (pokemon-go-api): evolui de {pn}.{' '}
          {ev.state === 'loading' && 'Consultando o custo…'}
          {ev.state === 'error' && `Não foi possível consultar o custo (${ev.msg}).`}
          {ev.state === 'done' && (ev.cost
            ? `Custo: ${ev.cost.candies !== null ? `${ev.cost.candies} doces` : 'doces não informados'}${ev.cost.item ? ` + ${ev.cost.item}` : ''}${ev.cost.quests.length ? `; condição: ${ev.cost.quests.join('; ')}` : ''}.`
            : 'A API não traz o custo desta evolução.')}
        </p>
      )}
      {none && !parent && <p className={style({ margin: 0, font: 'body-sm' }) + ' ' + MUTED}>Nenhuma fonte consultada indica como obter agora. As APIs não informam aparições selvagens, pesquisas ou trocas; verifique no jogo.</p>}
      <p className={style({ margin: 0, font: 'detail-sm' }) + ' ' + MUTED}>Lançamento: {info.reason}. Só aparece o que as fontes listam; ausência não prova indisponibilidade.</p>
    </section>
  );
}
