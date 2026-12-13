import { useEffect, useState } from 'react'
import { listMyChallenges } from '../../api/challenges'
import type { Challenge } from '../../api/types'
import { useAuth } from '../../hooks/useAuth'
import { useLiveEvent } from '../../hooks/useLiveEvent'
import ChallengeCard from './ChallengeCard'
import styles from './Challenges.module.css'

/**
 * "Your challenges" on the Today page: the ones I joined that are on now or coming
 * up, with my progress. Shows nothing if there are none (or they can't be loaded:
 * the habits are what matter on this page).
 *
 * `version` changes after each check-in, so the progress is loaded again; progress
 * from my other devices arrives live.
 */
export default function MyChallenges({ version = 0 }: { version?: number }) {
  const { user } = useAuth()
  const [challenges, setChallenges] = useState<Challenge[]>([])

  useEffect(() => {
    let ignore = false
    listMyChallenges()
      .then((list) => !ignore && setChallenges(list))
      .catch(() => undefined)
    return () => {
      ignore = true
    }
  }, [version])

  useLiveEvent('challenge.progress', (data) => {
    if (data.username !== user?.username) return
    setChallenges((current) =>
      current.map((challenge) =>
        challenge.id === data.challenge && challenge.me
          ? { ...challenge, me: { ...challenge.me, progress: data.progress } }
          : challenge,
      ),
    )
  })

  if (challenges.length === 0) return null

  return (
    <section aria-labelledby="my-challenges-heading" className={styles.section}>
      <h2 id="my-challenges-heading">Your challenges</h2>
      <ul className={styles.list} aria-label="Your challenges">
        {challenges.map((challenge) => (
          <ChallengeCard key={challenge.id} challenge={challenge} showSquad />
        ))}
      </ul>
    </section>
  )
}
