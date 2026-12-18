import { Link } from 'react-router'
import type { FeedItem } from '../../api/types'
import Avatar from '../../components/Avatar'
import ReportButton from '../reports/ReportButton'
import { fullDateTime, streakPhrase, timeAgo } from './feedText'
import styles from './Feed.module.css'
import ReactionBar from './ReactionBar'

export interface FeedItemRowProps {
  item: FeedItem
  /** True when the item is the logged-in user's own: shown as "You". */
  mine: boolean
  /** Used to move focus here (e.g. the first new item after "Load more"). */
  id: string
}

/**
 * One check-in in the feed: "Aarav Shrestha checked in 🏃 Run · 5 min ago", then
 * the streak ("🔥 12-day streak") or a milestone ("🎉 7-day streak!", highlighted),
 * then the reactions (see ReactionBar). Other people's items can be reported.
 *
 * Accessibility: reads as plain sentences; emojis are decoration (hidden from
 * screen readers) because the words already say it; the time is a `<time>` with
 * the full date for hover and screen readers. Focusable from code only.
 */
export default function FeedItemRow({ item, mine, id }: FeedItemRowProps) {
  const { user, habit, streak, streak_unit: unit, milestone } = item
  const className = milestone ? `${styles.item} ${styles.milestone}` : styles.item
  const full = fullDateTime(item.created_at)

  return (
    <li id={id} tabIndex={-1} className={className}>
      <Avatar user={user} size={40} />
      <div className={styles.body}>
        <p className={styles.sentence}>
          {mine ? (
            <strong>You</strong>
          ) : (
            <Link to={`/people/${user.username}`} className={styles.name}>
              {user.full_name}
            </Link>
          )}{' '}
          checked in{' '}
          <span
            className={styles.habitIcon}
            style={{ borderColor: habit.color, backgroundColor: `${habit.color}1A` }}
            aria-hidden="true"
          >
            {habit.icon}
          </span>{' '}
          <strong>{habit.name}</strong>
          {item.for_yesterday && ' for yesterday'}
          <span className={styles.time}>
            {' · '}
            <time dateTime={item.created_at} title={full}>
              <span aria-hidden="true">{timeAgo(item.created_at)}</span>
              <span className="sr-only">{full}</span>
            </time>
          </span>
        </p>
        {milestone ? (
          <p className={styles.streakLine}>
            <span aria-hidden="true">🎉 </span>
            <strong>{streakPhrase(milestone, unit)}!</strong>
          </p>
        ) : (
          streak > 1 && (
            <p className={styles.streakLine}>
              <span aria-hidden="true">🔥 </span>
              {streakPhrase(streak, unit)}
            </p>
          )
        )}
        <ReactionBar item={item} mine={mine} />
        {!mine && (
          <div className={styles.report}>
            <ReportButton
              target={{ feed_item: item.id }}
              label={`Report ${user.full_name}'s check-in: ${habit.name}`}
              title="Report this check-in?"
            />
          </div>
        )}
      </div>
    </li>
  )
}
