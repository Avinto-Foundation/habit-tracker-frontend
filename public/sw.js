/*
 * HabitSquad's service worker: shows push notifications and opens the right page
 * when one is clicked. It does nothing else (no caching, no offline mode).
 *
 * The server sends JSON: { title, body, url, tag }. A newer message with the same
 * tag replaces the older one instead of piling up.
 */

self.addEventListener('install', () => {
  self.skipWaiting() // use a new version straight away
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim()) // so clicks can move open tabs to a page
})

self.addEventListener('push', (event) => {
  let message
  try {
    message = event.data ? event.data.json() : {}
  } catch {
    message = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'HabitSquad', {
      body: message.body || '',
      tag: message.tag,
      icon: '/favicon.svg',
      data: { url: message.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil(openPage(url))
})

/** Use an open HabitSquad tab if there is one (go to the page there), else open one. */
async function openPage(url) {
  const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const sameApp = tabs.filter((tab) => new URL(tab.url).origin === self.location.origin)
  const tab = sameApp.find((candidate) => candidate.url === url) || sameApp[0]
  if (tab) {
    try {
      const focused = await tab.focus()
      if (focused.url !== url) await focused.navigate(url)
      return
    } catch {
      // The tab can't be moved (e.g. opened before this worker): open a new one.
    }
  }
  await self.clients.openWindow(url)
}
