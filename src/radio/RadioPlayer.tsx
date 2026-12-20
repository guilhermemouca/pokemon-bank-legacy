import { EditionIcon } from '../ui/Edition';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import { InlineAlert, Heading as AlertHeading, Content as AlertContent } from '@react-spectrum/s2/InlineAlert';
import { Link } from '@react-spectrum/s2/Link';
import { ListView, ListViewItem, Text } from '@react-spectrum/s2/ListView';
import { Checkbox, CheckboxGroup } from '@react-spectrum/s2/CheckboxGroup';
import { Slider } from '@react-spectrum/s2/Slider';
import { ToggleButton } from '@react-spectrum/s2/ToggleButton';
import { Tooltip, TooltipTrigger } from '@react-spectrum/s2/Tooltip';
import ChevronDown from '@react-spectrum/s2/icons/ChevronDown';
import ChevronUp from '@react-spectrum/s2/icons/ChevronUp';
import OpenIn from '@react-spectrum/s2/icons/OpenIn';
import Pause from '@react-spectrum/s2/icons/Pause';
import Play from '@react-spectrum/s2/icons/Play';
import Shuffle from '@react-spectrum/s2/icons/Shuffle';
import StepBackward from '@react-spectrum/s2/icons/StepBackward';
import StepForward from '@react-spectrum/s2/icons/StepForward';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useRadioPrefs } from './useRadioPrefs';
import { loadRadioCatalog, watchUrl, type RadioCatalog } from './catalog';
import { Playlist, eligibleTracks } from './queue';
import { pickExternal } from './external';
import { EMBED_BLOCKED, VIDEO_GONE, YT_STATE, createPlayer, type YtPlayer } from './youtube';
import { PrivacyNotice } from './PrivacyNotice';

type Err = { kind: 'embed' | 'gone' | 'other' | 'load'; message: string; gameId?: string };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * Pokémon Radio: UMA instância do player oficial do YouTube (IFrame API), criada só ao montar (clique explícito no cabeçalho)
 * e destruída ao desmontar. Sempre inicia pausado. O painel com o vídeo fica visível durante a reprodução; fechá-lo ou ocultar a página pausa.
 */
export default function RadioPlayer({ onClose }: { onClose: () => void }) {
  const { radioPrefs: prefs, setRadioPrefs } = useRadioPrefs();
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YtPlayer | null>(null);
  const listRef = useRef<Playlist | null>(null);
  const [cat, setCat] = useState<RadioCatalog | null>(null);
  const [cur, setCur] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState<Err | null>(null);
  const [bad, setBad] = useState<ReadonlySet<string>>(new Set());
  const [volume, setVolume] = useState(prefs.volume);
  const live = useRef({ cat, cur, playing, open, bad, volume });
  live.current = { cat, cur, playing, open, bad, volume };
  const wantPlay = useRef(false);
  const [hint, setHint] = useState(false);
  const [tracksOpen, setTracksOpen] = useState(false);

  const load = useCallback((id: number, play: boolean) => {
    const { cat: c } = live.current, p = playerRef.current;
    if (!c || !p) return;
    const t = c.tracks[id]!, g = c.games[t.game]!;
    const o = { videoId: g.videoId, startSeconds: t.start, endSeconds: t.end };
    if (play) p.loadVideoById(o); else p.cueVideoById(o);
  }, []);
  const skipBad = useCallback((id: number) => { const { cat: c, bad: b } = live.current; return !!c && b.has(c.games[c.tracks[id]!.game]!.id); }, []);
  const go = useCallback((id: number | undefined, play: boolean) => {
    if (id === undefined) { setErr({ kind: 'other', message: 'Nenhuma faixa disponível com os filtros e vídeos atuais.' }); setPlaying(false); return; }
    setErr(null); setCur(id); load(id, play);
  }, [load]);

  // Catálogo + instância única do player (StrictMode: o descarte cobre a criação ainda pendente).
  useEffect(() => {
    let dead = false;
    let made: YtPlayer | null = null;
    (async () => {
      const c = await loadRadioCatalog();
      if (dead) return;
      const pl = new Playlist(eligibleTracks(c, { disabled: prefs.disabledGames }), prefs.shuffle);
      listRef.current = pl;
      live.current.cat = c;
      setCat(c);
      setCur(pl.current ?? null);
      const first = pl.current !== undefined ? c.tracks[pl.current] : undefined;
      const p = await createPlayer(hostRef.current!, {
        width: '100%', height: 200,
        videoId: first ? c.games[first.game]!.videoId : undefined,
        // autoplay 0: sempre pausado; origin exigido pela IFrame API; rel 0: sem vídeos de outros canais ao fim.
        playerVars: { autoplay: 0, controls: 1, playsinline: 1, rel: 0, enablejsapi: 1, origin: window.location.origin },
        events: {
          onReady: (e) => { if (dead) return; e.target.setVolume(live.current.volume); if (pl.current !== undefined) { live.current.cur = pl.current; load(pl.current, false); } setReady(true); },
          onStateChange: (e) => {
            if (e.data === YT_STATE.Playing || e.data === YT_STATE.Buffering) { setPlaying(true); setHint(false); }
            else if (e.data === YT_STATE.Paused || e.data === YT_STATE.Cued) setPlaying(false);
            else if (e.data === YT_STATE.Ended) go(pl.next(skipBad), true);
          },
          onError: (e) => {
            const { cat: cc, cur: ci } = live.current;
            const g = cc && ci !== null ? cc.games[cc.tracks[ci]!.game] : undefined;
            setPlaying(false);
            if (EMBED_BLOCKED.has(e.data) || VIDEO_GONE.has(e.data)) {
              if (g) setBad((b) => new Set(b).add(g.id));
              setErr({ kind: EMBED_BLOCKED.has(e.data) ? 'embed' : 'gone', gameId: g?.id, message: EMBED_BLOCKED.has(e.data) ? 'O YouTube não permite reproduzir este vídeo incorporado (restrição do proprietário ou da região).' : 'Este vídeo não está mais disponível no YouTube.' });
            } else setErr({ kind: 'other', gameId: g?.id, message: `O player do YouTube informou um erro (código ${e.data}).` });
          },
        },
      });
      if (dead) { p.destroy(); return; }
      made = p; playerRef.current = p;
    })().catch((e: Error) => { if (!dead) setErr({ kind: 'load', message: `Não foi possível carregar o player: ${e.message}.` }); });
    return () => { dead = true; playerRef.current = null; made?.destroy(); hostRef.current?.replaceChildren(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- montagem única: filtros e embaralhamento são reaplicados pelos manipuladores abaixo
  }, []);

  // Ocultar a página pausa (requisito do YouTube: o vídeo precisa estar visível durante a reprodução).
  useEffect(() => {
    const on = () => { if (document.hidden) { if (live.current.playing) setHint(true); playerRef.current?.pauseVideo(); } };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  // Reprodução pedida com o painel recolhido: só inicia depois que o vídeo estiver visível.
  useEffect(() => { if (open && wantPlay.current) { wantPlay.current = false; playerRef.current?.playVideo(); } }, [open]);

  const track = cat && cur !== null ? cat.tracks[cur] : undefined;
  const game = cat && track ? cat.games[track.game] : undefined;
  const unavailable = !!game && bad.has(game.id);

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p || !ready || unavailable) return;
    if (playing) p.pauseVideo();
    else if (!open) { wantPlay.current = true; setOpen(true); } else p.playVideo();
  };
  const closePanel = () => { playerRef.current?.pauseVideo(); wantPlay.current = false; setPlaying(false); setOpen(false); };
  const step = (dir: 1 | -1) => {
    const pl = listRef.current; if (!pl || !ready) return;
    go(dir === 1 ? pl.next(skipBad) : pl.prev(skipBad), playing);
  };
  const choose = (id: number) => {
    const pl = listRef.current; if (!pl || !ready) return;
    pl.jump(id);
    if (open) go(id, true); else { go(id, false); wantPlay.current = true; setOpen(true); }
  };
  const setShuffle = (on: boolean) => { listRef.current?.setShuffle(on); setRadioPrefs((p) => ({ ...p, shuffle: on })); };
  /** Habilita/desabilita um jogo na playlist (ao menos um permanece habilitado). */
  const setEnabledGames = (enabled: string[]) => {
    if (!cat || !enabled.length) return;
    const disabled = cat.games.map((g) => g.id).filter((id) => !enabled.includes(id)).sort();
    setRadioPrefs((p) => ({ ...p, disabledGames: disabled }));
    const pl = listRef.current;
    if (!pl) return;
    const before = pl.current;
    pl.setIds(eligibleTracks(cat, { disabled }));
    if (pl.current !== before) { setPlaying(false); go(pl.current, false); }
  };
  /** Segue em outra aba, sem controle interno: pausa o player embutido e abre um vídeo oficial no instante de uma faixa sorteada. */
  const openExternal = () => {
    const pick = cat && pickExternal(cat, prefs.disabledGames);
    if (!pick) return;
    playerRef.current?.pauseVideo(); setPlaying(false);
    const w = window.open(pick.url, '_blank');
    if (w) w.opener = null; else setErr({ kind: 'other', message: `O navegador bloqueou a nova aba. Abra manualmente: ${pick.url}` });
  };
  const setVol = (v: number) => { setVolume(v); playerRef.current?.setVolume(v); };

  const ids = useMemo(() => (cat ? eligibleTracks(cat, { disabled: prefs.disabledGames }) : []), [cat, prefs.disabledGames]);
  const iconBtn = (label: string, icon: React.ReactNode, onPress: () => void, extra?: { isDisabled?: boolean }) => (
    <TooltipTrigger>
      <ActionButton isQuiet aria-label={label} onPress={onPress} isDisabled={extra?.isDisabled ?? !ready}>{icon}</ActionButton>
      <Tooltip>{label}</Tooltip>
    </TooltipTrigger>
  );
  const volume_ = (
    <Slider aria-label="Volume" value={volume} minValue={0} maxValue={100} onChange={setVol} onChangeEnd={(v) => setRadioPrefs((p) => ({ ...p, volume: v }))} styles={style({ width: 120, flexShrink: 0 })} />
  );

  return (
    <div className={style({ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 })} role="group" aria-label="Pokémon Radio">
      <div className={style({ display: { default: 'none', md: 'flex' }, flexDirection: 'column', minWidth: 0, maxWidth: 260, marginEnd: 4 })}>
        <span className={style({ font: 'ui-sm', truncate: true })} aria-live="off">{track ? track.title : ready || err ? 'Rádio pausado' : 'Carregando…'}</span>
        <span className={style({ font: 'detail-sm', color: 'neutral-subdued', truncate: true })}>{game ? `Pokémon ${game.name}${track ? ` · ${fmt(track.start)}` : ''}` : 'Pokémon Game Sound Library'}</span>
      </div>
      <div className={style({ display: { default: 'none', md: 'flex' }, alignItems: 'center' })}>{iconBtn('Faixa anterior', <StepBackward />, () => step(-1))}</div>
      {iconBtn(playing ? 'Pausar' : 'Reproduzir', playing ? <Pause /> : <Play />, togglePlay, { isDisabled: !ready || unavailable })}
      {iconBtn('Próxima faixa', <StepForward />, () => step(1))}
      <div className={style({ display: { default: 'none', md: 'flex' }, alignItems: 'center' })}>
        <TooltipTrigger>
          <ToggleButton isQuiet aria-label="Reprodução aleatória" isSelected={prefs.shuffle} onChange={setShuffle}><Shuffle /></ToggleButton>
          <Tooltip>{prefs.shuffle ? 'Aleatório: ligado' : 'Aleatório: desligado'}</Tooltip>
        </TooltipTrigger>
      </div>
      <div className={style({ display: { default: 'none', xl: 'flex' }, alignItems: 'center' })}>{volume_}</div>
      <div className={style({ display: { default: 'none', md: 'flex' }, alignItems: 'center' })}>{iconBtn('Ouvir em outra aba do YouTube (segue tocando em segundo plano)', <OpenIn />, openExternal)}</div>
      {iconBtn(open ? 'Recolher o player e pausar' : 'Expandir player e playlist', open ? <ChevronUp /> : <ChevronDown />, () => (open ? closePanel() : setOpen(true)), { isDisabled: false })}

      {/* Painel do vídeo: sempre montado (instância única); `hidden` quando recolhido (a reprodução já foi pausada). */}
      <section
        hidden={!open}
        aria-label="Player e playlist do Pokémon Radio"
        onKeyDown={(e) => { if (e.key === 'Escape') closePanel(); }}
        className={style({ position: 'fixed', top: 56, insetEnd: 8, zIndex: 20, width: '[min(400px, calc(100vw - 16px))]', maxHeight: '[calc(100vh - 60px)]', overflowY: 'auto', backgroundColor: 'layer-2', borderRadius: 'lg', boxShadow: 'elevated', padding: 12, boxSizing: 'border-box' })}
      >
        <div className={style({ display: 'flex', flexDirection: 'column', gap: 12 })}>
          <div ref={hostRef} aria-label="Vídeo do YouTube" className={style({ width: 'full', height: 200, minWidth: 200, backgroundColor: 'gray-100', borderRadius: 'default', overflow: 'hidden' })} />
          <div className={style({ display: 'flex', flexDirection: 'column', gap: 2 })}>
            <span className={style({ font: 'title-sm', truncate: true })}>{track?.title ?? '—'}</span>
            <span className={style({ font: 'detail-sm', color: 'neutral-subdued' })}>
              {game ? `Pokémon ${game.name} · ${fmt(track!.start)}–${fmt(track!.end)} · ${game.lang === 'ja' ? 'título oficial em japonês' : 'título oficial em inglês'}` : ''}
              {game && ' · '}
              {game && <Link href={watchUrl(game, track!.start)} target="_blank" rel="noopener noreferrer">Abrir no YouTube</Link>}
            </span>
          </div>
          {err && (
            <InlineAlert variant={err.kind === 'other' ? 'notice' : 'negative'}>
              <AlertHeading>{err.kind === 'embed' || err.kind === 'gone' ? 'Vídeo indisponível neste player' : err.kind === 'load' ? 'Player do YouTube indisponível' : 'Não foi possível reproduzir'}</AlertHeading>
              <AlertContent>
                <p>{err.message}</p>
                <div className={style({ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 })}>
                  {game && <Link href={watchUrl(game, track?.start ?? 0)} target="_blank" rel="noopener noreferrer">Abrir no YouTube</Link>}
                  {err.kind !== 'load' && <Button variant="secondary" size="S" onPress={() => go(listRef.current?.next(skipBad), false)}>Pular para a próxima disponível</Button>}
                </div>
              </AlertContent>
            </InlineAlert>
          )}
          <div className={style({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' })}>
            <div className={style({ display: 'flex', alignItems: 'center' })}>
              {iconBtn('Faixa anterior', <StepBackward />, () => step(-1))}
              {iconBtn(playing ? 'Pausar' : 'Reproduzir', playing ? <Pause /> : <Play />, togglePlay, { isDisabled: !ready || unavailable })}
              {iconBtn('Próxima faixa', <StepForward />, () => step(1))}
              <ToggleButton isQuiet aria-label="Reprodução aleatória" isSelected={prefs.shuffle} onChange={setShuffle}><Shuffle /></ToggleButton>
            </div>
            <div className={style({ display: 'flex', alignItems: 'center', flexGrow: 1, justifyContent: 'end' })}>{volume_}</div>
          </div>
          {hint && (
            <InlineAlert variant="notice">
              <AlertHeading>Pausado ao ocultar a página</AlertHeading>
              <AlertContent>O player incorporado do YouTube precisa ficar visível, então pausa quando você troca de aba do navegador. Para ouvir em segundo plano use «Ouvir em outra aba».</AlertContent>
            </InlineAlert>
          )}
          <CheckboxGroup label="Jogos na playlist" value={cat ? cat.games.map((g) => g.id).filter((id) => !prefs.disabledGames.includes(id)) : []} onChange={setEnabledGames} styles={style({ width: 'full' })}>
            {(cat?.games ?? []).map((g) => <Checkbox key={g.id} value={g.id} isDisabled={bad.has(g.id)}><EditionIcon id={g.id} name={g.name} />{`Geração ${g.gen} · ${g.name}`}</Checkbox>)}
          </CheckboxGroup>
          <Button variant="secondary" size="S" onPress={openExternal} isDisabled={!ready}><OpenIn /><span>Ouvir em outra aba (segundo plano)</span></Button>
          <span className={style({ font: 'detail-sm', color: 'neutral-subdued' })}>{ids.length} faixas originais (efeitos e jingles curtos excluídos){prefs.shuffle ? ' · aleatório sem repetir até percorrer todas' : ' · ordem do jogo'}</span>
          <details onToggle={(e) => setTracksOpen((e.currentTarget as HTMLDetailsElement).open)} className={style({ font: 'detail-sm' })}>
            <summary>Escolher uma faixa específica</summary>
          </details>
          {tracksOpen && <ListView
            aria-label="Playlist" selectionMode="single" selectionStyle="highlight" disallowEmptySelection selectedKeys={cur === null ? [] : [String(cur)]}
            onSelectionChange={(s) => { const k = s === 'all' ? undefined : [...s][0]; if (k !== undefined) choose(Number(k)); }}
            items={cat ? ids.map((i) => ({ id: String(i), t: cat.tracks[i]! })) : []}
            styles={style({ width: 'full', height: 240 })}
          >
            {(it) => (
              <ListViewItem id={it.id} textValue={`${it.t.title}, ${cat!.games[it.t.game]!.name}`} isDisabled={bad.has(cat!.games[it.t.game]!.id)}>
                <Text>{it.t.title}</Text>
                <Text slot="description">{`${cat!.games[it.t.game]!.name} · ${fmt(it.t.start)}${it.t.short ? ' · faixa curta' : ''}`}</Text>
              </ListViewItem>
            )}
          </ListView>}
          <details className={style({ font: 'detail-sm' })}>
            <summary>Privacidade, fontes e atribuição</summary>
            <div className={style({ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 8 })}>
              <PrivacyNotice />
              {cat && (
                <div>
                  <strong>Cobertura (verificada em {cat.verifiedOn})</strong>
                  <ul>{cat.coverage.map((c) => <li key={c.name}>{c.name}: {c.game ? `reproduzível (${cat.games.find((g) => g.id === c.game)?.count} faixas)` : 'sem fonte oficial reproduzível'}{c.note ? ` — ${c.note}` : ''}</li>)}</ul>
                  <p>{cat.noSource}</p>
                </div>
              )}
              <p>Áudio e vídeo vêm dos vídeos oficiais do canal Pokémon no YouTube (Pokémon Game Sound Library, soundlibrary.pokemon.co.jp), reproduzidos pelo player oficial do YouTube; este app não hospeda nem extrai músicas. Capítulos e horários conforme as descrições oficiais. © Pokémon. © Nintendo / Creatures Inc. / GAME FREAK inc.</p>
            </div>
          </details>
          <div className={style({ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' })}>
            <Button variant="secondary" size="S" onPress={closePanel}>Recolher e pausar</Button>
            <Button variant="negative" fillStyle="outline" size="S" onPress={onClose}>Descarregar o rádio</Button>
          </div>
        </div>
      </section>
    </div>
  );
}
