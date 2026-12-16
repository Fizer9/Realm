// The Pages build supplies the complete list of assets, including lazy-loaded rooms.
const prefix = 'realm:' + self.registration.scope + ':'
const cacheName = prefix + version
const scope = new URL(self.registration.scope)

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(assets.map(path => new Request(new URL(path, scope), { cache: 'reload' })))
  ))
})

// Let open windows finish using their previous set of chunks before upgrading.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope.href)) return
  const url = new URL(request.url)
  const path = request.mode === 'navigate' && url.pathname === scope.pathname
    ? './index.html' : './' + url.pathname.slice(scope.pathname.length)
  if (!assets.includes(path)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return await cache.match(new URL(path, scope)) ?? fetch(request)
  })())
})
