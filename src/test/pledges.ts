import { http, HttpResponse } from 'msw'
import type { Pledge, PledgeStatus } from '../api/types'
import { apiUrl, server } from './server'

export const UUID = 'HS-0123456789abcdef01234567'

export function makePledge(status: PledgeStatus = 'paid', overrides: Partial<Pledge> = {}): Pledge {
  const labels: Record<PledgeStatus, string> = {
    pending: 'Waiting for eSewa',
    paid: 'Paid',
    failed: 'Not paid',
    refund_due: 'Refund due',
    refunded: 'Refunded',
    forfeited: 'Given to the cause',
  }
  return {
    amount: 500,
    status,
    status_label: labels[status],
    transaction_uuid: UUID,
    created_at: '2026-11-20T06:00:00Z',
    paid_at: status === 'pending' || status === 'failed' ? null : '2026-11-20T06:01:00Z',
    ...overrides,
  }
}

/** Fake POST /challenges/<id>/pledge/: a pending pledge and an eSewa form, or 400. */
export function fakeStartPledge(error?: { status: number; body: unknown }) {
  const sent: unknown[] = []
  server.use(
    http.post(apiUrl('/challenges/:id/pledge/'), async ({ request }) => {
      sent.push(await request.json())
      if (error) return HttpResponse.json(error.body as object, { status: error.status })
      const amount = (sent.at(-1) as { amount: number }).amount
      return HttpResponse.json(
        {
          pledge: makePledge('pending', { amount }),
          esewa: {
            url: 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
            fields: { amount: String(amount), transaction_uuid: UUID, signature: 'sig==' },
          },
        },
        { status: 201 },
      )
    }),
  )
  return sent
}

/**
 * Fake POST /pledges/esewa/verify/: answers with `pledge` for challenge 7, or an
 * error. Returns the bodies sent.
 */
export function fakeVerifyPledge(
  answer: Pledge | { status: number; detail: string },
  challenge: number | null = 7,
) {
  const sent: unknown[] = []
  server.use(
    http.post(apiUrl('/pledges/esewa/verify/'), async ({ request }) => {
      sent.push(await request.json())
      if ('detail' in answer) {
        return HttpResponse.json({ detail: answer.detail }, { status: answer.status })
      }
      return HttpResponse.json({ pledge: answer, challenge })
    }),
  )
  return sent
}
