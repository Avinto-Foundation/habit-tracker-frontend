import type { Habit } from '../../api/types'

/** The most times a day a habit can take (the backend's limit). */
export const MAX_DAILY_GOAL = 50

/** True for habits done several times a day (e.g. 8 glasses of water). */
export function isCounted(habit: Pick<Habit, 'daily_goal'>): boolean {
  return habit.daily_goal > 1
}

/** "glasses", or "times" if the habit has no unit. */
function unitOf(habit: Pick<Habit, 'unit'>): string {
  return habit.unit || 'times'
}

/** "8 glasses a day" */
export function goalText(habit: Pick<Habit, 'daily_goal' | 'unit'>): string {
  return `${habit.daily_goal} ${unitOf(habit)} a day`
}

/** "3 of 8 glasses" */
export function progressText(habit: Pick<Habit, 'daily_goal' | 'unit'>, count: number): string {
  return `${count} of ${habit.daily_goal} ${unitOf(habit)}`
}
