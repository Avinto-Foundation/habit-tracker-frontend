import { api } from './client'
import type { PushPublicKey } from './types'

/** GET /push/public-key/: is push on for the server, and the key browsers need. */
export async function getPushPublicKey(): Promise<PushPublicKey> {
  const response = await api.get<PushPublicKey>('/push/public-key/')
  return response.data
}

/** POST /push/subscriptions/: push on for this device (the browser's subscription). */
export async function savePushSubscription(subscription: PushSubscriptionJSON): Promise<void> {
  await api.post('/push/subscriptions/', subscription)
}

/** DELETE /push/subscriptions/: push off for this device. */
export async function removePushSubscription(endpoint: string): Promise<void> {
  await api.delete('/push/subscriptions/', { data: { endpoint } })
}
