import type { Usage } from '../../api/types'

/** "19 Jan 2027" */
export function endDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** "3 of 5 habits", or "3 habits" with no limit. */
export function usageText(usage: Usage, thing: string, things: string): string {
  const word = (usage.limit ?? usage.used) === 1 ? thing : things
  return usage.limit === null ? `${usage.used} ${word}` : `${usage.used} of ${usage.limit} ${word}`
}

/** "30 days" / "1 year" */
export function lengthText(days: number): string {
  return days === 365 ? '1 year' : `${days} days`
}
