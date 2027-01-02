import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Badge } from '@react-spectrum/s2/Badge';
import { Button } from '@react-spectrum/s2/Button';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import type { Bootstrap } from '../data/catalog';
import { gameName, generationOf, loadEase, loadVarieties, wildText, type Varieties } from '../data/ease';
import { easiest, easiestByGame, hopsToHome, wildKey, type EaseEnv, type Pick, type Storable } from '../domain/easiest';
import type { MethodPrefs } from '../progress/method-prefs';
import type { ProgressStore } from '../progress/store';
import { EditionIcon } from './Edition';
import { Faces } from './Faces';
import './easiest.css';

export const pathText = (hops: number) => (hops === 0 ? 'direto ao HOME' : hops === 1 ? 'pelo Bank' : `pelo Bank, ${hops} transferências`);

/** Cartão de um Pokémon sugerido: retrato, nome, jogo e por que é fácil. */
export function PickCard({ data, id, species, name, game, facts, owned, aside, children }: {
  data: Bootstrap; id: number; species: number; name: string; /** Jogo-base; nulo quando a fonte não é um jogo desta lista. */ game: { id: string; name: string } | null; facts: readonly string[]; owned?: boolean; aside?: ReactNode; children?: ReactNode;
}) {
  return <li className="ease-card">
    <Faces sprites={data.sprites} faces={[{ id, species }]} size={56} />
    <div className="ease-body">
      <span className="ease-name"><strong>{name}</strong>{owned && <Badge size="S" variant="positive" fillStyle="subtle">Você já tem</Badge>}</span>
      <span className="ease-facts">{game && <><EditionIcon id={game.id} name={game.name} />{game.name} · </>}{facts.filter(Boolean).join(' · ')}</span>
      {children}
    </div>
    {aside}
  </li>;
}

interface Props<M> {
  data: Bootstrap; store: ProgressStore; prefs: MethodPrefs;
  /** Jogos-base em que há alguma opção. */
  bases: readonly number[];
  rank: (env: EaseEnv, storable: Storable) => Pick<M>[];
  /** Como se obtém com este Pokémon: "nível 12", "TM", "Ability Patch". */
  how: (p: Pick<M>) => string;
  /** O que mais cada sugestão resolve, por `wildKey`; chega depois, sem segurar a lista. */
  also?: (picks: readonly Pick<M>[]) => Promise<Map<string, ReactNode>>;
  /** Alternativas documentadas, sempre antes da estimativa. */
  lead?: ReactNode;
}
type Mode = 'top' | 'games';
const TOP = 6, PER_GAME = 3;

/** "Mais fáceis de obter": a primeira coisa que o detalhe de um movimento ou habilidade mostra. */
export function Easiest<M>({ data, store, prefs, bases, rank, how, also, lead }: Props<M>) {
  const [mode, setMode] = useState<Mode>('top');
  const [ready, setReady] = useState<{ mode: Mode; picks: Pick<M>[]; names: Varieties } | null>(null);
  const [extra, setExtra] = useState<ReadonlyMap<string, ReactNode>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // com opção em jogo de Switch, os encontros dos jogos antigos só são lidos em "Por jogo"
  const direct = bases.filter((b) => hopsToHome(b) === 0);
  const wanted = mode === 'top' && direct.length ? direct : bases;
  const key = wanted.join();

  useEffect(() => {
    let alive = true;
    setError(null);
    Promise.all([loadEase(wanted.map((b) => generationOf(b, data)), data, store, prefs), loadVarieties(data)]).then(([env, names]) => {
      if (alive) setReady({ mode, names, picks: rank(env, names.storable).filter((p) => wanted.includes(p.base)) });
    }, (e: Error) => alive && setError(e.message));
    return () => { alive = false; };
    // o painel é remontado a cada item: `rank` e os demais não mudam aqui dentro
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, key, attempt]);

  const groups = useMemo(() => (!ready ? [] : ready.mode === 'top' ? [{ base: null, picks: easiest(ready.picks, TOP) }] : easiestByGame(ready.picks, PER_GAME)), [ready]);
  useEffect(() => {
    const shown = groups.flatMap((g) => g.picks);
    if (!also || !shown.length) return;
    let alive = true;
    also(shown).then((m) => { if (alive) setExtra(m); }, () => undefined);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups]);

  if (!bases.length && !lead) return null;
  return <section className="ease" aria-label="Mais fáceis de obter">
    <div className="ease-head">
      <h3>Mais fáceis de obter</h3>
      {bases.length > 1 && <SegmentedControl aria-label="Organizar sugestões" selectedKey={mode} onSelectionChange={(k) => setMode(k as Mode)}>
        <SegmentedControlItem id="top">No geral</SegmentedControlItem>
        <SegmentedControlItem id="games">Por jogo</SegmentedControlItem>
      </SegmentedControl>}
    </div>
    {lead}
    {error && <InlineAlert variant="negative"><Heading>Falha ao calcular as sugestões</Heading><Content>{error} <Button size="S" variant="secondary" onPress={() => setAttempt((n) => n + 1)}>Tentar novamente</Button></Content></InlineAlert>}
    {bases.length > 0 && !error && ready?.mode !== mode && <ProgressCircle isIndeterminate size="S" aria-label="Calculando sugestões" />}
    {ready?.mode === mode && groups.map(({ base, picks }) => <div key={base ?? 'top'} className="ease-group">
      {base !== null && <h4><EditionIcon id={String(base)} name={gameName(base, data)} />{gameName(base, data)} <small>· {pathText(hopsToHome(base)!)}</small></h4>}
      <ul className="ease-list">
        {picks.map((p) => <PickCard key={wildKey(p.pokemonId, p.base)} data={data} id={p.pokemonId} species={p.speciesId} name={ready.names.nameOf(p.pokemonId)} owned={p.owned}
          game={base === null ? { id: String(p.base), name: gameName(p.base, data) } : null} facts={[how(p), wildText(p.wild, p.base, data), base === null ? pathText(p.hops) : '']}>
          {extra.get(wildKey(p.pokemonId, p.base))}
        </PickCard>)}
      </ul>
    </div>)}
    {ready?.mode === mode && !ready.picks.length && bases.length > 0 && <p className="ease-note">Nenhum Pokémon com encontro conhecido nos dados. Veja todas as opções abaixo.</p>}
    {ready && ready.picks.length > 0 && <p className="ease-note">Estimativa do app pelos dados da PokéAPI: caminho até o HOME, encontro no jogo, forma de obter e raridade.</p>}
  </section>;
}
