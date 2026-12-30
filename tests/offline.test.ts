import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cancelDownload, dataPacks, downloadPacks, spriteUrls, statusOf, type FileInfo, type Pack } from '../src/app/offline';
import type { Sprites } from '../src/data/catalog';
import { rawUrl } from '../src/domain/mirror';

vi.hoisted(() => { vi.stubGlobal('__APP_VERSION__', 'teste'); }); // no build, o Vite define a versão

const json = <T,>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T;
const files = json<{ files: Record<string, FileInfo> }>('public/data/v1/manifest.json').files;
const sprites = json<Sprites>('public/data/v1/sprites.json');

class FakeCache {
  saved = new Map<string, Response>();
  full = false;
  keys = async () => [...this.saved.keys()].map((url) => ({ url }));
  put = async (url: string, r: Response) => { if (this.full) throw new DOMException('cheio', 'QuotaExceededError'); this.saved.set(url, r); };
}
let cache: FakeCache;
const items = (n: number) => Array.from({ length: n }, (_, i) => ({ url: `https://site.test/${i}`, bytes: 10 }));
const pack = (n: number): Pack => ({ id: 'core', label: '', description: '', cache: 'pbl-teste', items: items(n), bytes: n * 10 });

beforeEach(() => {
  cache = new FakeCache();
  vi.stubGlobal('location', { href: 'https://site.test/app/#/settings' });
  vi.stubGlobal('caches', { open: async () => cache });
  vi.stubGlobal('fetch', vi.fn(async () => new Response('x')));
});
afterEach(() => vi.unstubAllGlobals());

it('todo arquivo do catálogo pertence a exatamente um pacote', () => {
  const urls = dataPacks(files).flatMap((p) => p.items.map((i) => i.url));
  expect(new Set(urls).size).toBe(urls.length);
  for (const name of Object.keys(files)) expect(urls.filter((u) => u.endsWith(`/data/v1/${name}`)), name).toHaveLength(1);
});
it('os limites do Service Worker comportam o "Baixar tudo"', () => {
  const max = Number(/SPRITE_MAX = (\d+)/.exec(readFileSync('public/sw.js', 'utf8'))![1]);
  const urls = spriteUrls(sprites);
  expect(urls.length).toBeGreaterThan(1600);
  expect(urls.length).toBeLessThan(max);
  expect(urls.every((u) => u.startsWith('https://cdn.jsdelivr.net/') && u.endsWith('.png'))).toBe(true);
});
it('conta como guardada a imagem salva pelo endereço antigo', () => {
  const [url] = spriteUrls(sprites);
  const one: Pack = { ...pack(0), items: [{ url: url!, bytes: 5 }] };
  expect(statusOf(one, new Set())).toEqual({ cached: 0, total: 1, missing: 5 });
  expect(statusOf(one, new Set([rawUrl(url!)!]))).toEqual({ cached: 1, total: 1, missing: 0 });
});
it('baixa só o que falta', async () => {
  await cache.put('https://site.test/0', new Response('x'));
  expect(await downloadPacks([pack(5)])).toEqual({ state: 'done' });
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(cache.saved.size).toBe(5);
});
it('uma falha isolada não para o resto e é informada', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response('x', { status: url.endsWith('/3') ? 404 : 200 })));
  expect(await downloadPacks([pack(20)])).toEqual({ state: 'partial', failed: 1 });
  expect(cache.saved.size).toBe(19);
});
it('para quando a conexão cai, sem tentar a lista inteira', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('rede'); }));
  expect(await downloadPacks([pack(500)])).toEqual({ state: 'offline' });
  expect(vi.mocked(fetch).mock.calls.length).toBeLessThan(60);
});
it('para quando falta espaço', async () => {
  cache.full = true;
  expect(await downloadPacks([pack(50)])).toEqual({ state: 'full' });
});
it('cancelar mantém o que já foi guardado e permite baixar de novo', async () => {
  let n = 0;
  vi.stubGlobal('fetch', vi.fn(async () => { if (++n === 10) cancelDownload(); return new Response('x'); }));
  expect(await downloadPacks([pack(100)])).toEqual({ state: 'cancelled' });
  const kept = cache.saved.size;
  expect(kept).toBeGreaterThan(0);
  expect(kept).toBeLessThan(100);
  expect(await downloadPacks([pack(100)])).toEqual({ state: 'done' });
});
