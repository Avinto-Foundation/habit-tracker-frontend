import { isAxiosError } from 'axios'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { cancelChallenge, getChallenge, joinChallenge, leaveChallenge } from '../api/challenges'
import { parseApiError } from '../api/errors'
import { listHabits } from '../api/habits'
import type { ChallengeDetail, ChallengeEntry, Habit } from '../api/types'
import Alert from '../components/Alert'
import Avatar from '../components/Avatar'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import fieldStyles from '../components/Field.module.css'
import LoadingScreen from '../components/LoadingScreen'
import ChallengeProgress from '../features/challenges/ChallengeProgress'
import {
  STATUS_LABEL,
  dateRange,
  goalText,
  resultText,
  statusText,
} from '../features/challenges/challengeText'
import styles from '../features/challenges/Challenges.module.css'
import PledgeSection from '../features/pledges/PledgeSection'
import { rupees } from '../features/pledges/pledgeText'
import { useAuth } from '../hooks/useAuth'
import { useLiveEvent } from '../hooks/useLiveEvent'
import { pageNotice } from '../routes/redirect'
import { APP_NAME } from '../utils/constants'

type Loaded =
  | { status: 'ready'; challenge: ChallengeDetail }
  | { status: 'not-found' }
  | { status: 'error'; message: string }

/** Most days first; ties keep the server's order (who joined first). */
function ranked(entries: ChallengeEntry[]): ChallengeEntry[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => b.entry.progress - a.entry.progress || a.index - b.index)
    .map(({ entry }) => entry)
}

/**
 * A challenge's page (`/challenges/:id`): what it is (squad, dates, goal, status),
 * my progress, Join / Leave / Cancel, pledging money (eSewa, test mode), and the
 * leaderboard, which moves live as people check in.
 *
 * Accessibility: one `<h1>`; the facts are a description list; the leaderboard is
 * an ordered list (the rank is read out); each bar is a labelled progressbar;
 * Cancel asks first; results of actions are shown in alerts.
 */
export default function ChallengePage() {
  const { id } = useParams()
  const challengeId = Number(id)
  const validId = Number.isInteger(challengeId) && challengeId > 0
  const { user: me } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const habitId = useId()

  const [loaded, setLoaded] = useState<(Loaded & { id: number }) | null>(null)
  const [habits, setHabits] = useState<Habit[] | null>(null)
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState<'join' | 'leave' | 'cancel' | null>(null)
  const [notice, setNotice] = useState<string | null>(pageNotice(location.state))
  const [error, setError] = useState<string | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)

  const state = loaded?.id === challengeId ? loaded : null
  const canJoin = state?.status === 'ready' && state.challenge.can_join

  useEffect(() => {
    if (!validId) return
    let ignore = false
    getChallenge(challengeId)
      .then((challenge) => !ignore && setLoaded({ status: 'ready', challenge, id: challengeId }))
      .catch((err: unknown) => {
        if (ignore) return
        if (isAxiosError(err) && err.response?.status === 404) {
          setLoaded({ status: 'not-found', id: challengeId })
        } else {
          setLoaded({ status: 'error', message: parseApiError(err).message ?? '', id: challengeId })
        }
      })
    return () => {
      ignore = true
    }
  }, [challengeId, validId])

  // My habits, only when I can join (to pick one).
  useEffect(() => {
    if (!canJoin || habits !== null) return
    let ignore = false
    listHabits()
      .then((list) => !ignore && setHabits(list))
      .catch(() => !ignore && setHabits([]))
    return () => {
      ignore = true
    }
  }, [canJoin, habits])

  useLiveEvent('challenge.progress', (data) => {
    if (data.challenge !== challengeId) return
    setLoaded((current) => {
      if (current?.status !== 'ready' || current.id !== challengeId) return current
      const { challenge } = current
      const participants = challenge.participants.map((entry) =>
        entry.user.username === data.username ? { ...entry, progress: data.progress } : entry,
      )
      const mine = data.username === me?.username && challenge.me
      return {
        ...current,
        challenge: {
          ...challenge,
          participants: ranked(participants),
          me: mine ? { ...challenge.me!, progress: data.progress } : challenge.me,
        },
      }
    })
  })

  if (!validId || state?.status === 'not-found') {
    return (
      <section className={styles.page}>
        <title>{`Challenge not found | ${APP_NAME}`}</title>
        <h1>Challenge not found</h1>
        <p>This challenge doesn't exist, was cancelled, or isn't in one of your squads.</p>
        <Link to="/squads">Back to your squads</Link>
      </section>
    )
  }
  if (!state) return <LoadingScreen label="Loading challenge…" />
  if (state.status === 'error') {
    return (
      <section className={styles.page}>
        <h1>Challenge</h1>
        <Alert>{state.message}</Alert>
      </section>
    )
  }

  const { challenge } = state

  async function act(kind: 'join' | 'leave', action: () => Promise<ChallengeDetail>, done: string) {
    setBusy(kind)
    setError(null)
    setNotice(null)
    try {
      const updated = await action()
      setLoaded({ status: 'ready', challenge: updated, id: challengeId })
      setNotice(done)
    } catch (err) {
      const { fields, message } = parseApiError(err)
      setError(message ?? fields.habit ?? Object.values(fields)[0] ?? null)
    }
    setBusy(null)
  }

  function join(event: FormEvent) {
    event.preventDefault()
    if (!chosen) {
      setError('Pick the habit you want to count for this challenge.')
      document.getElementById(habitId)?.focus()
      return
    }
    void act('join', () => joinChallenge(challengeId, Number(chosen)), "You're in. Good luck!")
  }

  async function cancel() {
    setBusy('cancel')
    setError(null)
    try {
      await cancelChallenge(challengeId)
      navigate(`/squads/${challenge.squad.id}`, {
        state: { notice: `“${challenge.name}” was cancelled.` },
      })
    } catch (err) {
      setError(parseApiError(err).message)
      setBusy(null)
      setConfirmCancel(false)
    }
  }

  const finished = challenge.status === 'finished'

  return (
    <section className={styles.page}>
      <title>{`${challenge.name} | ${APP_NAME}`}</title>
      <Link to={`/squads/${challenge.squad.id}`} className={styles.back}>
        <ArrowLeft size={14} aria-hidden="true" /> Back to {challenge.squad.name}
      </Link>

      {error && <Alert>{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      <h1 className={styles.title}>{challenge.name}</h1>
      <span className={`${styles.status} ${styles[challenge.status]}`}>
        {STATUS_LABEL[challenge.status]}
      </span>

      <dl className={styles.facts}>
        <dt>Squad</dt>
        <dd>
          <span aria-hidden="true">{challenge.squad.icon} </span>
          {challenge.squad.name}
        </dd>
        <dt>Dates</dt>
        <dd>
          {dateRange(challenge)} ({statusText(challenge)})
        </dd>
        <dt>Goal</dt>
        <dd>{goalText(challenge)}</dd>
        <dt>Cause</dt>
        <dd>{challenge.cause_label}</dd>
        <dt>Pledged</dt>
        <dd>
          {challenge.total_pledged > 0
            ? `${rupees(challenge.total_pledged)} at stake (test mode)`
            : 'Nothing yet'}
        </dd>
        {challenge.created_by && (
          <>
            <dt>Started by</dt>
            <dd>
              {challenge.created_by.username === me?.username
                ? 'You'
                : challenge.created_by.full_name}
            </dd>
          </>
        )}
      </dl>

      {/* --- Me --- */}
      <section aria-labelledby="me-heading" className={styles.section}>
        <h2 id="me-heading">You</h2>
        {challenge.me ? (
          <>
            <p className={styles.hint}>
              Counting{' '}
              {challenge.me.habit
                ? `${challenge.me.habit.icon} ${challenge.me.habit.name}`
                : 'a habit you deleted'}
              .{' '}
              {challenge.status === 'upcoming' &&
                'Tick it off every day of the challenge on the Today page.'}
              {challenge.me.completed === true && 'You completed it. 🎉'}
              {challenge.me.completed === false && "You didn't reach the goal this time."}
              {finished &&
                challenge.me.completed === null &&
                'Your result comes the day after the last day.'}
            </p>
            {challenge.status !== 'upcoming' && (
              <ChallengeProgress
                progress={challenge.me.progress}
                goal={challenge.goal_days}
                label="Your progress"
              />
            )}
          </>
        ) : challenge.can_join ? (
          habits === null ? (
            <p className={styles.hint}>Loading your habits…</p>
          ) : habits.length === 0 ? (
            <p className={styles.hint}>
              To join, you need a habit to count. <Link to="/habits/new">Create a habit</Link>{' '}
              first.
            </p>
          ) : (
            <form className={styles.joinForm} onSubmit={join} noValidate>
              <div className={fieldStyles.field}>
                <label htmlFor={habitId} className={fieldStyles.label}>
                  Join with
                </label>
                <select
                  id={habitId}
                  className={fieldStyles.select}
                  value={chosen}
                  onChange={(event) => setChosen(event.target.value)}
                >
                  <option value="">Choose one of your habits…</option>
                  {habits.map((habit) => (
                    <option key={habit.id} value={habit.id}>
                      {habit.icon} {habit.name}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" loading={busy === 'join'} loadingText="Joining…">
                Join challenge
              </Button>
            </form>
          )
        ) : (
          <p className={styles.hint}>
            {finished ? "You weren't in this one." : "It has started, so it's too late to join."}
          </p>
        )}

        {(challenge.can_leave || challenge.can_cancel) && (
          <div className={styles.actions}>
            {challenge.can_leave && (
              <Button
                variant="secondary"
                loading={busy === 'leave'}
                loadingText="Leaving…"
                onClick={() =>
                  void act('leave', () => leaveChallenge(challengeId), 'You left the challenge.')
                }
              >
                Leave challenge
              </Button>
            )}
            {challenge.can_cancel && (
              <Button variant="danger" onClick={() => setConfirmCancel(true)}>
                Cancel challenge
              </Button>
            )}
          </div>
        )}

        <PledgeSection
          challenge={challenge}
          onChange={(pledge) =>
            setLoaded({
              status: 'ready',
              challenge: { ...challenge, my_pledge: pledge },
              id: challengeId,
            })
          }
        />
      </section>

      {/* --- Leaderboard --- */}
      <section aria-labelledby="board-heading" className={styles.section}>
        <h2 id="board-heading">
          {challenge.status === 'upcoming' ? 'Who’s in' : 'Leaderboard'} (
          {challenge.participants.length})
        </h2>
        {challenge.participants.length === 0 ? (
          <p className={styles.hint}>Nobody has joined yet.</p>
        ) : (
          <ol className={styles.board} aria-label="Leaderboard">
            {challenge.participants.map((entry, index) => {
              const isMe = entry.user.username === me?.username
              const result = resultText(entry)
              return (
                <li
                  key={entry.user.username}
                  className={`${styles.entry} ${isMe ? styles.me : ''}`}
                >
                  <span className={styles.rank} aria-hidden="true">
                    {index + 1}
                  </span>
                  <Avatar user={entry.user} size={36} />
                  <div className={styles.who}>
                    <p>
                      <Link to={`/people/${entry.user.username}`}>{entry.user.full_name}</Link>
                      {isMe && ' (you)'}
                      {result && <span className={styles.result}>{result}</span>}
                    </p>
                    <p className={styles.meta}>
                      {entry.habit ? `${entry.habit.icon} ${entry.habit.name}` : 'A private habit'}
                      {entry.pledged !== null && ` · Pledged ${rupees(entry.pledged)}`}
                    </p>
                  </div>
                  {challenge.status !== 'upcoming' && (
                    <ChallengeProgress
                      progress={entry.progress}
                      goal={challenge.goal_days}
                      label={`${entry.user.full_name}'s progress`}
                    />
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </section>

      <ConfirmDialog
        open={confirmCancel}
        title={`Cancel “${challenge.name}”?`}
        confirmLabel="Cancel challenge"
        busyLabel="Cancelling…"
        busy={busy === 'cancel'}
        danger
        onConfirm={() => void cancel()}
        onCancel={() => setConfirmCancel(false)}
      >
        <p>It's deleted for everyone in it. You can't undo this.</p>
      </ConfirmDialog>
    </section>
  )
}
