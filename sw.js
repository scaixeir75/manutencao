// Cache público e explícito da shell PWA. Nunca é uma cache de dados da aplicação.
const CACHE_PREFIX = 'pmp-public-shell-';
const CACHE = `${CACHE_PREFIX}v20`;
const LEGACY_CACHES = new Set([
  'manutencao-v2', 'manutencao-v3', 'manutencao-v4', 'manutencao-v5', 'manutencao-v6',
  'manutencao-v9', 'manutencao-v10', 'manutencao-v11', 'manutencao-v12'
]);
const PUBLIC_ASSETS = [
  './', './index.html', './photo-ai-contract.js', './photo-ai-config.js',
  './photo-ai-assisted-core.mjs', './photo-ai-assisted-form.mjs', './folha44-importar.mjs', './diary-classification.mjs',
  './manifest.webmanifest', './icon-192.png', './icon-512.png'
];

// Leitor da folha 44 e SDK do Firebase, na versão exata que a app usa: sem eles não se lê nem se entra sem rede.
// Guardam-se à parte da instalação: uma falha aqui nunca impede a app de abrir. São fixos: mudam só com a versão da cache.
const READER_ASSETS = [
  './folha44-tabela.worker.mjs',
  './leitor-folha44/leitor.worker.mjs', './leitor-folha44/folha44-leitor.mjs',
  './leitor-folha44/modelo.bin', './leitor-folha44/referencia.bin'
];
const SDK_ASSETS = ['app', 'auth', 'database'].map(name => `https://www.gstatic.com/firebasejs/10.12.2/firebase-${name}.js`);

function appUrl(asset) { return new URL(asset, self.registration.scope); }
function publicAssetUrls() { return PUBLIC_ASSETS.map(asset => appUrl(asset)); }

function hasPrivateRequestHeaders(request) {
  const cacheControl = request.headers.get('cache-control') || '';
  return request.headers.has('authorization') || /(?:^|,)\s*(?:no-store|private)\b/i.test(cacheControl);
}

function hasPrivateResponseHeaders(response) {
  const cacheControl = response.headers.get('cache-control') || '';
  return /(?:^|,)\s*(?:no-store|private)\b/i.test(cacheControl);
}

function isPublicAssetRequest(request, url) {
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search || hasPrivateRequestHeaders(request)) return false;
  return publicAssetUrls().some(assetUrl => assetUrl.href === url.href);
}

function isAppNavigation(request, url) {
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== self.location.origin || hasPrivateRequestHeaders(request)) return false;
  return url.pathname.startsWith(new URL(self.registration.scope).pathname);
}

function isShellNavigation(url) {
  return [appUrl('./').href, appUrl('./index.html').href].includes(url.href);
}

function canStorePublicResponse(response) { return response && response.ok && !hasPrivateResponseHeaders(response); }

async function cachePublicResponse(request, response) {
  if (!canStorePublicResponse(response)) return;
  const cache = await caches.open(CACHE);
  await cache.put(request, response.clone());
}

function fixedAssetUrls() { return [...READER_ASSETS.map(asset => appUrl(asset).href), ...SDK_ASSETS]; }

function isFixedAssetRequest(request, url) {
  return request.method === 'GET' && !hasPrivateRequestHeaders(request) && fixedAssetUrls().includes(url.href);
}

async function storeFixedAsset(url) {
  const cache = await caches.open(CACHE);
  if (await cache.match(url)) return;
  const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (canStorePublicResponse(response)) await cache.put(url, response);
}

function storeFixedAssets() { return Promise.all(fixedAssetUrls().map(url => storeFixedAsset(url).catch(() => {}))); }

async function cacheFirstFixedAsset(request, url) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(url.href);
  if (cached) return cached;
  const response = await fetch(request);
  if (canStorePublicResponse(response) && response.type !== 'opaque') await cache.put(url.href, response.clone());
  return response;
}

async function networkFirstPublicAsset(request) {
  try {
    const response = await fetch(request);
    await cachePublicResponse(request, response);
    return response;
  } catch (error) {
    const cached = await (await caches.open(CACHE)).match(request);
    if (cached) return cached;
    throw error;
  }
}

async function networkFirstNavigation(request) {
  try {
    const response = await fetch(request);
    // Só a shell conhecida é atualizada. Uma rota dinâmica nunca vira conteúdo offline.
    if (isShellNavigation(new URL(request.url)) && canStorePublicResponse(response)) await cachePublicResponse(appUrl('./index.html'), response);
    return response;
  } catch (error) {
    const cached = await (await caches.open(CACHE)).match(appUrl('./index.html'));
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(publicAssetUrls())).then(storeFixedAssets).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => (key.startsWith(CACHE_PREFIX) && key !== CACHE) || LEGACY_CACHES.has(key)).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (isAppNavigation(request, url)) { event.respondWith(networkFirstNavigation(request)); return; }
  if (isFixedAssetRequest(request, url)) { event.respondWith(cacheFirstFixedAsset(request, url)); return; }
  if (isPublicAssetRequest(request, url)) event.respondWith(networkFirstPublicAsset(request));
});

self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
  // A app pede-o ao abrir com rede: completa o que tiver falhado na instalação.
  if (event.data === 'completar') event.waitUntil(storeFixedAssets());
});
