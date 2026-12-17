/**
 * Integração mínima com a YouTube IFrame Player API (sem biblioteca, sem chave de API). Só é importado após a ativação voluntária:
 * nenhuma requisição ao YouTube ocorre antes de `loadYouTubeApi()`. Referências: developers.google.com/youtube/iframe_api_reference
 */
export const YT_STATE = { Unstarted: -1, Ended: 0, Playing: 1, Paused: 2, Buffering: 3, Cued: 5 } as const;
export interface YtPlayer {
  playVideo(): void; pauseVideo(): void; setVolume(v: number): void; destroy(): void;
  loadVideoById(o: { videoId: string; startSeconds?: number; endSeconds?: number }): void;
  cueVideoById(o: { videoId: string; startSeconds?: number; endSeconds?: number }): void;
  getPlayerState(): number;
}
interface YtEvent { data: number; target: YtPlayer }
export interface YtOptions {
  host: string; width: string | number; height: string | number; videoId?: string;
  playerVars: Record<string, string | number>;
  events: { onReady?: (e: YtEvent) => void; onStateChange?: (e: YtEvent) => void; onError?: (e: YtEvent) => void };
}
interface YtNamespace { Player: new (el: HTMLElement, o: YtOptions) => YtPlayer }
declare global { interface Window { YT?: YtNamespace; onYouTubeIframeAPIReady?: () => void } }

/** Erros do player que significam "não reproduzível aqui" (101/150 = incorporação não permitida; 100 = removido/privado). */
export const EMBED_BLOCKED = new Set([101, 150]);
export const VIDEO_GONE = new Set([100]);

let api: Promise<YtNamespace> | null = null;
export function loadYouTubeApi(timeoutMs = 15000): Promise<YtNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  api ??= new Promise<YtNamespace>((resolve, reject) => {
    const fail = (why: string) => { api = null; document.getElementById('pbl-yt-api')?.remove(); reject(new Error(why)); };
    const timer = setTimeout(() => fail('tempo esgotado ao carregar o player do YouTube'), timeoutMs);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); prev?.(); window.YT ? resolve(window.YT) : fail('API do YouTube indisponível'); };
    const s = document.createElement('script');
    s.id = 'pbl-yt-api';
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => { clearTimeout(timer); fail('não foi possível conectar ao YouTube (offline ou bloqueado)'); };
    document.head.appendChild(s);
  });
  return api;
}

/** Cria a ÚNICA instância do player dentro de `host` (um filho novo substituído pelo iframe). `destroy()` remove o iframe. */
export async function createPlayer(host: HTMLElement, o: Omit<YtOptions, 'host'>): Promise<YtPlayer> {
  const YT = await loadYouTubeApi();
  const mount = document.createElement('div');
  host.replaceChildren(mount);
  // youtube-nocookie.com: modo de privacidade aprimorada (não grava cookies de acompanhamento só por carregar o player).
  return new YT.Player(mount, { ...o, host: 'https://www.youtube-nocookie.com' });
}
