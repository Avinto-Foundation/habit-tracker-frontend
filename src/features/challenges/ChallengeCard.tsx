import { Link } from 'react-router'
import type { Challenge } from '../../api/types'
import ChallengeProgress from './ChallengeProgress'
import { STATUS_LABEL, dateRange, goalText, resultText, statusText } from './challengeText'
import styles from './Challenges.module.css'

interface ChallengeCardProps {
  challenge: Challenge
  /** Show which squad it's in (on the Today page, not on the squad's own page). */
  showSquad?: boolean
  /** Heading level of the name, to fit the page's outline. */
  level?: 3 | 4
}

/**
 * A challenge in a list: name (links to its page), status, dates, goal, how many
 * are in it and, if I joined, my progress.
 */
export default function ChallengeCard({
  challenge,
  showSquad = false,
  level = 3,
}: ChallengeCardProps) {
  const Heading = `h${level}` as const
  const { me } = challenge
  return (
    <li className={styles.card}>
      <div className={styles.cardHead}>
        <Heading className={styles.cardName}>
          <Link to={`/challenges/${challenge.id}`}>{challenge.name}</Link>
        </Heading>
        <span className={`${styles.status} ${styles[challenge.status]}`}>
          {STATUS_LABEL[challenge.status]}
        </span>
      </div>
      <p className={styles.meta}>
        {showSquad && (
          <>
            <span aria-hidden="true">{challenge.squad.icon} </span>
            {challenge.squad.name} ·{' '}
          </>
        )}
        {dateRange(challenge)} · {goalText(challenge)} · {statusText(challenge)}
      </p>
      <p className={styles.meta}>
        {challenge.participant_count === 1
          ? '1 person in it'
          : `${challenge.participant_count} people in it`}
        {me ? ' (including you)' : ''}
        {me && resultText(me) ? ` · You: ${resultText(me)}` : ''}
      </p>
      {me && challenge.status !== 'upcoming' && (
        <ChallengeProgress
          progress={me.progress}
          goal={challenge.goal_days}
          label={`Your progress in ${challenge.name}`}
        />
      )}
    </li>
  )
}
