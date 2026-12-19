import { http, HttpResponse } from 'msw'
import type { AppNotification, NotificationType, UserCard } from '../api/types'
import { AARAV } from './friends'
import { apiUrl, server } from './server'

const TEXTS: Record<NotificationType, (name: string) => string> = {
  friend_request: (name) => `${name} sent you a friend request.`,
  friend_accepted: (name) => `You and ${name} are now friends.`,
  squad_invite: (name) => `${name} invited you to join Morning runners.`,
  reaction: (name) => `${name} reacted 🔥 to your check-in: Run`,
  nudge: (name) => `${name} nudged you: “Keep going!”`,
  challenge_created: (name) => `${name} started a challenge in Readers: Read every day`,
  challenge_ended: () => 'You completed “Read every day”: 14 of 14 days 🎉',
  badge_earned: () => 'You earned the 🔥 On fire badge!',
  premium_started: () => "⭐ You're Premium until 19 Jan 2027. Thank you!",
}

const LINKS: Record<NotificationType, (username: string) => string> = {
  friend_request: () => '/friends',
  friend_accepted: (username) => `/people/${username}`,
  squad_invite: () => '/squads',
  reaction: () => '/feed',
  nudge: () => '/',
  challenge_created: () => '/challenges/1',
  challenge_ended: () => '/challenges/1',
  badge_earned: () => '/profile',
  premium_started: () => '/premium',
}

/**
 * A notification as the backend sends it (by default: Aarav's friend request, unread).
 * `actor: null` is one from the app itself (a challenge result).
 */
export function makeNotification(
  id: number,
  {
    type = 'friend_request',
    actor = AARAV,
    read = false,
    minutesAgo = 5,
  }: { type?: NotificationType; actor?: UserCard | null; read?: boolean; minutesAgo?: number } = {},
): AppNotification {
  return {
    id,
    type,
    actor,
    text: TEXTS[type](actor?.full_name ?? 'HabitSquad'),
    link: LINKS[type](actor?.username ?? ''),
    read,
    created_at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
  }
}

/**
 * Fake GET /notifications/ (the first page, or the page after `cursor=more`) and
 * GET /notifications/unread-count/ (unread ones in `first` unless `count` is given).
 */
export function fakeNotifications(
  first: AppNotification[],
  { more, count, fail = false }: { more?: AppNotification[]; count?: number; fail?: boolean } = {},
) {
  const unread = count ?? first.filter((item) => !item.read).length
  server.use(
    http.get(apiUrl('/notifications/'), ({ request }) => {
      if (fail) return HttpResponse.json({ detail: 'Server error' }, { status: 500 })
      const isMore = new URL(request.url).searchParams.get('cursor') === 'more'
      return HttpResponse.json({
        next: !isMore && more ? apiUrl('/notifications/?cursor=more') : null,
        previous: null,
        results: isMore ? (more ?? []) : first,
      })
    }),
    http.get(apiUrl('/notifications/unread-count/'), () => HttpResponse.json({ count: unread })),
  )
}

/** Fake the "mark read" calls. Returns what was marked: ids, or "all". */
export function fakeMarkRead({ fail = false }: { fail?: boolean } = {}) {
  const marked: (number | 'all')[] = []
  server.use(
    http.post(apiUrl('/notifications/:id/read/'), ({ params }) => {
      marked.push(Number(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
    http.post(apiUrl('/notifications/read-all/'), () => {
      if (fail) return HttpResponse.json({ detail: 'Server error' }, { status: 500 })
      marked.push('all')
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return marked
}
