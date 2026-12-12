import { http, HttpResponse } from 'msw'
import type { ReminderSettings } from '../api/types'
import { apiUrl, server } from './server'

/**
 * Fake GET and PATCH /auth/me/reminders/. PATCH answers with the changes applied,
 * or 400 `{"time": [error]}` when `error` is given. Returns the bodies sent.
 */
export function fakeReminders(
  initial: ReminderSettings = { enabled: true, time: '20:00' },
  { error, loadFails = false }: { error?: string; loadFails?: boolean } = {},
) {
  let current = initial
  const sent: Partial<ReminderSettings>[] = []
  server.use(
    http.get(apiUrl('/auth/me/reminders/'), () =>
      loadFails ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(current),
    ),
    http.patch(apiUrl('/auth/me/reminders/'), async ({ request }) => {
      const body = (await request.json()) as Partial<ReminderSettings>
      sent.push(body)
      if (error) return HttpResponse.json({ time: [error] }, { status: 400 })
      current = { ...current, ...body }
      return HttpResponse.json(current)
    }),
  )
  return sent
}

/** Fake POST /reminders/unsubscribe/<token>/: `good` is the only token that works. */
export function fakeUnsubscribe(good = 'good-token') {
  const tokens: string[] = []
  server.use(
    http.post(apiUrl('/reminders/unsubscribe/:token/'), ({ params }) => {
      tokens.push(String(params.token))
      if (params.token !== good) {
        return HttpResponse.json(
          {
            detail: "This link doesn't work. You can turn reminders off on your profile page.",
          },
          { status: 400 },
        )
      }
      return HttpResponse.json({ enabled: false })
    }),
  )
  return tokens
}

/**
 * Fake POST /invite-link/email/. `status` 200 (sent), 400 (`{"email": [error]}`),
 * 429 (too many) or 503 (mail problem). Returns the addresses sent.
 */
export function fakeInviteByEmail(status = 200, error = "That's your own email.") {
  const sent: string[] = []
  server.use(
    http.post(apiUrl('/invite-link/email/'), async ({ request }) => {
      const { email } = (await request.json()) as { email: string }
      sent.push(email)
      if (status === 400) return HttpResponse.json({ email: [error] }, { status })
      if (status === 503) {
        return HttpResponse.json(
          { detail: "We couldn't send the email. Please try again later." },
          { status },
        )
      }
      if (status !== 200) return HttpResponse.json({ detail: 'Throttled' }, { status })
      return HttpResponse.json({ detail: `Invite sent to ${email}.` })
    }),
  )
  return sent
}
