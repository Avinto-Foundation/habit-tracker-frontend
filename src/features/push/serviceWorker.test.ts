import { describe, expect, it, vi } from 'vitest'
import source from '../../../public/sw.js?raw'

const ORIGIN = 'http://localhost:5173'

interface FakeTab {
  url: string
  focus: ReturnType<typeof vi.fn>
  navigate: ReturnType<typeof vi.fn>
}

function tab(url: string, { navigateFails = false } = {}): FakeTab {
  const fake: FakeTab = {
    url,
    focus: vi.fn(async () => fake),
    navigate: vi.fn(async () => {
      if (navigateFails) throw new TypeError('not controlled')
      return fake
    }),
  }
  return fake
}

/** Run public/sw.js against a fake `self`, and fire its events. */
function loadWorker(tabs: FakeTab[] = []) {
  const listeners: Record<string, (event: unknown) => void> = {}
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      listeners[type] = listener
    },
    skipWaiting: vi.fn(),
    registration: { showNotification: vi.fn(async () => undefined) },
    clients: {
      claim: vi.fn(async () => undefined),
      matchAll: vi.fn(async () => tabs),
      openWindow: vi.fn(async () => null),
    },
  }
  new Function('self', source)(self)

  async function fire(type: string, event: Record<string, unknown> = {}) {
    const waits: Promise<unknown>[] = []
    listeners[type]({ ...event, waitUntil: (promise: Promise<unknown>) => waits.push(promise) })
    await Promise.all(waits)
  }
  return { self, fire }
}

function pushEvent(data: unknown) {
  return {
    data: {
      json: () => (typeof data === 'string' ? JSON.parse(data) : data),
      text: () => String(data),
    },
  }
}

function clickEvent(url?: string) {
  return { notification: { close: vi.fn(), data: url === undefined ? {} : { url } } }
}

describe('service worker (public/sw.js)', () => {
  it('starts working straight away', async () => {
    const { self, fire } = loadWorker()

    await fire('install')
    await fire('activate')

    expect(self.skipWaiting).toHaveBeenCalled()
    expect(self.clients.claim).toHaveBeenCalled()
  })

  it('shows the push with its text, tag and link', async () => {
    const { self, fire } = loadWorker()

    await fire(
      'push',
      pushEvent({ title: 'HabitSquad', body: 'Aarav nudged you', url: '/', tag: 'notification-7' }),
    )

    expect(self.registration.showNotification).toHaveBeenCalledWith('HabitSquad', {
      body: 'Aarav nudged you',
      tag: 'notification-7',
      icon: '/favicon.svg',
      data: { url: '/' },
    })
  })

  it('still shows something for a push that is not JSON', async () => {
    const { self, fire } = loadWorker()

    await fire('push', pushEvent('{not json'))

    expect(self.registration.showNotification).toHaveBeenCalledWith('HabitSquad', {
      body: '{not json',
      tag: undefined,
      icon: '/favicon.svg',
      data: { url: '/' },
    })
  })

  it('a click goes to the page in an open HabitSquad tab', async () => {
    const open = tab(`${ORIGIN}/feed`)
    const { self, fire } = loadWorker([tab('https://example.com/'), open])
    const event = clickEvent('/friends')

    await fire('notificationclick', event)

    expect(event.notification.close).toHaveBeenCalled()
    expect(open.focus).toHaveBeenCalled()
    expect(open.navigate).toHaveBeenCalledWith(`${ORIGIN}/friends`)
    expect(self.clients.openWindow).not.toHaveBeenCalled()
  })

  it('a click just focuses a tab that is already on that page', async () => {
    const open = tab(`${ORIGIN}/friends`)
    const { fire } = loadWorker([open])

    await fire('notificationclick', clickEvent('/friends'))

    expect(open.focus).toHaveBeenCalled()
    expect(open.navigate).not.toHaveBeenCalled()
  })

  it('a click opens the app when no tab is open (the home page by default)', async () => {
    const { self, fire } = loadWorker([tab('https://example.com/')])

    await fire('notificationclick', clickEvent())

    expect(self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/`)
  })

  it("opens a new tab if the open one can't be moved", async () => {
    const { self, fire } = loadWorker([tab(`${ORIGIN}/`, { navigateFails: true })])

    await fire('notificationclick', clickEvent('/squads'))

    expect(self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/squads`)
  })
})
