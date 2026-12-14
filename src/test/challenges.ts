import { http, HttpResponse } from 'msw'
import type {
  Challenge,
  ChallengeDetail,
  ChallengeEntry,
  ChallengeInput,
  UserCard,
} from '../api/types'
import { AARAV, MAYA } from './friends'
import { apiUrl, server } from './server'
import { ME } from './squads'

const SQUAD = { id: 5, name: 'Morning runners', icon: '🏃' }

/** A challenge in a list (by default: on now, 21 Nov – 4 Dec, I'm in with 3 days done). */
export function makeChallenge(overrides: Partial<Challenge> = {}): Challenge {
  return {
    id: 7,
    name: 'Read every day',
    squad: SQUAD,
    created_by: ME,
    start_date: '2026-11-18',
    end_date: '2026-12-01',
    days: 14,
    goal_days: 12,
    status: 'active',
    participant_count: 3,
    me: { habit: { id: 1, name: 'Read', icon: '📚' }, progress: 3, completed: null },
    cause: 'education',
    cause_label: "Children's education",
    total_pledged: 0,
    ...overrides,
  }
}

export function makeEntry(
  user: UserCard,
  progress: number,
  overrides: Partial<ChallengeEntry> = {},
): ChallengeEntry {
  return {
    user,
    habit: { id: progress + 10, name: 'Run', icon: '🏃' },
    progress,
    completed: null,
    pledged: null,
    ...overrides,
  }
}

/** A challenge's page: Aarav 5 days, me 3, Maya 1 (a private habit). */
export function makeChallengeDetail(overrides: Partial<ChallengeDetail> = {}): ChallengeDetail {
  return {
    ...makeChallenge(),
    participants: [
      makeEntry(AARAV, 5),
      makeEntry(ME, 3, { habit: { id: 1, name: 'Read', icon: '📚' } }),
      makeEntry(MAYA, 1, { habit: null }),
    ],
    can_join: false,
    can_leave: false,
    can_cancel: false,
    my_pledge: null,
    can_pledge: false,
    ...overrides,
  }
}

/**
 * Fake one challenge's endpoints: GET (404 if `detail` is null), join, leave and
 * cancel. Join / leave answer with `afterJoin` / `afterLeave`. Returns what was sent.
 */
export function fakeChallenge(
  detail: ChallengeDetail | null,
  {
    afterJoin,
    afterLeave,
    joinError,
  }: { afterJoin?: ChallengeDetail; afterLeave?: ChallengeDetail; joinError?: string } = {},
) {
  const sent = { joined: [] as number[], left: 0, cancelled: 0 }
  server.use(
    http.get(apiUrl('/challenges/:id/'), ({ params }) => {
      if (params.id === 'mine') return undefined
      return detail ? HttpResponse.json(detail) : HttpResponse.json({}, { status: 404 })
    }),
    http.post(apiUrl('/challenges/:id/join/'), async ({ request }) => {
      sent.joined.push(((await request.json()) as { habit: number }).habit)
      if (joinError) return HttpResponse.json({ detail: joinError }, { status: 400 })
      return HttpResponse.json(afterJoin ?? detail, { status: 201 })
    }),
    http.post(apiUrl('/challenges/:id/leave/'), () => {
      sent.left += 1
      return HttpResponse.json(afterLeave ?? detail)
    }),
    http.delete(apiUrl('/challenges/:id/'), () => {
      sent.cancelled += 1
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return sent
}

/** Fake GET /squads/<id>/challenges/. */
export function fakeSquadChallenges(challenges: Challenge[]) {
  server.use(http.get(apiUrl('/squads/:id/challenges/'), () => HttpResponse.json(challenges)))
}

/** Fake GET /challenges/mine/. */
export function fakeMyChallenges(challenges: Challenge[]) {
  server.use(http.get(apiUrl('/challenges/mine/'), () => HttpResponse.json(challenges)))
}

/**
 * Fake POST /squads/<id>/challenges/: answers with a challenge made from what was
 * sent, or 400 with `fieldErrors`. Returns the bodies sent.
 */
export function fakeCreateChallenge(fieldErrors?: Record<string, string[]>) {
  const sent: ChallengeInput[] = []
  server.use(
    http.post(apiUrl('/squads/:id/challenges/'), async ({ request }) => {
      const body = (await request.json()) as ChallengeInput
      sent.push(body)
      if (fieldErrors) return HttpResponse.json(fieldErrors, { status: 400 })
      return HttpResponse.json(makeChallengeDetail({ id: 42, name: body.name, participants: [] }), {
        status: 201,
      })
    }),
  )
  return sent
}
