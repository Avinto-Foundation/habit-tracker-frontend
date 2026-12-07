import { http, HttpResponse } from 'msw'
import type { Nudge, NudgeMessage, UserCard } from '../api/types'
import { NUDGE_MESSAGES } from '../features/nudges/nudgeText'
import { AARAV } from './friends'
import { ME } from './squads'
import { apiUrl, server } from './server'

/** A nudge, by default from Aarav to me ("Keep going!", 10 minutes ago). */
export function makeNudge(
  id: number,
  sender: UserCard = AARAV,
  message: NudgeMessage = 'keep_going',
  minutesAgo = 10,
): Nudge {
  return {
    id,
    sender,
    receiver: ME,
    message,
    message_text: NUDGE_MESSAGES.find((m) => m.message === message)?.text ?? '',
    created_at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
  }
}

/** Fake GET /nudges/ (nudges I received). */
export function fakeReceivedNudges(nudges: Nudge[]) {
  server.use(http.get(apiUrl('/nudges/'), () => HttpResponse.json(nudges)))
}

/**
 * Fake POST /nudges/. Without `error` it answers 201; with one it answers 400
 * `{"username": [error]}`. Returns the bodies the app sent.
 */
export function fakeSendNudge(error?: string) {
  const sent: { username: string; message: NudgeMessage }[] = []
  server.use(
    http.post(apiUrl('/nudges/'), async ({ request }) => {
      const body = (await request.json()) as { username: string; message: NudgeMessage }
      sent.push(body)
      if (error) return HttpResponse.json({ username: [error] }, { status: 400 })
      return HttpResponse.json(makeNudge(1, ME, body.message), { status: 201 })
    }),
  )
  return sent
}
