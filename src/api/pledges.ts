import { api } from './client'
import type { Pledge, PledgeStart, PledgeVerified } from './types'

/** Pledges on challenges, paid with eSewa (test mode only: eSewa's sandbox). */

/** GET /challenges/<id>/pledge/: my latest pledge, or null. */
export async function getMyPledge(challengeId: number): Promise<Pledge | null> {
  const response = await api.get<Pledge | null>(`/challenges/${challengeId}/pledge/`)
  return response.data
}

/** POST /challenges/<id>/pledge/: a pending pledge and the eSewa form to send. */
export async function startPledge(challengeId: number, amount: number): Promise<PledgeStart> {
  const response = await api.post<PledgeStart>(`/challenges/${challengeId}/pledge/`, { amount })
  return response.data
}

/**
 * POST /pledges/esewa/verify/: the backend asks eSewa whether it was paid.
 * `data` is what eSewa added to the success address (none after a failure).
 */
export async function verifyPledge(
  transactionUuid: string,
  data?: string,
): Promise<PledgeVerified> {
  const body = data
    ? { transaction_uuid: transactionUuid, data }
    : { transaction_uuid: transactionUuid }
  const response = await api.post<PledgeVerified>('/pledges/esewa/verify/', body)
  return response.data
}

/**
 * Go to eSewa's payment page: eSewa takes a normal HTML form POST, so build one
 * with hidden fields and submit it (this leaves the app; eSewa sends the person
 * back to /pledges/<id>/done or /failed).
 */
export function sendToEsewa({ url, fields }: PledgeStart['esewa']): void {
  const form = document.createElement('form')
  form.method = 'POST'
  form.action = url
  form.hidden = true
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = value
    form.append(input)
  }
  document.body.append(form)
  form.submit()
}
