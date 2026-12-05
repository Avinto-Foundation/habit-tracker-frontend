import { api } from './client'
import type { FeedPage } from './types'

export interface FeedQuery {
  /** Only this squad's members (for the squad page). */
  squad?: number
  /** Where the next page starts: from `cursorFrom(page.next)`. */
  cursor?: string | null
}

/**
 * GET /feed/: newest first, 20 at a time: check-ins from me, my friends and my
 * squad mates (or one squad's members with `squad`).
 */
export async function getFeed({ squad, cursor }: FeedQuery = {}): Promise<FeedPage> {
  const response = await api.get<FeedPage>('/feed/', {
    params: { ...(squad ? { squad } : {}), ...(cursor ? { cursor } : {}) },
  })
  return response.data
}

/**
 * The cursor inside the backend's `next` link (or null). We send only the cursor,
 * not the whole link, so requests always go through our API client.
 */
export function cursorFrom(next: string | null): string | null {
  if (!next) return null
  try {
    return new URL(next).searchParams.get('cursor')
  } catch {
    return null
  }
}
