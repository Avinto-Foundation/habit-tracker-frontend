import { MailX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { parseApiError } from '../api/errors'
import { unsubscribeFromReminders } from '../api/reminders'
import LoadingScreen from '../components/LoadingScreen'
import styles from '../features/invites/Invites.module.css'

type State = { status: 'working' } | { status: 'done' } | { status: 'error'; message: string }

/**
 * `/unsubscribe/:token`: the link at the bottom of every reminder email. Turns
 * reminders off straight away, logged in or not (the token says whose they are).
 *
 * Accessibility: one `<h1>` that says what happened; the link back to the
 * settings says where it goes.
 */
export default function UnsubscribePage() {
  const { token = '' } = useParams()
  const [state, setState] = useState<State>({ status: 'working' })

  useEffect(() => {
    let ignore = false
    unsubscribeFromReminders(token)
      .then(() => !ignore && setState({ status: 'done' }))
      .catch((error: unknown) => {
        if (!ignore) setState({ status: 'error', message: parseApiError(error).message ?? '' })
      })
    return () => {
      ignore = true
    }
  }, [token])

  if (state.status === 'working') return <LoadingScreen label="Turning off reminders…" />

  return (
    <section className={styles.page}>
      <div className={styles.card}>
        <MailX size={40} aria-hidden="true" />
        {state.status === 'done' ? (
          <>
            <h1>Reminders turned off</h1>
            <p className={styles.explain}>You won't get reminder emails any more.</p>
            <Link to="/profile">Changed your mind? Turn them back on in your profile</Link>
          </>
        ) : (
          <>
            <h1>This link doesn't work</h1>
            <p className={styles.explain}>{state.message}</p>
            <Link to="/profile">Go to your profile to change reminders</Link>
          </>
        )}
      </div>
    </section>
  )
}
