import { SourceGlyph } from '../../ui/SourceGlyph';
import { useEffect, useMemo, useState, type Ref } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import Close from '@react-spectrum/s2/icons/Close';
import { Button } from '@react-spectrum/s2/Button';
import { dayOf, evolutionCosts, isAvailable, onText, requiredForm, uselessFor, waysNow, waysSoon, whenText, type EvoCost, type FormKey, type GoData, type GoOverride, type HitIndex, type ReleaseInfo, type SeenMap, type Way } from '../../domain/go-dex';
import type { Sprites } from '../../data/catalog';
import { Sprite } from '../origin-dex/Sprite';

const API = 'https://pokemon-go-api.github.io/pokemon-go-api/api/pokedex/id';
const pad = (n: number) => String(n).padStart(3, '0');
const dayMonth = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const FORM: Record<FormKey, string> = { '': '', ALOLA: 'de Alola', GALARIAN: 'de Galar', HISUIAN: 'de Hisui', PALDEA: 'de Paldea', WHITE_STRIPED: 'White-Striped' };
const KIND = { raid: 'Reide', egg: 'Ovo', event: 'Evento', research: 'Pesquisa' } as const;
const STALE_MS = 36 * 3600_000;
const memo = new Map<number, Promise<unknown>>(); // requisições em voo/concluídas deduplicadas por sessão
/** Compartilhada entre espécies com a mesma pré-evolução (Vaporeon, Jolteon…): quem sai do painel não cancela a consulta de quem entra. */
const fetchSpecies = (dex: number) => {
  let p = memo.get(dex);
  if (!p) {
    p = fetch(`${API}/${dex}.json`).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<unknown>; });
    memo.set(dex, p);
    p.catch(() => memo.delete(dex));
  }
  return p;
};
type Evo = { state: 'loading' | 'error' } | { state: 'done'; costs: EvoCost[] };
const costText = (c: EvoCost) => [c.candies !== null ? `${c.candies} doces` : 'doces não informados', c.item, ...c.quests].filter(Boolean).join(' · ');

/** Como obter uma espécie que falta, em uma leitura: situação, onde aparece agora, o que vem e como evoluir. */
export function ObtainPanel({ panelRef, dex, name, info, data, at, hits, evo, names, sent, lastSeen, sprites, spriteIds, onClose, onOpen, onToggleSent, onRelease, onNext, bare }: {
  panelRef: Ref<HTMLElement>; dex: number; name: string; info: ReleaseInfo; data: GoData; at: Date; hits: HitIndex; evo: ReadonlyMap<number, number>; names: ReadonlyMap<number, string>;
  sent: boolean; lastSeen: SeenMap[string] | undefined; sprites: Sprites; spriteIds: ReadonlySet<number>;
  onClose: () => void; onOpen: (dex: number) => void; onToggleSent: (dex: number, on: boolean) => void;
  /** Corrige o lançamento desta espécie; `null` volta ao automático. */
  onRelease: (dex: number, value: GoOverride | null) => void;
  /** Avança para o próximo faltante; `mark` marca o atual como enviado antes. */
  onNext: (mark: boolean) => void;
  /** Dentro do diálogo (celular): título e botões de ação já vêm do diálogo. */
  bare?: boolean;
}) {
  const parent = evo.get(dex);
  const [ev, setEv] = useState<Evo>({ state: 'loading' });
  useEffect(() => {
    if (!parent) return;
    let alive = true;
    setEv({ state: 'loading' });
    fetchSpecies(parent).then((j) => { if (alive) setEv({ state: 'done', costs: evolutionCosts(j, name) }); }, () => { if (alive) setEv({ state: 'error' }); });
    return () => { alive = false; };
  }, [parent, name]);

  const nm = (d: number) => names.get(d) ?? `#${d}`;
  const full = (d: number, f: FormKey) => [nm(d), FORM[f]].filter(Boolean).join(' ');
  const available = isAvailable(info);
  const now = info.blocked ? [] : waysNow(hits.now.get(dex) ?? []), soon = info.blocked ? [] : waysSoon(hits.soon.get(dex) ?? []);
  const useless = useMemo(() => uselessFor(dex, data, evo), [dex, data, evo]);
  const status = sent ? { tone: 'now', text: '✓ No HOME' }
    : info.blocked ? { tone: 'no', text: 'Não vai para o HOME' }
    : now.length && available ? { tone: 'now', text: 'Dá para pegar agora' }
    : soon.length ? { tone: 'soon', text: `${available ? 'Chega' : 'Estreia no GO'} ${onText(soon[0]!.start!, at)}` }
    : info.viaEvolution ? { tone: '', text: 'Evolua fora do GO' }
    : !available ? { tone: 'no', text: 'Ainda não lançado no GO' }
    : { tone: '', text: data.sightingsAt ? 'Sem aparição listada agora' : 'Aparições ainda não lidas' };
  const who = (w: Way) => (w.via.length ? `${w.direct ? 'Também vale' : 'Pegue'} ${w.via.map((v) => full(v.dex, v.form)).join(' ou ')} e evolua${w.via.every((v) => v.outside) ? ' em outro jogo' : ''}` : '');
  const list = (title: string, ways: Way[], future: boolean) => ways.length > 0 && (
    <>
      <h3>{title}</h3>
      <ul className="go-ways">
        {ways.map((w) => {
          const notes = [future ? whenText(w.start!, at) : w.end ? `até ${whenText(w.end, at)}` : '', who(w), w.shadow ? 'purifique antes de enviar' : '', w.pool && w.pool > 1 ? `uma entre ${w.pool} recompensas possíveis` : ''].filter(Boolean);
          return (
            <li key={w.src + w.label + (w.start ?? '')}>
              <span className="go-kind"><SourceGlyph src={w.src} size={24} />{KIND[w.src]}</span>
              <div>{w.src === 'research' ? w.label.replace(/^Pesquisa: /, '') : w.label}{notes.length > 0 && <small>{notes.join(' · ')}</small>}</div>
            </li>
          );
        })}
      </ul>
    </>
  );
  const why = (u: (typeof useless)[number]) => u.why === 'costume' ? `${nm(u.dex)} com fantasia não vai para o HOME`
    : u.why === 'form' ? `${nm(u.dex)} ${u.dex === 150 ? 'Armored' : 'Origin Forme'} não vai para o HOME`
    : `${u.form ? full(u.dex, u.form) : `${nm(u.dex)} comum`} não evolui para ${name}`;
  const costs = ev.state === 'done' ? ev.costs : [];
  const need = requiredForm(dex);
  const evolve = (key: string, who: string, text: string) => (
    <li key={key}>
      <span className="go-kind"><SourceGlyph src="evolve" size={24} />Evoluir</span>
      <div>{who}<small>{text}</small></div>
      <ActionButton size="S" aria-label={`Ver como obter ${nm(parent!)}`} onPress={() => onOpen(parent!)}>Ver</ActionButton>
    </li>
  );
  const stale = data.sightingsAt && at.getTime() - Date.parse(data.sightingsAt) > STALE_MS;
  return (
    <section ref={panelRef} tabIndex={-1} aria-label={`Como obter ${name}`} className="go-panel">
      <div className="go-hero">
        <Sprite sprites={sprites} ids={spriteIds} pokemonId={dex} size={72} />
        <div>
          {!bare && <h2>{name}</h2>}
          <span className="go-note">#{pad(dex)}</span><br />
          <span className="go-status" data-tone={status.tone}>{status.text}</span>
        </div>
        {!bare && <ActionButton size="S" isQuiet aria-label="Fechar painel" onPress={onClose}><Close /></ActionButton>}
      </div>
      {info.blocked && <p>{info.reason}.</p>}
      {info.viaEvolution && <p>Ainda não existe no GO. Envie {full(info.viaEvolution, info.viaEvolution === parent ? need : '')} ao HOME e evolua em outro jogo.</p>}
      {list('Agora', now, false)}
      {list('Em breve', soon, true)}
      {useless.length > 0 && !info.blocked && <p className="go-note"><strong>Em jogo agora, mas não serve:</strong> {useless.map(why).join('; ')}.</p>}
      {parent && !info.blocked && (
        <>
          <h3>Evolução</h3>
          <ul className="go-ways">
            {info.viaEvolution || info.status === 'unreleased' ? evolve('out', full(parent, need), 'em outro jogo')
              : costs.length ? costs.map((c) => evolve(c.form, full(parent, c.form), costText(c)))
              : evolve('none', nm(parent), ev.state === 'loading' ? 'consultando o custo…' : ev.state === 'error' ? 'não foi possível consultar o custo' : 'as fontes não informam essa evolução no GO')}
          </ul>
        </>
      )}
      {available && now.length === 0 && !sent && (
        <p className="go-note">{lastSeen ? `Visto por último em ${dayMonth(lastSeen.last)}. ` : ''}Selvagens, pesquisas especiais e trocas não são acompanhados aqui.</p>
      )}
      {!info.blocked && !sent && (info.overridden || info.status === 'likely' || !available) && (
        <div className="go-release">
          <p className="go-note">{info.overridden ? 'Lançamento corrigido por você.' : info.status === 'likely' ? 'Lançamento no GO ainda não confirmado.' : `${info.reason}.`}</p>
          {info.overridden ? <ActionButton size="S" onPress={() => onRelease(dex, null)}>Voltar ao automático</ActionButton>
            : <ActionButton size="S" onPress={() => onRelease(dex, info.status === 'likely' ? 'unreleased' : 'released')}>{info.status === 'likely' ? 'Ainda não saiu' : 'Já saiu no GO'}</ActionButton>}
        </div>
      )}
      {stale && <p className="go-note">Reides, ovos, pesquisas e eventos lidos em {dayMonth(dayOf(data.sightingsAt!))}; podem ter mudado.</p>}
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
