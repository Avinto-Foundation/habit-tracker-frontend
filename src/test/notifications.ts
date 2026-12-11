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
}

const LINKS: Record<NotificationType, (username: string) => string> = {
  friend_request: () => '/friends',
  friend_accepted: (username) => `/people/${username}`,
  squad_invite: () => '/squads',
  reaction: () => '/feed',
  nudge: () => '/',
}

/** A notification as the backend sends it (by default: Aarav's friend request, unread). */
export function makeNotification(
  id: number,
  {
    type = 'friend_request',
    actor = AARAV,
    read = false,
    minutesAgo = 5,
  }: { type?: NotificationType; actor?: UserCard; read?: boolean; minutesAgo?: number } = {},
): AppNotification {
  return {
    id,
    type,
    actor,
    text: TEXTS[type](actor.full_name),
    link: LINKS[type](actor.username),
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
