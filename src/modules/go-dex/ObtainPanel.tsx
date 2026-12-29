import { useEffect, useState, type Ref } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import Close from '@react-spectrum/s2/icons/Close';
import { Button } from '@react-spectrum/s2/Button';
import { evolutionCost, groupNow, groupSoon, hitsFor, type EvoCost, type GoCache, type ReleaseInfo, type SeenMap, type Way } from '../../domain/go-dex';
import type { Sprites } from '../../data/catalog';
import { Sprite } from '../origin-dex/Sprite';

const API = 'https://pokemon-go-api.github.io/pokemon-go-api/api/pokedex/id';
const pad = (n: number) => String(n).padStart(3, '0');
const dayMonth = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const FORM: Record<string, string> = { ALOLA: 'de Alola', GALARIAN: 'de Galar', HISUIAN: 'de Hisui', PALDEA: 'de Paldea' };
const KIND = { raid: 'Reide', egg: 'Ovo', event: 'Evento' } as const;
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
type Evo = { state: 'loading' | 'error' } | { state: 'done'; cost: EvoCost | null };
const costText = (ev: Evo) => {
  if (ev.state === 'loading') return 'consultando o custo…';
  if (ev.state !== 'done' || !ev.cost) return 'custo não disponível';
  const c = ev.cost;
  return [c.candies !== null ? `${c.candies} doces` : 'doces não informados', c.item, ...c.quests].filter(Boolean).join(' · ');
};

/** Como obter uma espécie que falta, em uma leitura: situação, onde aparece agora, o que vem e como evoluir. */
export function ObtainPanel({ panelRef, dex, name, info, cache, evo, names, sent, lastSeen, sprites, spriteIds, onClose, onOpen, onToggleSent, onNext, bare }: {
  panelRef: Ref<HTMLElement>; dex: number; name: string; info: ReleaseInfo; cache: GoCache; evo: ReadonlyMap<number, number>; names: ReadonlyMap<number, string>;
  sent: boolean; lastSeen: SeenMap[string] | undefined; sprites: Sprites; spriteIds: ReadonlySet<number>;
  onClose: () => void; onOpen: (dex: number) => void; onToggleSent: (dex: number, on: boolean) => void;
  /** Avança para o próximo faltante; `mark` marca o atual como enviado antes. */
  onNext: (mark: boolean) => void;
  /** Dentro do diálogo (celular): título e botões de ação já vêm do diálogo. */
  bare?: boolean;
}) {
  const parent = evo.get(dex);
  const [ev, setEv] = useState<Evo>({ state: 'loading' });
  useEffect(() => {
    if (!parent) return;
    const ctl = new AbortController();
    setEv({ state: 'loading' });
    fetchSpecies(parent, ctl.signal).then((j) => { if (!ctl.signal.aborted) setEv({ state: 'done', cost: evolutionCost(j, name) }); },
      (e: Error) => { if (e.name !== 'AbortError') setEv({ state: 'error' }); });
    return () => ctl.abort();
  }, [parent, name]);

  const hits = hitsFor(dex, cache, evo);
  const now = groupNow(hits.now), soon = groupSoon(hits.soon);
  const nm = (d: number) => names.get(d) ?? `#${d}`;
  const available = !info.blocked && (info.status !== 'unreleased' || info.viaEvolution !== undefined);
  const status = info.blocked ? { tone: 'no', text: 'Não vai para o HOME' }
    : info.viaEvolution ? { tone: 'no', text: 'Evolua fora do GO' }
    : !available ? { tone: 'no', text: 'Ainda não lançado no GO' }
    : now.length ? { tone: 'now', text: 'Dá para pegar agora' }
    : soon.length ? { tone: 'soon', text: `Chega em ${dayMonth(soon[0]!.date!)}` }
    : { tone: '', text: 'Sem reide, ovo ou evento agora' };
  const who = (w: Way) => (w.via.length ? `${w.direct ? 'Também vale' : 'Pegue'} ${w.via.map(nm).join(' ou ')} e evolua` : '');
  const list = (title: string, ways: Way[]) => ways.length > 0 && (
    <>
      <h3>{title}</h3>
      <ul className="go-ways">
        {ways.map((w) => (
          <li key={w.label + (w.date ?? '')}>
            <span className="go-kind">{w.date ? dayMonth(w.date) : KIND[w.src]}</span>
            <div>{w.label}
              {(w.end || who(w) || /shadow/i.test(w.label)) && <small>{[w.end ? `até ${dayMonth(w.end)}` : '', who(w), /shadow/i.test(w.label) ? 'Shadow não vai para o HOME' : ''].filter(Boolean).join(' · ')}</small>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
  const stale = cache.sightingsAt && Date.now() - Date.parse(cache.sightingsAt) > 36 * 3600_000;
  return (
    <section ref={panelRef} tabIndex={-1} aria-label={`Como obter ${name}`} className="go-panel">
      <div className="go-hero">
        <Sprite sprites={sprites} ids={spriteIds} pokemonId={dex} size={72} />
        <div>
          {!bare && <h2>{name}</h2>}
          <span className="go-note">#{pad(dex)}{sent ? ' · ✓ no HOME' : ''}</span><br />
          <span className="go-status" data-tone={status.tone}>{status.text}</span>
        </div>
        {!bare && <ActionButton size="S" isQuiet aria-label="Fechar painel" onPress={onClose}><Close /></ActionButton>}
      </div>
      {(info.blocked || info.viaEvolution) && <p>{info.blocked ? info.reason : `Envie ${nm(info.viaEvolution!)} ao HOME e evolua em outro jogo.`}</p>}
      {list('Agora', now)}
      {list('Em breve', soon)}
      {parent && !info.viaEvolution && (
        <>
          <h3>Evolução</h3>
          <ul className="go-ways">
            <li>
              <span className="go-kind">Evoluir</span>
              <div>{nm(parent)}<small>{costText(ev)}</small></div>
              <ActionButton size="S" aria-label={`Ver como obter ${nm(parent)}`} onPress={() => onOpen(parent)}>Ver</ActionButton>
            </li>
          </ul>
        </>
      )}
      {hits.skipped.length > 0 && <p className="go-note">Atenção: {[...new Set(hits.skipped.map((x) => `${nm(x.dex)}${x.form ? ' ' + FORM[x.form] : ''}`))].join(', ')} não evolui para {name}.</p>}
      {available && now.length === 0 && (
        <p className="go-note">{lastSeen ? `Visto por último em ${dayMonth(lastSeen.last)}. ` : ''}Selvagens, pesquisas e trocas não são acompanhados aqui.</p>
      )}
      {info.status === 'likely' && <p className="go-note">Lançamento no GO ainda não confirmado.</p>}
      {stale && <p className="go-note">Dados de {dayMonth(new Date(cache.sightingsAt!).toISOString())}.</p>}
      {!bare && (
        <div className="go-actions">
          {sent ? <Button variant="secondary" onPress={() => onToggleSent(dex, false)}>Desmarcar do HOME</Button>
            : <Button variant="accent" isDisabled={!available} onPress={() => onNext(true)}>Enviei! Próximo</Button>}
          <Button variant="secondary" onPress={() => onNext(false)}>{sent ? 'Próximo faltante' : 'Pular'}</Button>
        </div>
      )}
    </section>
  );
}
