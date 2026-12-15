import { useEffect, useState } from 'react'
import { getMyBadges } from '../../api/badges'
import { parseApiError } from '../../api/errors'
import type { MyBadges as MyBadgesData } from '../../api/types'
import Alert from '../../components/Alert'
import LoadingScreen from '../../components/LoadingScreen'
import BadgeGrid from './BadgeGrid'
import styles from './Badges.module.css'
import LevelBar from './LevelBar'

/**
 * Profile → "Points & badges": my level and points, how far to the next level, and
 * every badge in a fixed order (locked ones greyed out, with how to earn them).
 */
export default function MyBadges() {
  const [data, setData] = useState<MyBadgesData | null>(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let ignore = false
    getMyBadges()
      .then((result) => !ignore && setData(result))
      .catch((error: unknown) => !ignore && setProblem(parseApiError(error).message ?? ''))
    return () => {
      ignore = true
    }
  }, [])

  if (problem) return <Alert>{problem}</Alert>
  if (!data) return <LoadingScreen label="Loading badges…" />

  const earned = data.badges.filter((badge) => badge.earned).length

  return (
    <div>
      <LevelBar progress={data} />
      <p className={styles.hint}>
        10 points for each check-in and 50 for each challenge you complete.
      </p>
      <h3>
        Badges{' '}
        <span className={styles.levelPoints}>
          ({earned} of {data.badges.length} earned)
        </span>
      </h3>
      <BadgeGrid badges={data.badges} label="Your badges" />
    </div>
  )
}
