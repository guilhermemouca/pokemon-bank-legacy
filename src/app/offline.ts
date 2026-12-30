import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { FEMALE_SPRITE_IDS, NAMED_FORM_SPRITES } from '../catalog/sprite-variants';
import { loadSprites, spriteUrl, type Sprites } from '../data/catalog';
import { rawUrl } from '../domain/mirror';
import { GIGANTAMAX_ICON, MARKS, markIconUrl, type MarkId } from '../domain/origin-marks';

/**
 * Downloads para uso offline e gestão do espaço. Só mexe em caches `pbl-*` deste projeto; nunca no IndexedDB `pbl-progress`
 * (dados pessoais ≠ cache descartável). Os nomes dos caches são os mesmos do Service Worker (`public/sw.js`).
 */
const CACHE_PREFIX = 'pbl-';
const DATA_CACHE = `pbl-data-${__APP_VERSION__}`;
const SHELL_CACHE = `pbl-shell-${__APP_VERSION__}`;
const ASSET_CACHE = 'pbl-assets';
const SPRITE_CACHE = 'pbl-sprites';
const absolute = (path: string) => new URL(import.meta.env.BASE_URL + path, location.href).href;

// ---------------------------------------------------------------- pacotes
export type PackId = 'app' | 'sprites' | 'core' | 'encounters' | 'moves' | 'planner';
export interface OfflineItem { url: string; /** Tamanho estimado do download. */ bytes: number }
export interface Pack { id: PackId; label: string; description: string; cache: string; items: OfflineItem[]; bytes: number }
export interface FileInfo { bytes: number; gzip: number }

const DATA_PACKS: { id: PackId; label: string; description: string; match: RegExp }[] = [
  { id: 'core', label: 'Catálogos principais', description: 'Espécies, formas, jogos e locais.', match: /^(index|core|forms|pokemon|sprites|coverage|locations|manifest)\.json$|^species\// },
  { id: 'encounters', label: 'Encontros', description: 'Onde encontrar cada espécie e de que jogo ela pode vir.', match: /^(encounters|origins)\// },
  { id: 'moves', label: 'Movimentos e habilidades', description: 'Lista completa e quem aprende cada movimento.', match: /^(moves|abilities|abilitymap)\.json$|^(movelearn|learnsets)\// },
  { id: 'planner', label: 'Capture Planner', description: 'Reprodução, origens preferidas e dependência do Bank.', match: /^(breeding|preferred|speciesbank)\.json$/ },
];
/** Média medida na revisão fixada de PokeAPI/sprites: 2.305.039 bytes em 1.644 imagens (listagem do GitHub, 2026-12-30). */
const SPRITE_BYTES = 1402;

const pack = (id: PackId, label: string, description: string, cache: string, items: OfflineItem[]): Pack =>
  ({ id, label, description, cache, items, bytes: items.reduce((n, i) => n + i.bytes, 0) });

/** Todas as imagens de Pokémon que as telas podem pedir (padrão, fêmeas e formas) e os símbolos de origem. */
export function spriteUrls(s: Sprites): string[] {
  const zero = spriteUrl(s, 0);
  const marks = (Object.keys(MARKS) as MarkId[]).map(markIconUrl).filter((u): u is string => !!u);
  return [...new Set([
    ...s.defaultFront.map((id) => spriteUrl(s, id)),
    ...[...FEMALE_SPRITE_IDS].map((id) => spriteUrl(s, id).replace('/pokemon/', '/pokemon/female/')),
    ...[...NAMED_FORM_SPRITES].map((name) => zero.replace('/0.png', `/${name}.png`)),
    ...marks, GIGANTAMAX_ICON,
  ])];
}
/** Divide os arquivos do catálogo entre os pacotes. */
export const dataPacks = (files: Record<string, FileInfo>): Pack[] => DATA_PACKS.map((d) => pack(d.id, d.label, d.description, DATA_CACHE, [
  ...(d.id === 'core' ? [{ url: absolute('data/v1/manifest.json'), bytes: 0 }] : []),
  ...Object.entries(files).filter(([name]) => d.match.test(name)).map(([name, f]) => ({ url: absolute(`data/v1/${name}`), bytes: f.gzip })),
]));

async function loadPacks(): Promise<Pack[]> {
  const json = async <T,>(url: string) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json() as T;
  };
  const [manifest, sprites, app] = await Promise.all([
    json<{ files: Record<string, FileInfo> }>(absolute('data/v1/manifest.json')),
    loadSprites(),
    // A versão no endereço evita receber a lista de um build anterior. No servidor de desenvolvimento a lista não existe.
    import.meta.env.DEV ? null : json<[string, number][]>(absolute(`offline.json?v=${__APP_VERSION__}`)),
  ]);
  return [
    ...(app ? [pack('app', 'Telas do app', 'Todas as telas, inclusive as que você ainda não abriu.', ASSET_CACHE, app.map(([name, bytes]) => ({ url: absolute(name), bytes })))] : []),
    ...dataPacks(manifest.files),
    // Por último: são muitas e, se o download parar no meio, o resto já funciona.
    pack('sprites', 'Imagens dos Pokémon', 'Espécies, formas, fêmeas e símbolos de origem.', SPRITE_CACHE, spriteUrls(sprites).map((url) => ({ url, bytes: SPRITE_BYTES }))),
  ];
}

// ---------------------------------------------------------------- situação
export interface PackStatus { cached: number; total: number; /** Bytes que ainda faltam baixar. */ missing: number }
const isCached = (keys: ReadonlySet<string>, url: string) => {
  const raw = rawUrl(url); // versões antigas guardavam a mesma imagem pelo endereço do GitHub
  return keys.has(url) || (raw !== null && keys.has(raw));
};
export function statusOf(p: Pack, keys: ReadonlySet<string>): PackStatus {
  const left = p.items.filter((i) => !isCached(keys, i.url));
  return { cached: p.items.length - left.length, total: p.items.length, missing: left.reduce((n, i) => n + i.bytes, 0) };
}
const keysOf = async (name: string) => new Set((await (await caches.open(name)).keys()).map((r) => r.url));
async function readStatus(packs: Pack[]): Promise<Partial<Record<PackId, PackStatus>>> {
  const names = [...new Set(packs.map((p) => p.cache))];
  const keys = new Map(await Promise.all(names.map(async (n) => [n, await keysOf(n)] as const)));
  return Object.fromEntries(packs.map((p) => [p.id, statusOf(p, keys.get(p.cache)!)]));
}

// ---------------------------------------------------------------- download
/** O download pertence ao app, não à tela: continua se a pessoa for para outra, até terminar ou ser cancelado. */
export interface Run { ids: PackId[]; done: number; total: number }
let run: Run | null = null;
let abort: AbortController | null = null;
const listeners = new Set<() => void>();
const publish = (next: Run | null) => { run = next; listeners.forEach((f) => f()); };
const useRun = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => run);
export const cancelDownload = () => abort?.abort();

/** São muitos arquivos pequenos em HTTP/2: o tempo vem da espera por resposta, não do tamanho. */
const PARALLEL = 16, GIVE_UP = 32;
export type Outcome = { state: 'done' } | { state: 'cancelled' } | { state: 'partial'; failed: number } | { state: 'full' } | { state: 'offline' };

/** Baixa só o que falta. Falhas isoladas não param o resto; muitas seguidas indicam falta de conexão. */
export async function downloadPacks(packs: Pack[]): Promise<Outcome> {
  if (run) return { state: 'cancelled' };
  const control = abort = new AbortController();
  const { signal } = control;
  publish({ ids: packs.map((p) => p.id), done: 0, total: 1 });
  let failed = 0, streak = 0, stop: 'full' | 'offline' | null = null;
  try {
    const queue: { cache: Cache; url: string }[] = [];
    for (const p of packs) {
      const [cache, keys] = [await caches.open(p.cache), await keysOf(p.cache)];
      for (const i of p.items) if (!isCached(keys, i.url)) queue.push({ cache, url: i.url });
    }
    const total = queue.length, step = Math.max(1, Math.floor(total / 100));
    let next = 0, done = 0;
    const get = async (url: string): Promise<Response> => {
      const r = await fetch(url, { signal, credentials: 'omit' }).catch(() => null);
      const raw = rawUrl(url);
      if (r?.ok) return r;
      if (raw && !signal.aborted) return get(raw);
      throw new Error(r ? `HTTP ${r.status}` : 'rede');
    };
    const worker = async () => {
      while (next < total && !signal.aborted) {
        const { cache, url } = queue[next++]!;
        try {
          await cache.put(url, await get(url));
          streak = 0;
        } catch (e) {
          if (signal.aborted) return;
          if (e instanceof DOMException && e.name === 'QuotaExceededError') { stop = 'full'; control.abort(); return; }
          failed++;
          if (++streak >= GIVE_UP) { stop = 'offline'; control.abort(); return; }
        }
        if (++done % step === 0) publish({ ids: packs.map((p) => p.id), done, total });
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    if (stop) return { state: stop };
    if (signal.aborted) return { state: 'cancelled' };
    return failed ? { state: 'partial', failed } : { state: 'done' };
  } finally {
    abort = null;
    publish(null);
  }
}

// ---------------------------------------------------------------- limpeza, espaço e limite
export async function clearPack(p: Pack): Promise<void> {
  if (p.cache === SPRITE_CACHE) { await caches.delete(SPRITE_CACHE); return; }
  const cache = await caches.open(p.cache);
  await Promise.all(p.items.map((i) => cache.delete(i.url)));
}
/** Remove caches `pbl-*` de versões anteriores (nunca de outros projetos, nunca o IndexedDB). */
export async function clearOldCaches(): Promise<number> {
  const current = new Set([DATA_CACHE, SPRITE_CACHE, ASSET_CACHE, SHELL_CACHE]);
  const old = (await caches.keys()).filter((k) => k.startsWith(CACHE_PREFIX) && !current.has(k));
  await Promise.all(old.map((k) => caches.delete(k)));
  return old.length;
}

const LIMIT_KEY = 'pbl-offline-limit-mb';
export const getLimitMb = (): number => { const v = Number(localStorage.getItem(LIMIT_KEY)); return Number.isFinite(v) && v > 0 ? v : 50; };
export const setLimitMb = (mb: number) => localStorage.setItem(LIMIT_KEY, String(Math.max(1, Math.round(mb))));
async function cacheBytes(name: string): Promise<number> {
  if (!(await caches.has(name))) return 0;
  const sizes = await Promise.all((await (await caches.open(name)).matchAll()).map(async (r) => (await r.blob()).size));
  return sizes.reduce((a, b) => a + b, 0);
}
export interface StorageInfo { shell: number; data: number; sprites: number }
export async function storageInfo(): Promise<StorageInfo> {
  const [shell, assets, data, sprites] = await Promise.all([SHELL_CACHE, ASSET_CACHE, DATA_CACHE, SPRITE_CACHE].map(cacheBytes));
  return { shell: shell! + assets!, data: data!, sprites: sprites! };
}
/** Aplica o limite configurado: apaga os sprites mais antigos até caber. */
export async function enforceLimit(): Promise<number> {
  const info = await storageInfo();
  let excess = info.shell + info.data + info.sprites - getLimitMb() * 1048576, removed = 0;
  if (excess <= 0 || !(await caches.has(SPRITE_CACHE))) return 0;
  const cache = await caches.open(SPRITE_CACHE);
  for (const req of await cache.keys()) {
    if (excess <= 0) break;
    excess -= (await (await cache.match(req))?.blob())?.size ?? 0;
    await cache.delete(req); removed++;
  }
  return removed;
}
export const fmtBytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Pacotes, o que já está guardado, o espaço usado e o download em andamento. */
export function useOffline() {
  const active = useRun();
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [status, setStatus] = useState<Partial<Record<PackId, PackStatus>>>({});
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [error, setError] = useState(false);
  const refresh = useCallback(async () => {
    if (!packs) return;
    setStatus(await readStatus(packs));
    setInfo(await storageInfo().catch(() => null));
  }, [packs]);
  useEffect(() => {
    if (typeof caches === 'undefined') return;
    let alive = true;
    loadPacks().then((p) => { if (alive) setPacks(p); }, () => { if (alive) setError(true); });
    return () => { alive = false; };
  }, []);
  const idle = active === null;
  useEffect(() => { void refresh(); }, [idle, refresh]);
  return { packs, status, info, error, run: active, refresh };
}
