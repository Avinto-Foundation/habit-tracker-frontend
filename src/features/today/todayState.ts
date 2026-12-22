import type { Today, TodayHabit } from '../../api/types'

/**
 * Today's data with one habit marked done or not done, and the "X of Y done"
 * count worked out again. Used to update the screen instantly when a check button
 * is tapped, before the server answers ("optimistic update"), and to put it back
 * if the server fails. Streaks are left alone: the page reloads them from the
 * server afterwards, because only the server knows the full history.
 */
export function withDone(today: Today, habitId: number, done: boolean): Today {
  return withEntry(today, habitId, (entry) => ({
    ...entry,
    done_today: done,
    // Ticking off in one go counts as the whole daily goal; undoing clears it.
    count: done ? Math.max(entry.count, entry.habit.daily_goal) : 0,
    checkin: done ? entry.checkin : null,
  }))
}

/**
 * Today's data with one habit's count changed by `change` (+1 or -1, never below
 * 0); it's done once the count reaches the habit's daily goal. Like `withDone`, for
 * updating the screen before the server answers.
 */
export function withCount(today: Today, habitId: number, change: 1 | -1): Today {
  return withEntry(today, habitId, (entry) => {
    const count = Math.max(entry.count + change, 0)
    const done = count >= entry.habit.daily_goal
    return { ...entry, count, done_today: done, checkin: done ? entry.checkin : null }
  })
}

/** Today's data with one habit's entry replaced, and "X of Y done" worked out again. */
function withEntry(
  today: Today,
  habitId: number,
  change: (entry: TodayHabit) => TodayHabit,
): Today {
  const update = (entries: Today['due']) =>
    entries.map((entry) => (entry.habit.id === habitId ? change(entry) : entry))
  const due = update(today.due)
  return {
    ...today,
    due,
    not_due: update(today.not_due),
    summary: { done: due.filter((entry) => entry.done_today).length, total: due.length },
  }
}
