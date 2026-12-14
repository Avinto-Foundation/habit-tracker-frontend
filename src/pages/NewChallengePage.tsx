import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { createChallenge } from '../api/challenges'
import { parseApiError } from '../api/errors'
import { listHabits } from '../api/habits'
import { getSquad } from '../api/squads'
import type { Habit, SquadDetail } from '../api/types'
import Alert from '../components/Alert'
import Button from '../components/Button'
import fieldStyles from '../components/Field.module.css'
import LinkButton from '../components/LinkButton'
import LoadingScreen from '../components/LoadingScreen'
import TextField from '../components/TextField'
import {
  CAUSES,
  challengeSchema,
  emptyChallengeForm,
  MAX_DAYS,
  MAX_DAYS_AHEAD,
  MIN_DAYS,
  toChallengeInput,
  type ChallengeFormValues,
} from '../features/challenges/challengeSchema'
import { addDays, todayIn } from '../features/challenges/challengeText'
import styles from '../features/challenges/Challenges.module.css'
import formStyles from '../features/habits/HabitForm.module.css'
import { useAuth } from '../hooks/useAuth'
import { APP_NAME } from '../utils/constants'

const FORM_FIELDS = ['name', 'start_date', 'days', 'goal_days', 'habit', 'cause'] as const
type FormField = (typeof FORM_FIELDS)[number]

type Loaded =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; squad: SquadDetail; habits: Habit[] }

/**
 * "New challenge" (`/squads/:id/challenges/new`): name, start date, length, goal and
 * (optionally) which of my habits I join with, and the cause that gets forfeited pledges. Any squad member can start one; the
 * others get a notification. Saving opens the challenge's page.
 *
 * Accessibility: every field is labelled with a hint; errors appear under the field
 * and focus moves to the first one; the habit is a native select.
 */
export default function NewChallengePage() {
  const { id } = useParams()
  const squadId = Number(id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const habitId = useId()
  const causeId = useId()
  const today = todayIn(user?.timezone ?? 'UTC')
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChallengeFormValues>({
    resolver: zodResolver(challengeSchema(today)),
    defaultValues: emptyChallengeForm(today),
  })

  useEffect(() => {
    let ignore = false
    Promise.all([getSquad(squadId), listHabits()])
      .then(([squad, habits]) => !ignore && setLoaded({ status: 'ready', squad, habits }))
      .catch((error: unknown) => {
        if (ignore) return
        if (isAxiosError(error) && error.response?.status === 404) {
          setLoaded({ status: 'not-found' })
        } else {
          setLoaded({ status: 'error', message: parseApiError(error).message ?? '' })
        }
      })
    return () => {
      ignore = true
    }
  }, [squadId])

  const submit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      const challenge = await createChallenge(squadId, toChallengeInput(values))
      navigate(`/challenges/${challenge.id}`, {
        state: { notice: `“${challenge.name}” was started. Your squad has been told.` },
      })
    } catch (error) {
      const { fields, message } = parseApiError(error)
      const known = Object.entries(fields).filter(([name]) =>
        FORM_FIELDS.includes(name as FormField),
      )
      known.forEach(([name, text], index) =>
        setError(name as FormField, { message: text }, { shouldFocus: index === 0 }),
      )
      setFormError(message ?? (known.length ? null : (Object.values(fields)[0] ?? null)))
    }
  })

  if (loaded.status === 'loading') return <LoadingScreen label="Loading…" />
  if (loaded.status === 'not-found') {
    return (
      <section>
        <title>{`Squad not found | ${APP_NAME}`}</title>
        <h1>Squad not found</h1>
        <p>This squad doesn't exist or you're not in it.</p>
        <Link to="/squads">Back to your squads</Link>
      </section>
    )
  }
  if (loaded.status === 'error') {
    return (
      <section>
        <h1>New challenge</h1>
        <Alert>{loaded.message}</Alert>
      </section>
    )
  }

  const { squad, habits } = loaded
  return (
    <section className={styles.page}>
      <title>{`New challenge | ${APP_NAME}`}</title>
      <Link to={`/squads/${squad.id}`} className={styles.back}>
        <ArrowLeft size={14} aria-hidden="true" /> Back to {squad.name}
      </Link>
      <h1>New challenge</h1>
      <p>
        A goal for <strong>{squad.name}</strong> over fixed dates. Everyone joins with one of their
        own habits, and you all see who keeps it up.
      </p>

      <form onSubmit={submit} noValidate className={formStyles.form}>
        {formError && <Alert>{formError}</Alert>}

        <TextField
          label="Name"
          placeholder="e.g. Read every day"
          autoComplete="off"
          maxLength={60}
          error={errors.name?.message}
          {...register('name')}
        />

        <TextField
          label="Start date"
          type="date"
          min={today}
          max={addDays(today, MAX_DAYS_AHEAD)}
          hint={`Today or up to ${MAX_DAYS_AHEAD} days ahead. People can join until it starts.`}
          error={errors.start_date?.message}
          {...register('start_date')}
        />

        <div className={styles.row}>
          <TextField
            label="Length (days)"
            type="number"
            inputMode="numeric"
            min={MIN_DAYS}
            max={MAX_DAYS}
            hint={`${MIN_DAYS} to ${MAX_DAYS} days.`}
            error={errors.days?.message}
            {...register('days')}
          />
          <TextField
            label="Goal (days)"
            type="number"
            inputMode="numeric"
            min={1}
            hint="Days to tick off. Fewer than the length allows missed days."
            error={errors.goal_days?.message}
            {...register('goal_days')}
          />
        </div>

        <div className={fieldStyles.field}>
          <label htmlFor={habitId} className={fieldStyles.label}>
            Join with (optional)
          </label>
          <select
            id={habitId}
            className={fieldStyles.select}
            aria-describedby={`${habitId}-hint`}
            aria-invalid={errors.habit ? true : undefined}
            {...register('habit')}
          >
            <option value="">Don't join yet</option>
            {habits.map((habit) => (
              <option key={habit.id} value={habit.id}>
                {habit.icon} {habit.name}
              </option>
            ))}
          </select>
          <p id={`${habitId}-hint`} className={fieldStyles.hint}>
            {errors.habit?.message ??
              'Your progress is the days you tick off this habit during the challenge.'}
          </p>
        </div>

        <div className={fieldStyles.field}>
          <label htmlFor={causeId} className={fieldStyles.label}>
            Cause
          </label>
          <select
            id={causeId}
            className={fieldStyles.select}
            aria-describedby={`${causeId}-hint`}
            {...register('cause')}
          >
            {CAUSES.map((cause) => (
              <option key={cause.value} value={cause.value}>
                {cause.label}
              </option>
            ))}
          </select>
          <p id={`${causeId}-hint`} className={fieldStyles.hint}>
            People can pledge money on the challenge. Pledges from those who don't complete it go
            here (test mode: no real money).
          </p>
        </div>

        <div className={formStyles.actions}>
          <Button type="submit" loading={isSubmitting} loadingText="Starting…">
            Start challenge
          </Button>
          <LinkButton to={`/squads/${squad.id}`} variant="secondary">
            Cancel
          </LinkButton>
        </div>
      </form>
    </section>
  )
}
