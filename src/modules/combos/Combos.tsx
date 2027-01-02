import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { Picker } from '@react-spectrum/s2/Picker';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { useApp } from '../../app/context';
import { ToastQueue } from '../../app/toasts';
import { loadLearnGeneration, type Bootstrap } from '../../data/catalog';
import { gameName, loadEase, loadVarieties, wildText, type Varieties } from '../../data/ease';
import { loadAbilityViews, loadMoveViews } from '../../data/views';
import { abilityNeedsBank, type AbilityView } from '../../domain/abilitydex';
import { addSources, hopsToHome, normalCounts, planCombos, type Combo, type ComboSource, type EaseEnv } from '../../domain/easiest';
import { SWITCH_VGS, hasBit, moveNeedsBank, type MoveView } from '../../domain/movedex';
import { bankClosedAt } from '../../domain/planner';
import { plural } from '../../domain/text';
import { editionItem } from '../../ui/Edition';
import { PickCard, pathText } from '../../ui/Easiest';
import { TypeTag } from '../../ui/TypeTag';
import { undoable } from '../../ui/undoable';
import { learnText } from '../move-dex/labels';
import { HOW_LABEL } from '../ability-dex/labels';

interface Loaded { moves: Set<number>; abilities: Set<string>; sources: ComboSource[]; env: EaseEnv; names: Varieties }
const PAGE = 12;
/** O que foi lido basta para estes faltantes? */
const covers = (l: Loaded, missing: { moves: ReadonlyMap<number, boolean>; abilities: ReadonlyMap<string, boolean> }) => [...missing.moves.keys()].every((m) => l.moves.has(m)) && [...missing.abilities.keys()].every((a) => l.abilities.has(a));
const gainOf = (c: Combo) => c.moves.length + (c.ability ? 1 : 0);

/** Um Pokémon, vários faltantes: a menor lista de exemplares que resolve o que falta na Move Dex e na Ability Dex. */
export default function Combos({ data, onlyBank }: { data: Bootstrap; onlyBank: boolean }) {
  const { moveDex, abilityDex, store, methodPrefs } = useApp();
  const moveVersion = useSyncExternalStore(moveDex.subscribe, moveDex.getVersion);
  const abilityVersion = useSyncExternalStore(abilityDex.subscribe, abilityDex.getVersion);
  const [views, setViews] = useState<{ moves: MoveView[]; abilities: AbilityView[] } | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [game, setGame] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE);
  const closed = bankClosedAt(new Date().toISOString());

  useEffect(() => {
    let alive = true;
    setError(null);
    Promise.all([loadMoveViews(), loadAbilityViews(data)]).then(([m, a]) => alive && setViews({ moves: m.views, abilities: a.views }), (e: Error) => alive && setError(e.message));
    return () => { alive = false; };
  }, [data, attempt]);

  /** Faltantes agora. O valor diz se o item só existe por quem passa pelo Bank. */
  const missing = useMemo(() => {
    const moves = new Map<number, boolean>(), abilities = new Map<string, boolean>();
    for (const v of views?.moves ?? []) if (v.eligibility === 'eligible' && moveDex.statusOf(v.key) !== 'registered' && (!onlyBank || moveNeedsBank(v))) moves.set(v.row.id, !SWITCH_VGS.some((vg) => hasBit(v.row.vgMask, vg - 1)));
    for (const v of views?.abilities ?? []) if (v.eligibility === 'eligible' && abilityDex.statusOf(v.key) !== 'registered' && (!onlyBank || abilityNeedsBank(v))) abilities.set(v.key, v.bank !== 'switch');
    return { moves, abilities };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [views, onlyBank, moveVersion, abilityVersion]);

  // marcar só reduz os faltantes e aproveita o que foi lido; desfazer ou ampliar o recorte pode pedir nova leitura
  const last = useRef<Loaded | null>(null);
  useEffect(() => {
    if (!views) return;
    if (last.current && covers(last.current, missing)) return;
    let alive = true;
    const flags = [...missing.moves.values(), ...missing.abilities.values()];
    const gens = [...(flags.includes(true) && !closed ? [3, 4, 5, 6] : []), ...(flags.length ? [7] : []), ...(flags.includes(false) ? [8, 9] : [])];
    (async () => {
      const [env, names] = await Promise.all([loadEase(gens, data, store, methodPrefs), loadVarieties(data)]);
      const holders = new Map<number, AbilityView[]>();
      for (const v of views.abilities) if (missing.abilities.has(v.key)) for (const id of new Set(v.routes.flatMap((r) => r.holder?.pokemonId ?? []))) holders.set(id, [...(holders.get(id) ?? []), v]);
      const normals = normalCounts(views.abilities), sources: ComboSource[] = [];
      for (const gen of gens) {
        const learn = await loadLearnGeneration(gen);
        if (!alive) return;
        addSources(sources, learn, missing, holders, normals, names.storable, env);
      }
      const next = { moves: new Set(missing.moves.keys()), abilities: new Set(missing.abilities.keys()), sources: closed ? sources.filter((s) => hopsToHome(s.base) === 0) : sources, env, names };
      last.current = next;
      setLoaded(next);
    })().catch((e: Error) => alive && setError(e.message));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [views, missing, attempt]);

  const wanted = useMemo(() => ({ moves: new Set(missing.moves.keys()), abilities: new Set(missing.abilities.keys()) }), [missing]);
  const combos = useMemo(() => (loaded ? planCombos(loaded.sources, wanted, loaded.env, game) : []), [loaded, wanted, game]);
  const moveById = useMemo(() => new Map(views?.moves.map((v) => [v.row.id, v])), [views]);
  const abilityByKey = useMemo(() => new Map(views?.abilities.map((v) => [v.key, v])), [views]);
  const games = useMemo(() => [...new Set(loaded?.sources.map((s) => s.base))].sort((a, b) => (data.core.versionGroups.find((g) => g.id === b)?.order ?? 0) - (data.core.versionGroups.find((g) => g.id === a)?.order ?? 0)), [loaded, data]);

  if (error) return <InlineAlert variant="negative"><Heading>Falha ao montar os combos</Heading><Content>{error} <Button size="S" variant="secondary" onPress={() => { setError(null); setAttempt((n) => n + 1); }}>Tentar novamente</Button></Content></InlineAlert>;
  if (!views || !loaded || !covers(loaded, missing)) return <ProgressCircle isIndeterminate aria-label="Montando combos" />;

  const total = wanted.moves.size + wanted.abilities.size;
  const solved = combos.reduce((n, c) => n + gainOf(c), 0);
  const done = new Set(combos.flatMap((c) => c.moves.map((m) => m.id))), doneAbilities = new Set(combos.flatMap((c) => c.ability?.key ?? []));
  const left = [...[...wanted.moves].filter((m) => !done.has(m)).map((m) => moveById.get(m)!.row.name), ...[...wanted.abilities].filter((a) => !doneAbilities.has(a)).map((a) => abilityByKey.get(a)!.name)];
  const register = (c: Combo) => {
    const moves = c.moves.map((m) => moveById.get(m.id)!.key), ability = c.ability?.key;
    const name = loaded.names.nameOf(c.pokemonId), label = `Combo de ${name}`;
    const failed = [
      ...moveDex.applyChanges(label, moves.map((key) => ({ key, from: moveDex.statusOf(key), to: 'registered' as const }))),
      ...(ability ? abilityDex.applyChanges(label, [{ key: ability, from: abilityDex.statusOf(ability), to: 'registered' }]) : []),
    ];
    if (failed.length) { ToastQueue.negative('Falha ao atualizar o registro.'); return; }
    undoable({ getVersion: () => moveDex.getVersion() + abilityDex.getVersion(), undo: () => { if (moves.length) moveDex.undo(); if (ability) abilityDex.undo(); } }, `${name}: ${plural(gainOf(c), 'registro marcado', 'registros marcados')}.`);
  };
  const visible = combos.slice(0, shown);
  const section = (title: string, list: readonly Combo[]) => list.length > 0 && <>
    <h3>{title}</h3>
    <ul className="ease-list">
      {list.map((c) => <PickCard key={`${c.pokemonId}|${c.base}|${c.moves.map((m) => m.id).join()}|${c.ability?.key ?? ''}`} data={data} id={c.pokemonId} species={c.speciesId} name={loaded.names.nameOf(c.pokemonId)} owned={c.owned}
        game={{ id: String(c.base), name: gameName(c.base, data) }} facts={[wildText(c.wild, c.base, data), pathText(c.hops)]}
        aside={<span className="combo-count"><b>{gainOf(c)}</b>{gainOf(c) === 1 ? 'faltante' : 'faltantes'}</span>}>
        <ul className="combo-moves" aria-label="O que ele resolve">
          {c.moves.map((m) => { const v = moveById.get(m.id)!; return <li key={m.id}><TypeTag typeId={v.row.typeId} label={v.row.name} /> {learnText(m.method, m.level)}</li>; })}
          {c.ability && <li><strong lang="en">{abilityByKey.get(c.ability.key)?.name}</strong> {HOW_LABEL[c.ability.method]}</li>}
        </ul>
        {c.more > 0 && <span className="ease-note">Trocando os movimentos, ele resolve mais {c.more}.</span>}
        <div><Button size="S" variant="secondary" aria-label={`Marcar como registrado o que ${loaded.names.nameOf(c.pokemonId)} resolve`} onPress={() => register(c)}>Já registrei no HOME</Button></div>
      </PickCard>)}
    </ul>
  </>;

  return <div className="combos">
    <div className="combos-head">
      <p role="status" aria-live="polite">{total === 0 ? 'Nada falta neste recorte.' : <><strong>{plural(combos.length, 'Pokémon resolve', 'Pokémon resolvem')} {plural(solved, 'faltante', 'faltantes')}</strong> da Move Dex e da Ability Dex{onlyBank ? ' que dependem do Bank' : ''}.{left.length > 0 && ` Fora dos dados${game === null ? '' : ' deste jogo'}: ${left.length <= 3 ? left.join(', ') : plural(left.length, 'faltante', 'faltantes')}.`}</>}</p>
      <Picker aria-label="Jogo dos combos" selectedKey={game === null ? 'all' : String(game)} onSelectionChange={(k) => { setGame(k === 'all' ? null : Number(k)); setShown(PAGE); }}
        items={[{ id: 'all', name: 'Todos os jogos' }, ...games.map((b) => ({ id: String(b), name: gameName(b, data) }))]}>{editionItem}</Picker>
    </div>
    {total > 0 && <p className="ease-note">Cada cartão é um exemplar, com até 4 movimentos e 1 habilidade. É uma estimativa pelos dados da PokéAPI: confira no jogo se os movimentos podem ficar juntos e se continuam com ele depois da transferência. Smeargle não entra na conta, porque os dados não dizem o que o Sketch copia.</p>}
    {closed && <p className="ease-note">O Bank encerrou: só entram jogos que enviam direto ao HOME.</p>}
    {section('Antes que o Bank feche', visible.filter((c) => c.hops > 0))}
    {section('Direto ao HOME', visible.filter((c) => c.hops === 0))}
    {combos.length > shown && <button type="button" className="game-more" onClick={() => setShown((n) => n + PAGE)}>{`Mostrar mais ${Math.min(PAGE, combos.length - shown)} de ${combos.length - shown}`}</button>}
  </div>;
}
