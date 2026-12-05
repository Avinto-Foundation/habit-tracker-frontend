import type { FeedItem } from '../../api/types'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/**
 * A short, friendly time: "just now", "5 min ago", "3 h ago", "yesterday",
 * then "2 Dec" (or "2 Dec 2025" for another year).
 */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso)
  const passed = now.getTime() - then.getTime()
  if (passed < MINUTE) return 'just now'
  if (passed < HOUR) return `${Math.floor(passed / MINUTE)} min ago`
  if (passed < DAY) return `${Math.floor(passed / HOUR)} h ago`

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (then.toDateString() === yesterday.toDateString()) return 'yesterday'

  return then.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(then.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
}

/** The full date and time, e.g. "Friday 20 November 2026 at 11:45" (for hover and screen readers). */
export function fullDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** "7-day streak" / "3-week streak". */
export function streakPhrase(count: number, unit: FeedItem['streak_unit']): string {
  return `${count}-${unit === 'weeks' ? 'week' : 'day'} streak`
}
