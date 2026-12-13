import { http, HttpResponse } from 'msw'
import { onTestFinished, vi } from 'vitest'
import { apiUrl, server } from './server'

export const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/this-device'
/** A real-looking public key: 65 bytes as base64url. */
export const PUBLIC_KEY = 'B' + 'A'.repeat(86)

interface FakePushOptions {
  /** Notification.permission when the page loads. */
  permission?: NotificationPermission
  /** What the browser's "Allow notifications?" prompt answers. */
  answer?: NotificationPermission
  /** This browser is already subscribed. */
  subscribed?: boolean
  /** pushManager.subscribe() fails (e.g. the push service can't be reached). */
  subscribeFails?: boolean
}

/**
 * A fake browser push API (service worker, PushManager, Notification) for one test;
 * jsdom has none of them. Returns what happened, to check in the test.
 */
export function installFakePush({
  permission = 'default',
  answer = 'granted',
  subscribed = false,
  subscribeFails = false,
}: FakePushOptions = {}) {
  const state = {
    permission,
    registered: subscribed,
    current: null as PushSubscription | null,
    subscribeOptions: null as PushSubscriptionOptionsInit | null,
    asked: 0,
    unsubscribed: 0,
  }

  function makeSubscription(): PushSubscription {
    return {
      endpoint: ENDPOINT,
      toJSON: () => ({
        endpoint: ENDPOINT,
        expirationTime: null,
        keys: { p256dh: 'BBrowserKey', auth: 'browser-auth' },
      }),
      unsubscribe: async () => {
        state.unsubscribed += 1
        state.current = null
        return true
      },
    } as unknown as PushSubscription
  }
  if (subscribed) state.current = makeSubscription()

  const registration = {
    pushManager: {
      getSubscription: async () => state.current,
      subscribe: async (options: PushSubscriptionOptionsInit) => {
        if (subscribeFails) throw new DOMException('Registration failed', 'AbortError')
        state.subscribeOptions = options
        state.current = makeSubscription()
        return state.current
      },
    },
  }
  const serviceWorker = {
    getRegistration: async () => (state.registered ? registration : undefined),
    register: vi.fn(async () => {
      state.registered = true
      return registration
    }),
  }
  const FakeNotification = {
    get permission() {
      return state.permission
    },
    requestPermission: async () => {
      state.asked += 1
      state.permission = answer
      return answer
    },
  }

  Object.defineProperty(navigator, 'serviceWorker', { value: serviceWorker, configurable: true })
  Object.defineProperty(window, 'PushManager', { value: class {}, configurable: true })
  Object.defineProperty(window, 'Notification', { value: FakeNotification, configurable: true })
  onTestFinished(() => {
    delete (navigator as unknown as Record<string, unknown>).serviceWorker
    delete (window as unknown as Record<string, unknown>).PushManager
    delete (window as unknown as Record<string, unknown>).Notification
  })
  return { state, serviceWorker }
}

/**
 * Fake the push endpoints: GET /push/public-key/ (on or off) and POST / DELETE
 * /push/subscriptions/ (`saveStatus` for POST). Returns what was saved and removed.
 */
export function fakePushServer({ enabled = true, saveStatus = 201 } = {}) {
  const saved: PushSubscriptionJSON[] = []
  const removed: string[] = []
  server.use(
    http.get(apiUrl('/push/public-key/'), () =>
      HttpResponse.json({ enabled, public_key: enabled ? PUBLIC_KEY : null }),
    ),
    http.post(apiUrl('/push/subscriptions/'), async ({ request }) => {
      if (saveStatus === 503) {
        return HttpResponse.json(
          { detail: "Push notifications aren't set up on this server." },
          { status: 503 },
        )
      }
      saved.push((await request.json()) as PushSubscriptionJSON)
      return new HttpResponse(null, { status: saveStatus })
    }),
    http.delete(apiUrl('/push/subscriptions/'), async ({ request }) => {
      removed.push(((await request.json()) as { endpoint: string }).endpoint)
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return { saved, removed }
}
