import { api } from './client'
import type { PremiumPlanKey, PremiumStart, PremiumStatus, PremiumVerified } from './types'

/** Premium, paid with eSewa (test mode only). */

/** GET /premium/: my plan, what I use, the free limits and the plans. */
export async function getPremium(): Promise<PremiumStatus> {
  const response = await api.get<PremiumStatus>('/premium/')
  return response.data
}

/** POST /premium/buy/: a pending payment and the eSewa form to send. */
export async function buyPremium(plan: PremiumPlanKey): Promise<PremiumStart> {
  const response = await api.post<PremiumStart>('/premium/buy/', { plan })
  return response.data
}

/**
 * POST /premium/esewa/verify/: the backend asks eSewa whether it was paid.
 * `data` is what eSewa added to the success address (none after a failure).
 */
export async function verifyPremium(
  transactionUuid: string,
  data?: string,
): Promise<PremiumVerified> {
  const body = data
    ? { transaction_uuid: transactionUuid, data }
    : { transaction_uuid: transactionUuid }
  const response = await api.post<PremiumVerified>('/premium/esewa/verify/', body)
  return response.data
}
