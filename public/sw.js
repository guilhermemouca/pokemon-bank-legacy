/*
 * Service Worker do Pokémon Bank Legacy. ESCOPO: apenas este projeto (o diretório deste arquivo). Só lê/apaga caches com prefixo `pbl-`
 * (nunca caches de outros projetos em guilhermemouca.github.io) e nunca toca no IndexedDB (`pbl-progress`).
 * A versão vem da query (`sw.js?v=X.Y.Z`): cada versão tem seus próprios caches `pbl-shell-X` e `pbl-data-X`, evitando misturar arquivos de
 * versões diferentes. A nova versão fica em espera até o usuário aceitar a atualização (mensagem SKIP_WAITING).
 */
const VERSION = new URL(self.location.href).searchParams.get('v') || '0';
const SHELL = `pbl-shell-${VERSION}`, DATA = `pbl-data-${VERSION}`, SPRITES = 'pbl-sprites';
const SPRITE_MAX = 600;
const scopeUrl = new URL(self.registration.scope);

self.addEventListener('install', (event) => {
  // Pré-carrega só a estrutura mínima (o restante entra sob demanda ou pelos downloads escolhidos pelo usuário).
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(['./', './manifest.webmanifest?v=2', './icons/icon-192.png?v=2', './icons/icon-512.png?v=2', './icons/icon-maskable-512.png?v=2', './icons/apple-touch-icon.png?v=2'])).catch(() => undefined));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (!name.startsWith('pbl-')) continue; // jamais mexe em caches alheios
      if (name === SHELL || name === DATA || name === SPRITES) continue;
      await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => { if (event.data && event.data.type === 'SKIP_WAITING') void self.skipWaiting(); });

async function cacheFirst(cacheName, request, fetchRequest = request) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(fetchRequest);
  if (res.ok) void cache.put(request, res.clone());
  return res;
}
async function networkFirst(request) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(request);
    if (res.ok) void cache.put('./', res.clone());
    return res;
  } catch (e) {
    const hit = (await cache.match('./')) || (await cache.match(request));
    if (hit) return hit;
    throw e;
  }
}
async function sprite(request) {
  const cache = await caches.open(SPRITES);
  const hit = await cache.match(request.url);
  if (hit) return hit;
  try {
    const res = await fetch(new Request(request.url, { mode: 'cors', credentials: 'omit' })); // CORS: resposta mensurável (não opaca)
    if (res.ok) {
      await cache.put(request.url, res.clone());
      const keys = await cache.keys();
      if (keys.length > SPRITE_MAX) for (const k of keys.slice(0, keys.length - SPRITE_MAX)) await cache.delete(k);
    }
    return res;
  } catch { return fetch(request); }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    if (url.hostname === 'raw.githubusercontent.com' && /\.png$/.test(url.pathname) && req.destination === 'image') event.respondWith(sprite(req));
    return; // demais origens (ex.: YouTube) passam direto
  }
  if (!url.href.startsWith(scopeUrl.href)) return;
  if (req.mode === 'navigate') { event.respondWith(networkFirst(req)); return; }
  if (url.pathname.includes('/data/v1/')) { event.respondWith(cacheFirst(DATA, req)); return; }
  if (url.pathname.endsWith('/sw.js')) return;
  event.respondWith(cacheFirst(SHELL, req));
});
