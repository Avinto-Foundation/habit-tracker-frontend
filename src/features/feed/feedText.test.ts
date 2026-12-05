import { describe, expect, it } from 'vitest'
import { fullDateTime, streakPhrase, timeAgo } from './feedText'

const NOW = new Date(2026, 11, 5, 15, 0) // 5 Dec 2026, 15:00 local time

function ago(ms: number) {
  return new Date(NOW.getTime() - ms).toISOString()
}

describe('timeAgo', () => {
  it.each([
    [10_000, 'just now'],
    [5 * 60_000, '5 min ago'],
    [59 * 60_000, '59 min ago'],
    [3 * 3_600_000, '3 h ago'],
    [23 * 3_600_000, '23 h ago'],
  ])('%i ms ago → %s', (ms, expected) => {
    expect(timeAgo(ago(ms), NOW)).toBe(expected)
  })

  it('says "yesterday" for the day before', () => {
    expect(timeAgo(new Date(2026, 11, 4, 9, 0).toISOString(), NOW)).toBe('yesterday')
  })

  it('gives the date for older ones, with the year only if it differs', () => {
    expect(timeAgo(new Date(2026, 11, 2, 9, 0).toISOString(), NOW)).toBe('2 Dec')
    expect(timeAgo(new Date(2025, 11, 2, 9, 0).toISOString(), NOW)).toBe('2 Dec 2025')
  })
})

describe('fullDateTime', () => {
  it('has the weekday, date, year and time', () => {
    const text = fullDateTime(new Date(2026, 11, 5, 9, 5).toISOString())
    expect(text).toContain('Saturday')
    expect(text).toContain('5 December 2026')
    expect(text).toContain('09:05')
  })
})

describe('streakPhrase', () => {
  it('uses days or weeks', () => {
    expect(streakPhrase(7, 'days')).toBe('7-day streak')
    expect(streakPhrase(4, 'weeks')).toBe('4-week streak')
  })
})
