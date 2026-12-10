import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listNudges } from '../../api/nudges'
import type { Nudge } from '../../api/types'
import Avatar from '../../components/Avatar'
import { useLiveEvent } from '../../hooks/useLiveEvent'
import { fullDateTime, timeAgo } from '../feed/feedText'
import styles from './Nudges.module.css'

/** At most this many are shown (the newest). */
const SHOWN = 5

/**
 * "Nudges for you" on the Today page: who nudged me lately (last 7 days) and with
 * which message. Shows nothing when there are none, or if they can't be loaded
 * (the page still works without them). New nudges appear live.
 *
 * Accessibility: a labelled section with an `<h2>` and a list; times are `<time>`
 * elements with the full date for screen readers.
 */
export default function ReceivedNudges() {
  const [nudges, setNudges] = useState<Nudge[]>([])

  useEffect(() => {
    let ignore = false
    listNudges()
      .then((list) => !ignore && setNudges(list))
      .catch(() => {
        // Not important enough to show an error on the home page.
      })
    return () => {
      ignore = true
    }
  }, [])

  useLiveEvent('nudge.received', (nudge) => {
    setNudges((current) => [nudge, ...current.filter((n) => n.id !== nudge.id)])
  })

  if (nudges.length === 0) return null

  return (
    <section aria-labelledby="nudges-heading" className={styles.received}>
      <h2 id="nudges-heading">
        <span aria-hidden="true">👋 </span>Nudges for you
      </h2>
      <ul className={styles.list}>
        {nudges.slice(0, SHOWN).map((nudge) => {
          const full = fullDateTime(nudge.created_at)
          return (
            <li key={nudge.id} className={styles.row}>
              <Avatar user={nudge.sender} size={28} />
              <span>
                <Link to={`/people/${nudge.sender.username}`}>{nudge.sender.full_name}</Link>:{' '}
                <strong>“{nudge.message_text}”</strong>
                <span className={styles.time}>
                  {' · '}
                  <time dateTime={nudge.created_at} title={full}>
                    <span aria-hidden="true">{timeAgo(nudge.created_at)}</span>
                    <span className="sr-only">{full}</span>
                  </time>
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
