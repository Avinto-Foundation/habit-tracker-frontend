import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { listSquadChallenges } from '../../api/challenges'
import { parseApiError } from '../../api/errors'
import type { Challenge } from '../../api/types'
import Alert from '../../components/Alert'
import LinkButton from '../../components/LinkButton'
import ChallengeCard from './ChallengeCard'
import styles from './Challenges.module.css'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; challenges: Challenge[] }

/**
 * "Challenges" on a squad's page: the squad's challenges (newest start first) and a
 * "New challenge" button (any member can start one).
 *
 * Accessibility: an `<h2>` section; each challenge is a list item with an `<h3>`
 * link, so screen reader users can jump between them.
 */
export default function SquadChallenges({ squadId }: { squadId: number }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let ignore = false
    listSquadChallenges(squadId)
      .then((challenges) => !ignore && setState({ status: 'ready', challenges }))
      .catch((error: unknown) => {
        if (!ignore) setState({ status: 'error', message: parseApiError(error).message ?? '' })
      })
    return () => {
      ignore = true
    }
  }, [squadId])

  return (
    <section aria-labelledby="challenges-heading" className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 id="challenges-heading">Challenges</h2>
        <LinkButton to={`/squads/${squadId}/challenges/new`} variant="secondary">
          <Plus size={16} aria-hidden="true" /> New challenge
        </LinkButton>
      </div>
      {state.status === 'loading' && <p className={styles.hint}>Loading challenges…</p>}
      {state.status === 'error' && <Alert>{state.message}</Alert>}
      {state.status === 'ready' &&
        (state.challenges.length === 0 ? (
          <p className={styles.hint}>
            No challenges yet. Start one, like “Read every day for 14 days”, and see who keeps it
            up.
          </p>
        ) : (
          <ul className={styles.list} aria-label="Squad challenges">
            {state.challenges.map((challenge) => (
              <ChallengeCard key={challenge.id} challenge={challenge} />
            ))}
          </ul>
        ))}
    </section>
  )
}
