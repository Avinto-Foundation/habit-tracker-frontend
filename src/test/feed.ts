import { http, HttpResponse } from 'msw'
import type { FeedItem, FeedPage, ReactionCounts } from '../api/types'
import { AARAV } from './friends'
import { apiUrl, server } from './server'

const MINUTE = 60_000

/** Nobody reacted. */
export const NO_REACTIONS: ReactionCounts = { fire: 0, clap: 0, strong: 0, heart: 0 }

/** A feed item: by default Aarav checked in "Run" 5 minutes ago, 12-day streak. */
export function makeFeedItem(id: number, overrides: Partial<FeedItem> = {}): FeedItem {
  return {
    id,
    type: 'checkin',
    user: AARAV,
    habit: { id: 3, name: 'Run', icon: '🏃', color: '#22C55E' },
    date: '2026-12-05',
    for_yesterday: false,
    streak: 12,
    streak_unit: 'days',
    milestone: null,
    created_at: new Date(Date.now() - 5 * MINUTE).toISOString(),
    reactions: { ...NO_REACTIONS },
    my_reaction: null,
    ...overrides,
  }
}

/** `count` items with ids from `first` down (newest first), habits "Habit <id>". */
export function makeFeedItems(count: number, first = count): FeedItem[] {
  return Array.from({ length: count }, (_, index) => {
    const id = first - index
    return makeFeedItem(id, { habit: { id, name: `Habit ${id}`, icon: '✅', color: '#3B82F6' } })
  })
}

/**
 * Fake GET /feed/. Give the pages in order: the first answers a request without a
 * cursor, the next ones answer `?cursor=page-2`, `?cursor=page-3`, …
 * Returns the query strings the app sent.
 */
export function fakeFeed(...pages: FeedItem[][]) {
  const sent: URLSearchParams[] = []
  server.use(
    http.get(apiUrl('/feed/'), ({ request }) => {
      const params = new URL(request.url).searchParams
      sent.push(params)
      const cursor = params.get('cursor')
      const index = cursor ? Number(cursor.replace('page-', '')) - 1 : 0
      const body: FeedPage = {
        results: pages[index] ?? [],
        next: index + 1 < pages.length ? `${apiUrl('/feed/')}?cursor=page-${index + 2}` : null,
        previous: null,
      }
      return HttpResponse.json(body)
    }),
  )
  return sent
}
