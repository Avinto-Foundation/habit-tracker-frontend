import { z } from 'zod'
import type { ChallengeCause, ChallengeInput } from '../../api/types'
import { addDays } from './challengeText'

export const MIN_DAYS = 3
export const MAX_DAYS = 60
export const MAX_DAYS_AHEAD = 30

/** Where forfeited pledges go (the backend's fixed list). */
export const CAUSES: { value: ChallengeCause; label: string }[] = [
  { value: 'education', label: "Children's education" },
  { value: 'clean_water', label: 'Clean water' },
  { value: 'animals', label: 'Animal welfare' },
  { value: 'trees', label: 'Planting trees' },
]

const whole = (value: string) => /^\d+$/.test(value.trim())

/**
 * Rules for the "New challenge" form. They match the backend's, which checks again.
 * `today` is the user's own date ("YYYY-MM-DD", profile time zone).
 */
export function challengeSchema(today: string) {
  const lastStart = addDays(today, MAX_DAYS_AHEAD)
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, 'Give the challenge a name.')
        .max(60, 'Use 60 characters or fewer.'),
      start_date: z
        .string()
        .min(1, 'Pick a start date.')
        .refine((value) => value >= today, 'Pick today or a day after.')
        .refine(
          (value) => value <= lastStart,
          `Pick a day within the next ${MAX_DAYS_AHEAD} days.`,
        ),
      days: z
        .string()
        .refine(
          (value) => whole(value) && Number(value) >= MIN_DAYS && Number(value) <= MAX_DAYS,
          `Choose ${MIN_DAYS} to ${MAX_DAYS} days.`,
        ),
      goal_days: z.string(),
      habit: z.string(),
      cause: z.enum(['education', 'clean_water', 'animals', 'trees']),
    })
    .superRefine((values, context) => {
      const goal = values.goal_days.trim()
      if (!whole(goal) || Number(goal) < 1) {
        context.addIssue({ code: 'custom', path: ['goal_days'], message: 'Choose at least 1 day.' })
      } else if (whole(values.days) && Number(goal) > Number(values.days)) {
        context.addIssue({
          code: 'custom',
          path: ['goal_days'],
          message: "The goal can't be more days than the challenge lasts.",
        })
      }
    })
}

export type ChallengeFormValues = z.input<ReturnType<typeof challengeSchema>>

export function emptyChallengeForm(today: string): ChallengeFormValues {
  return {
    name: '',
    start_date: addDays(today, 1),
    days: '14',
    goal_days: '14',
    habit: '',
    cause: 'education',
  }
}

export function toChallengeInput(values: ChallengeFormValues): ChallengeInput {
  return {
    name: values.name.trim(),
    start_date: values.start_date,
    days: Number(values.days),
    goal_days: Number(values.goal_days),
    habit: values.habit ? Number(values.habit) : null,
    cause: values.cause,
  }
}
