import { http, HttpResponse } from 'msw'
import type { PremiumPayment, PremiumStatus, PremiumVerified } from '../api/types'
import { apiUrl, server } from './server'

export const PLANS: PremiumStatus['plans'] = [
  { key: 'monthly', name: 'Monthly', amount: 150, days: 30 },
  { key: 'yearly', name: 'Yearly', amount: 1500, days: 365 },
]

/** Free plan, 3 active habits and 1 squad created. Pass fields to change. */
export function makePremiumStatus(overrides: Partial<PremiumStatus> = {}): PremiumStatus {
  return {
    is_premium: false,
    premium_until: null,
    limits: { habits: { used: 3, limit: 5 }, squads: { used: 1, limit: 2 } },
    free_limits: { habits: 5, squads: 2 },
    plans: PLANS,
    ...overrides,
  }
}

/** Premium until 19 Jan 2027, no limits. */
export const PREMIUM_STATUS = makePremiumStatus({
  is_premium: true,
  premium_until: '2027-01-19T06:00:00Z',
  limits: { habits: { used: 8, limit: null }, squads: { used: 3, limit: null } },
})

export function makePayment(overrides: Partial<PremiumPayment> = {}): PremiumPayment {
  return {
    plan: 'monthly',
    amount: 150,
    days: 30,
    status: 'pending',
    status_label: 'Waiting for eSewa',
    transaction_uuid: 'HSP-1',
    created_at: '2026-12-20T06:00:00Z',
    paid_at: null,
    premium_until: null,
    ...overrides,
  }
}

/** Fake GET /premium/ and POST /premium/buy/. Returns the plans the app bought. */
export function fakePremium(status: PremiumStatus = makePremiumStatus()) {
  const bought: string[] = []
  server.use(
    http.get(apiUrl('/premium/'), () => HttpResponse.json(status)),
    http.post(apiUrl('/premium/buy/'), async ({ request }) => {
      const { plan } = (await request.json()) as { plan: 'monthly' | 'yearly' }
      bought.push(plan)
      const chosen = PLANS.find((item) => item.key === plan)!
      return HttpResponse.json(
        {
          payment: makePayment({ plan, amount: chosen.amount, days: chosen.days }),
          esewa: {
            url: 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
            fields: { total_amount: String(chosen.amount), transaction_uuid: 'HSP-1' },
          },
        },
        { status: 201 },
      )
    }),
  )
  return bought
}

/** Fake POST /premium/esewa/verify/ (an answer, or a status code with `detail`). */
export function fakeVerifyPremium(answer: PremiumVerified | { status: number; detail: string }) {
  const sent: unknown[] = []
  server.use(
    http.post(apiUrl('/premium/esewa/verify/'), async ({ request }) => {
      sent.push(await request.json())
      if ('detail' in answer) {
        return HttpResponse.json({ detail: answer.detail }, { status: answer.status })
      }
      return HttpResponse.json(answer)
    }),
  )
  return sent
}
