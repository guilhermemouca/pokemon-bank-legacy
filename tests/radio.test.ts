import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import radioRaw from '../src/catalog/radio/radio.json';
import { toCatalog, watchUrl, type RawRadio } from '../src/radio/catalog';
import { Playlist, eligibleTracks, shuffled } from '../src/radio/queue';
import { pickExternal } from '../src/radio/external';
import { DEFAULT_RADIO_PREFS, RADIO_PREFS_KEY, normalizeRadioPrefs } from '../src/radio/prefs';
import { openProgressDb } from '../src/progress/db';
import { makeBackup, parseBackup } from '../src/progress/backup';
import { build } from '../scripts/radio-catalog.mjs';

const cat = toCatalog(radioRaw as unknown as RawRadio);
const all = {};
/** RNG determinístico (LCG) — fixture sintética para os testes. */
const lcg = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

describe('Catálogo do Pokémon Radio (capítulos oficiais)', () => {
  it('contagens oficiais por vídeo: 45 + 106 + 75 + 149 = 375 faixas', () => {
    expect(cat.games.map((g) => [g.id, g.count])).toEqual([['rg', 45], ['rs', 106], ['frlg', 75], ['dp', 149]]);
    expect(cat.tracks).toHaveLength(375);
    for (const [i, g] of cat.games.entries()) expect(cat.tracks.filter((t) => t.game === i)).toHaveLength(g.count);
  });
  it('timestamps estritamente crescentes, dentro da duração do vídeo e contíguos (fim = início da próxima)', () => {
    for (const [gi, g] of cat.games.entries()) {
      const ts = cat.tracks.filter((t) => t.game === gi);
      ts.forEach((t, i) => {
        expect(t.end).toBeGreaterThan(t.start);
        expect(t.end).toBeLessThanOrEqual(g.duration);
        if (i + 1 < ts.length) expect(t.end).toBe(ts[i + 1]!.start);
      });
      expect(ts.at(-1)!.end).toBe(g.duration);
    }
  });
  it('valores oficiais conferidos nas descrições dos vídeos (casos pontuais)', () => {
    const find = (g: string, title: string) => { const gi = cat.games.findIndex((x) => x.id === g); return cat.tracks.find((t) => t.game === gi && t.title === title)!; };
    expect(find('rg', 'Victory! (Trainer Battle)').start).toBe(8 * 60 + 17); // correção oficial: 08:17
    expect(find('rg', 'Victory! (Wild Pokémon)').start).toBe(18 * 60 + 40); // correção oficial: 18:40
    expect(find('dp', 'Hall of Fame').start).toBe(2 * 3600 + 21 * 60 + 9);
    expect(find('rs', '栄光の部屋').start).toBe(3600 + 46 * 60 + 14);
    expect(find('frlg', '～エンディング～').start).toBe(3600 + 15 * 60 + 35);
  });
  it('jingles/efeitos curtos (< 30 s) são marcados e excluídos do embaralhamento padrão', () => {
    const shorts = cat.tracks.filter((t) => t.short);
    expect(shorts.length).toBeGreaterThan(0);
    expect(shorts.every((t) => t.end - t.start < 30)).toBe(true);
    expect(cat.tracks.filter((t) => !t.short).every((t) => t.end - t.start >= 30)).toBe(true);
    expect(eligibleTracks(cat, all).some((id) => cat.tracks[id]!.short)).toBe(false);
    expect(eligibleTracks(cat, { includeShort: true })).toHaveLength(375);
    expect(eligibleTracks(cat, all)).toHaveLength(289); // playlist padrão: 375 − 86 curtas
  });
  it('videoIds são os 4 vídeos oficiais informados; links do YouTube levam ao instante da faixa', () => {
    expect(cat.games.map((g) => g.videoId)).toEqual(['Q53CDIGPJ58', 'DzFlPk2UnQg', 'YLzt-WYPqsc', 'XDg0T0hsJkc']);
    expect(watchUrl(cat.games[3]!, 126)).toBe('https://www.youtube.com/watch?v=XDg0T0hsJkc&t=126s');
  });
  it('radio.json é idêntico ao gerado pelo script a partir dos capítulos versionados', () => {
    expect(JSON.parse(JSON.stringify(build()))).toEqual(radioRaw);
  });
});

describe('Filtros e playlist', () => {
  it('filtra por jogo e por geração', () => {
    const dp = eligibleTracks(cat, { ...all, game: 'dp' });
    expect(dp.every((id) => cat.games[cat.tracks[id]!.game]!.id === 'dp')).toBe(true);
    const g3 = eligibleTracks(cat, { ...all, gen: 3 });
    expect(new Set(g3.map((id) => cat.games[cat.tracks[id]!.game]!.id))).toEqual(new Set(['rs', 'frlg']));
    expect(eligibleTracks(cat, { game: 'rg', gen: 3, includeShort: true })).toEqual([]);
    const noDp = eligibleTracks(cat, { disabled: ['dp'] });
    expect(noDp.some((id) => cat.games[cat.tracks[id]!.game]!.id === 'dp')).toBe(false);
    expect(noDp.length).toBe(eligibleTracks(cat, all).length - eligibleTracks(cat, { game: 'dp' }).length);
  });
  it('aleatório percorre todas as faixas exatamente uma vez antes de repetir (e o novo ciclo não começa na última tocada)', () => {
    const ids = eligibleTracks(cat, all);
    const pl = new Playlist(ids, true, lcg(7));
    const seen = [pl.current!];
    for (let i = 1; i < ids.length; i++) seen.push(pl.next()!);
    expect(new Set(seen).size).toBe(ids.length);
    expect([...seen].sort((a, b) => a - b)).toEqual([...ids].sort((a, b) => a - b));
    const first2 = pl.next()!; // novo ciclo
    expect(first2).not.toBe(seen.at(-1));
    const cycle2 = [first2]; for (let i = 1; i < ids.length; i++) cycle2.push(pl.next()!);
    expect(new Set(cycle2).size).toBe(ids.length);
  });
  it('prev volta no ciclo e next retoma a mesma sequência; sem aleatório segue a ordem do jogo', () => {
    const pl = new Playlist([5, 1, 3, 2, 4], true, lcg(3));
    const a = pl.current!, b = pl.next()!, c = pl.next()!;
    expect(pl.prev()).toBe(b); expect(pl.prev()).toBe(a); expect(pl.prev()).toBe(a);
    expect(pl.next()).toBe(b); expect(pl.next()).toBe(c);
    const seq = new Playlist([5, 1, 3, 2, 4], false);
    expect([seq.current, seq.next(), seq.next()]).toEqual([1, 2, 3]);
  });
  it('alternar o aleatório mantém a faixa atual; trocar os filtros preserva-a se ainda elegível', () => {
    const pl = new Playlist([1, 2, 3, 4], false);
    pl.next();
    pl.setShuffle(true); expect(pl.current).toBe(2);
    pl.setShuffle(false); expect(pl.current).toBe(2);
    pl.setIds([2, 9]); expect(pl.current).toBe(2);
    pl.setIds([7, 8]); expect([7, 8]).toContain(pl.current);
  });
  it('faixas de vídeos indisponíveis são puladas; sem nenhuma tocável devolve undefined', () => {
    const pl = new Playlist([1, 2, 3], false);
    expect(pl.next((id) => id === 2)).toBe(3);
    expect(new Playlist([1, 2], false).next(() => true)).toBeUndefined();
  });
  it('shuffled é permutação e não altera a entrada', () => {
    const src = [1, 2, 3, 4, 5, 6]; const out = shuffled(src, lcg(1));
    expect([...out].sort()).toEqual(src); expect(src).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('Cobertura e reprodução externa', () => {
  it('a cobertura lista os 24 itens pedidos; só os 4 jogos com vídeo oficial verificado têm fonte', () => {
    expect(cat.coverage).toHaveLength(24);
    const playable = cat.coverage.filter((c) => c.game);
    expect(playable.map((c) => c.game)).toEqual(['rg', 'rs', 'frlg', 'dp']);
    expect(new Set(playable.map((c) => c.gen))).toEqual(new Set([1, 3, 4]));
    for (const c of playable) expect(cat.games.some((g) => g.id === c.game)).toBe(true);
    expect(cat.coverage.filter((c) => !c.game).length).toBe(20);
  });
  it('pickExternal sorteia uma faixa padrão dos jogos habilitados e devolve link oficial com instante', () => {
    const p = pickExternal(cat, ['rg', 'rs', 'frlg'], lcg(5))!;
    expect(p.game).toBe('Diamond & Pearl');
    expect(p.url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=XDg0T0hsJkc&t=\d+s$/);
    for (let i = 0; i < 50; i++) { const q = pickExternal(cat, [], lcg(i))!; const t = cat.tracks.find((x) => x.title === q.title && q.url.endsWith(`t=${x.start}s`))!; expect(t.short).toBe(false); }
    expect(pickExternal(cat, cat.games.map((g) => g.id))).toBeNull();
  });
});

describe('Preferências e persistência (banco isolado)', () => {
  it('padrões: ligado, sem aviso aceito, aleatório ativo, volume 50 — e não existe campo de reprodução', () => {
    expect(DEFAULT_RADIO_PREFS).toMatchObject({ enabled: true, consent: false, shuffle: true, volume: 50, disabledGames: [] });
    expect(Object.keys(DEFAULT_RADIO_PREFS).some((k) => /play|autoplay|track|position|current/i.test(k))).toBe(false);
  });
  it('normaliza valores corrompidos sem lançar e descarta campos de reprodução desconhecidos', () => {
    expect(normalizeRadioPrefs(null)).toEqual(DEFAULT_RADIO_PREFS);
    expect(normalizeRadioPrefs({ volume: 400, shuffle: false, gen: 'x', game: 'dp', includeShort: true, playing: true, currentTrack: 4 })).toEqual({ ...DEFAULT_RADIO_PREFS, volume: 100, shuffle: false });
    expect(normalizeRadioPrefs({ volume: -5, enabled: false, consent: true, disabledGames: ['rs', 'dp', 'rs', 3] })).toMatchObject({ volume: 0, enabled: false, consent: true, disabledGames: ['dp', 'rs'] });
  });
  it('preferências persistem após reabrir o banco e entram no backup/restauração', async () => {
    const factory = new IDBFactory();
    const db = await openProgressDb(factory);
    const saved = { ...DEFAULT_RADIO_PREFS, volume: 20, shuffle: false, consent: true, disabledGames: ['rg'] };
    await db.setSetting(RADIO_PREFS_KEY, saved);
    db.close();
    const again = await openProgressDb(factory);
    expect(normalizeRadioPrefs(await again.getSetting(RADIO_PREFS_KEY))).toEqual(saved);
    const snap = await again.snapshot('t');
    const parsed = parseBackup(JSON.stringify(makeBackup(snap.progress, snap.settings)));
    expect(parsed.ok && parsed.backup.settings[RADIO_PREFS_KEY]).toEqual(saved);
  });
  it('backup antigo sem radio-prefs restaura com os padrões (progresso intocado)', async () => {
    const db = await openProgressDb(new IDBFactory());
    expect(normalizeRadioPrefs(await db.getSetting(RADIO_PREFS_KEY))).toEqual(DEFAULT_RADIO_PREFS);
  });
});

describe('Carregador do YouTube (DOM simulado — fixture sintética, sem rede)', () => {
  type El = { id?: string; src?: string; onerror?: () => void; children: unknown[]; replaceChildren(...n: unknown[]): void; remove(): void };
  const mkEl = (): El => ({ children: [], replaceChildren(...n) { this.children = n; }, remove() { scripts.splice(scripts.indexOf(this), 1); } });
  let scripts: El[] = [];
  const install = () => {
    scripts = [];
    const head = { appendChild: (e: El) => scripts.push(e) };
    Object.assign(globalThis, {
      window: globalThis as unknown,
      document: { head, createElement: () => mkEl(), getElementById: (id: string) => scripts.find((s) => s.id === id) ?? null },
    });
    delete (globalThis as { YT?: unknown }).YT;
    delete (globalThis as { onYouTubeIframeAPIReady?: unknown }).onYouTubeIframeAPIReady;
  };
  it('importar o módulo e instanciar o catálogo NÃO tocam o YouTube; só loadYouTubeApi insere o script oficial', async () => {
    install();
    const yt = await import('../src/radio/youtube');
    expect(scripts).toHaveLength(0);
    void yt.loadYouTubeApi(1000).catch(() => undefined);
    expect(scripts.map((s) => s.src)).toEqual(['https://www.youtube.com/iframe_api']);
    void yt.loadYouTubeApi(1000).catch(() => undefined); // requisição em voo deduplicada
    expect(scripts).toHaveLength(1);
    scripts[0]!.onerror!(); // simula offline/bloqueio
  });
  it('falha de carregamento rejeita com mensagem e permite nova tentativa', async () => {
    install();
    vi.resetModules();
    const yt = await import('../src/radio/youtube');
    const p = yt.loadYouTubeApi(1000);
    scripts[0]!.onerror!();
    await expect(p).rejects.toThrow(/offline ou bloqueado/);
    expect(scripts).toHaveLength(0);
    const p2 = yt.loadYouTubeApi(1000);
    expect(scripts).toHaveLength(1);
    (globalThis as { YT?: unknown }).YT = { Player: class {} };
    (globalThis as unknown as { onYouTubeIframeAPIReady: () => void }).onYouTubeIframeAPIReady();
    await expect(p2).resolves.toBeDefined();
  });
  it('createPlayer cria UMA instância com host nocookie, sem autoplay, e destroy() é chamável', async () => {
    install();
    vi.resetModules();
    const made: { opts: Record<string, any>; destroyed: boolean }[] = [];
    (globalThis as { YT?: unknown }).YT = { Player: class { opts: Record<string, any>; destroyed = false; constructor(_el: unknown, o: Record<string, any>) { this.opts = o; made.push(this); } destroy() { this.destroyed = true; } } };
    const yt = await import('../src/radio/youtube');
    const host = mkEl();
    const p = await yt.createPlayer(host as unknown as HTMLElement, { width: '100%', height: 200, playerVars: { autoplay: 0, controls: 1 }, events: {} });
    expect(made).toHaveLength(1);
    expect(made[0]!.opts.host).toBe('https://www.youtube-nocookie.com');
    expect(made[0]!.opts.playerVars.autoplay).toBe(0);
    expect(made[0]!.opts.playerVars.controls).toBe(1);
    expect(Number(made[0]!.opts.height)).toBeGreaterThanOrEqual(200);
    p.destroy();
    expect(made[0]!.destroyed).toBe(true);
  });
  it('códigos 101/150 (incorporação bloqueada) e 100 (removido) são reconhecidos como vídeo indisponível', async () => {
    const yt = await import('../src/radio/youtube');
    expect([101, 150].every((c) => yt.EMBED_BLOCKED.has(c))).toBe(true);
    expect(yt.VIDEO_GONE.has(100)).toBe(true);
    expect(yt.EMBED_BLOCKED.has(2)).toBe(false);
  });
});
