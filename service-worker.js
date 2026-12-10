// Apenas uma página pública estática no cache; nenhuma sessão, conversa ou API.
const CACHE = 'afinzer-offline-v1';
const OFFLINE = '/offline.html';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(new Request(OFFLINE, {cache:'reload'}))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('afinzer-offline-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(fetch(req, {cache:'no-store'}).catch(async () => {
    const page = await caches.open(CACHE).then(cache => cache.match(OFFLINE));
    return page || new Response('Sem conexão. Reconecte-se para usar o Afinzer.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }));
});
