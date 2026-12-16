// The Pages build supplies the complete list of assets, including lazy-loaded rooms.
const prefix = 'realm:' + self.registration.scope + ':'
const cacheName = prefix + version
const scope = new URL(self.registration.scope)

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    try {
      await cache.addAll(assets.map(path => new Request(new URL(path, scope), { cache: 'reload' })))
      // A CDN edge can still serve the previous HTML during a deployment.
      const index = await cache.match(new URL('./index.html', scope))
      if (!index || !(await index.text()).includes(`name="realm-version" content="${version}"`)) {
        throw Error('Realm release is incomplete')
      }
    } catch (error) {
      await caches.delete(cacheName)
      throw error
    }
    // Older clients cannot request activation. Switch the offline shell, never reload a tab.
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Tabs that defer the update may still need the previous release's lazy chunks.
    const previous = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName)
    for (const key of previous.slice(0, -1)) await caches.delete(key)
    await self.clients.claim()
  })())
})

self.addEventListener('message', event => {
  if (event.data === 'realm:version') event.source?.postMessage({ type: 'realm:version', version })
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope.href)) return
  const url = new URL(request.url)
  const path = request.mode === 'navigate' && url.pathname.replace(/\/+$/, '/') === scope.pathname
    ? './index.html' : './' + url.pathname.slice(scope.pathname.length)
  if (!assets.includes(path)) {
    if (path.startsWith('./assets/')) {
      event.respondWith((async () => {
        for (const key of await caches.keys()) {
          if (!key.startsWith(prefix) || key === cacheName) continue
          const cached = await caches.match(new URL(path, scope), { cacheName: key })
          if (cached) return cached
        }
        return fetch(request)
      })())
    }
    return
  }
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return await cache.match(new URL(path, scope)) ?? fetch(request)
  })())
})
