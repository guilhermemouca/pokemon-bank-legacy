/*
 * Service Worker do PokéBridge. ESCOPO: apenas este projeto (o diretório deste arquivo). Só lê/apaga caches com prefixo `pbl-`
 * (nunca caches de outros projetos em guilhermemouca.github.io) e nunca toca no IndexedDB (`pbl-progress`).
 * A versão vem da query (`sw.js?v=X.Y.Z`): cada versão tem seus próprios caches `pbl-shell-X` e `pbl-data-X`, evitando misturar arquivos de
 * versões diferentes. A nova versão fica em espera até o usuário aceitar a atualização (mensagem SKIP_WAITING).
 */
const VERSION = new URL(self.location.href).searchParams.get('v') || '0';
const SHELL = `pbl-shell-${VERSION}`, DATA = `pbl-data-${VERSION}`, SPRITES = 'pbl-sprites';
/* Arquivos de `assets/` têm hash no nome (o conteúdo nunca muda): um cache que atravessa versões evita baixar de novo o que não mudou. */
const ASSETS = 'pbl-assets', ASSETS_MAX = 400;
const NAV_TIMEOUT = 3500;
/* Acima do total de imagens do "Baixar tudo" (cerca de 1.650), para o limite nunca apagar o que a pessoa baixou. */
const SPRITE_MAX = 2500;
const scopeUrl = new URL(self.registration.scope);

self.addEventListener('install', (event) => {
  // Pré-carrega só a estrutura mínima (o restante entra sob demanda ou pelos downloads escolhidos pelo usuário).
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(['./', './manifest.webmanifest?v=5', './icons/icon-192.png?v=3', './icons/icon-512.png?v=3', './icons/icon-maskable-512.png?v=3', './icons/apple-touch-icon.png?v=3'])).catch(() => undefined));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (!name.startsWith('pbl-')) continue; // jamais mexe em caches alheios
      if (name === SHELL || name === DATA || name === SPRITES || name === ASSETS) continue;
      if (name.startsWith('pbl-data-')) await carryData(name).catch(() => undefined);
      if (name.startsWith('pbl-shell-')) await carryAssets(name).catch(() => undefined);
      await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

const sha256 = async (res) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await res.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Dados baixados para uso offline passam à versão nova quando o conteúdo é idêntico (hash do manifest novo). */
async function carryData(oldName) {
  const res = await fetch(new URL('data/v1/manifest.json', scopeUrl), { cache: 'no-cache' });
  if (!res.ok) return;
  const { files } = await res.json();
  const from = await caches.open(oldName), to = await caches.open(DATA);
  for (const request of await from.keys()) {
    const name = new URL(request.url).pathname.split('/data/v1/')[1];
    if (!name || !files[name] || await to.match(request)) continue;
    const hit = await from.match(request);
    if (hit && await sha256(hit.clone()) === files[name].sha256) await to.put(request, hit);
  }
}

async function carryAssets(oldName) {
  const from = await caches.open(oldName), to = await caches.open(ASSETS);
  for (const request of await from.keys()) {
    if (!request.url.includes('/assets/') || await to.match(request)) continue;
    const hit = await from.match(request);
    if (hit) await to.put(request, hit);
  }
  await trim(to, ASSETS_MAX);
}

async function trim(cache, max) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(k);
}

self.addEventListener('message', (event) => { if (event.data && event.data.type === 'SKIP_WAITING') void self.skipWaiting(); });

async function cacheFirst(cacheName, request, fetchRequest = request) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(fetchRequest);
  if (res.ok) void cache.put(request, res.clone());
  return res;
}
async function asset(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) void cache.put(request, res.clone()).then(() => trim(cache, ASSETS_MAX));
  return res;
}
/** Rede primeiro, mas sem prender a abertura: em rede lenta, depois do limite vale a página já guardada. */
async function networkFirst(event) {
  const request = event.request;
  const cache = await caches.open(SHELL);
  const saved = (await cache.match('./')) || (await cache.match(request));
  const network = fetch(request).then(async (res) => { if (res.ok) await cache.put('./', res.clone()); return res; });
  if (!saved) return network;
  event.waitUntil(network.catch(() => undefined));
  return Promise.race([network.catch(() => saved), new Promise((ok) => setTimeout(() => ok(saved), NAV_TIMEOUT))]);
}
const rawUrl = (url) => url.replace(/^https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)@([^/]+)\//, 'https://raw.githubusercontent.com/$1/$2/$3/');
let spritePuts = 0;
async function sprite(request) {
  const cache = await caches.open(SPRITES);
  // Versões anteriores guardavam a mesma imagem pelo endereço do GitHub; ela continua valendo.
  const hit = await cache.match(request.url) || await cache.match(rawUrl(request.url));
  if (hit) return hit;
  try {
    const res = await fetch(new Request(request.url, { mode: 'cors', credentials: 'omit' })); // CORS: resposta mensurável (não opaca)
    if (res.ok) {
      await cache.put(request.url, res.clone());
      if (spritePuts++ % 20 === 0) await trim(cache, SPRITE_MAX); // listar o cache a cada imagem custava caro
    }
    return res;
  } catch { return fetch(request); }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    if ((url.hostname === 'raw.githubusercontent.com' || url.hostname === 'cdn.jsdelivr.net') && /\.png$/.test(url.pathname) && req.destination === 'image') event.respondWith(sprite(req));
    return; // demais origens (ex.: YouTube) passam direto
  }
  if (!url.href.startsWith(scopeUrl.href)) return;
  if (req.mode === 'navigate') { event.respondWith(networkFirst(event)); return; }
  if (url.pathname.includes('/data/v1/')) { event.respondWith(cacheFirst(DATA, req)); return; }
  if (url.pathname.endsWith('/sw.js')) return;
  if (url.pathname.includes('/assets/')) { event.respondWith(asset(req)); return; }
  event.respondWith(cacheFirst(SHELL, req));
});
