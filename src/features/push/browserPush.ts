import { removePushSubscription, savePushSubscription } from '../../api/push'

/** The service worker in `public/sw.js`: shows pushes and opens their page on click. */
export const SERVICE_WORKER_URL = '/sw.js'

/** Can this browser get push notifications at all? (Not old browsers, not iPhone
 * Safari unless the app is installed to the home screen.) */
export function browserSupportsPush(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof window !== 'undefined' &&
    'PushManager' in window &&
    'Notification' in window
  )
}

/** "granted", "denied" (blocked) or "default" (never asked). */
export function notificationPermission(): NotificationPermission {
  return Notification.permission
}

/** The server's public key (base64url text) as the bytes `subscribe()` needs. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = base64url + '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (character) => character.charCodeAt(0))
}

/** This browser's current push subscription, or null (without registering anything). */
export async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration('/')
  return registration ? registration.pushManager.getSubscription() : null
}

/** Why turning push on didn't work. */
export class PushPermissionError extends Error {
  readonly permission: NotificationPermission

  constructor(permission: NotificationPermission) {
    super(`Notification permission: ${permission}`)
    this.permission = permission
  }
}

/**
 * Turn push on for this device: ask permission (the browser's own prompt), subscribe
 * with the server's key and save the subscription on the server. If saving fails the
 * browser subscription is undone, so browser and server never disagree.
 */
export async function turnOnPush(publicKey: string): Promise<void> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new PushPermissionError(permission)

  const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL)
  // An old subscription may use other server keys: start fresh.
  const old = await registration.pushManager.getSubscription()
  if (old) await old.unsubscribe()

  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true, // every push shows a notification (browsers require this)
    applicationServerKey: keyBytes(publicKey),
  })
  try {
    await savePushSubscription(subscription.toJSON())
  } catch (error) {
    await subscription.unsubscribe().catch(() => undefined)
    throw error
  }
}

/** Turn push off for this device, on the server and in the browser. */
export async function turnOffPush(): Promise<void> {
  const subscription = await currentSubscription()
  if (!subscription) return
  await removePushSubscription(subscription.endpoint)
  await subscription.unsubscribe()
}

/**
 * Make sure the server has this device for the person logged in now (e.g. after the
 * database was reset, or someone else used this browser). Quiet: errors are ignored.
 */
export async function resavePush(subscription: PushSubscription): Promise<void> {
  await savePushSubscription(subscription.toJSON()).catch(() => undefined)
}

/**
 * On logout: stop this device getting the person's pushes (a shared computer must
 * not show the next person someone else's notifications). Best effort, and never
 * holds up logging out for more than a few seconds.
 */
export async function forgetPushOnLogout(): Promise<void> {
  if (!browserSupportsPush()) return
  const attempt = (async () => {
    const subscription = await currentSubscription()
    if (!subscription) return
    await removePushSubscription(subscription.endpoint).catch(() => undefined)
    await subscription.unsubscribe()
  })().catch(() => undefined)
  await Promise.race([attempt, new Promise((resolve) => setTimeout(resolve, 3000))])
}
