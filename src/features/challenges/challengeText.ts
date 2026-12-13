import type { Challenge, ChallengeEntry, MyChallengeEntry } from '../../api/types'

const SHORT_DATE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

/** "2026-11-21" → "21 Nov" (the date as written, whatever the browser's zone). */
export function shortDate(isoDate: string): string {
  return SHORT_DATE.format(new Date(`${isoDate}T00:00:00Z`))
}

/** "21 Nov – 4 Dec" */
export function dateRange(challenge: Pick<Challenge, 'start_date' | 'end_date'>): string {
  return `${shortDate(challenge.start_date)} – ${shortDate(challenge.end_date)}`
}

export function daysText(count: number): string {
  return `${count} day${count === 1 ? '' : 's'}`
}

/** "Every day for 14 days" or "12 of 14 days". */
export function goalText(challenge: Pick<Challenge, 'days' | 'goal_days'>): string {
  return challenge.goal_days === challenge.days
    ? `Every day for ${daysText(challenge.days)}`
    : `${challenge.goal_days} of ${daysText(challenge.days)}`
}

/** "Starts 21 Nov", "Ends 4 Dec" or "Ended 4 Dec". */
export function statusText(challenge: Challenge): string {
  if (challenge.status === 'upcoming') return `Starts ${shortDate(challenge.start_date)}`
  if (challenge.status === 'active') return `Ends ${shortDate(challenge.end_date)}`
  return `Ended ${shortDate(challenge.end_date)}`
}

export const STATUS_LABEL: Record<Challenge['status'], string> = {
  upcoming: 'Coming up',
  active: 'On now',
  finished: 'Finished',
}

/** "Completed", "Not completed", or nothing while the result isn't decided. */
export function resultText(entry: Pick<ChallengeEntry | MyChallengeEntry, 'completed'>): string {
  if (entry.completed === true) return 'Completed'
  if (entry.completed === false) return 'Not completed'
  return ''
}

/** Today's date ("YYYY-MM-DD") in a time zone (the user's profile one). */
export function todayIn(timeZone: string, now = new Date()): string {
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now)
}

/** "2026-11-30" + 2 days → "2026-12-02". */
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
