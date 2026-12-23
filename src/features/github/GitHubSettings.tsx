import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { parseApiError } from '../../api/errors'
import { disconnectGitHub, getGitHubStatus, startGitHubConnect, syncGitHub } from '../../api/github'
import type { GitHubStatus } from '../../api/types'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import ConfirmDialog from '../../components/ConfirmDialog'
import LoadingScreen from '../../components/LoadingScreen'
import { fullDateTime, timeAgo } from '../feed/feedText'
import { browser } from './browser'
import styles from './GitHub.module.css'
import { PUBLIC_ONLY, repoText, syncText } from './githubText'

type View =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; github: GitHubStatus }

/**
 * Profile → "GitHub": connect a GitHub account so habits can tick themselves off
 * when you push. Shows who's connected, the last sync (and why it failed), the
 * linked habits, "Sync now" and "Disconnect".
 *
 * Accessibility: real buttons and links; results are announced in a status
 * region, problems in an alert; disconnecting asks first (ConfirmDialog).
 */
export default function GitHubSettings() {
  const [view, setView] = useState<View>({ status: 'loading' })
  const [working, setWorking] = useState<'connect' | 'sync' | 'disconnect' | null>(null)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [done, setDone] = useState('')
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let ignore = false
    getGitHubStatus()
      .then((github) => !ignore && setView({ status: 'ready', github }))
      .catch((error: unknown) => {
        if (!ignore) setView({ status: 'error', message: parseApiError(error).message ?? '' })
      })
    return () => {
      ignore = true
    }
  }, [])

  if (view.status === 'loading') return <LoadingScreen label="Checking GitHub…" />
  if (view.status === 'error') return <Alert>{view.message}</Alert>

  const { github } = view

  async function run(action: 'connect' | 'sync' | 'disconnect', task: () => Promise<void>) {
    setWorking(action)
    setDone('')
    setProblem('')
    try {
      await task()
    } catch (error) {
      setProblem(parseApiError(error).message ?? '')
    }
    setWorking(null)
  }

  const connect = () =>
    run('connect', async () => {
      browser.goTo(await startGitHubConnect())
    })

  const sync = () =>
    run('sync', async () => {
      const result = await syncGitHub()
      setView({ status: 'ready', github: result.status })
      setDone(syncText(result))
    })

  const disconnect = () =>
    run('disconnect', async () => {
      try {
        await disconnectGitHub()
        setView({
          status: 'ready',
          github: { ...github, connected: false, login: null, profile_url: null, habits: [] },
        })
        setDone('GitHub is disconnected.')
      } finally {
        setConfirmDisconnect(false)
      }
    })

  if (!github.available) {
    return (
      <p className={styles.hint}>Connecting GitHub isn&apos;t switched on for HabitSquad yet.</p>
    )
  }

  return (
    <div>
      {problem && <Alert>{problem}</Alert>}
      {github.connected ? (
        <Connected
          github={github}
          working={working}
          onSync={() => void sync()}
          onDisconnect={() => setConfirmDisconnect(true)}
        />
      ) : (
        <>
          <p className={styles.hint}>
            Connect GitHub and habits you keep in a repository (coding, writing, notes) tick
            themselves off when you push. You choose which habits, on each habit's page.{' '}
            {PUBLIC_ONLY}
          </p>
          <Button
            onClick={() => void connect()}
            loading={working === 'connect'}
            loadingText="Opening GitHub…"
          >
            Connect GitHub
          </Button>
        </>
      )}
      <p role="status" className={styles.status}>
        {done}
      </p>

      <ConfirmDialog
        open={confirmDisconnect}
        title="Disconnect GitHub?"
        confirmLabel="Disconnect"
        busyLabel="Disconnecting…"
        busy={working === 'disconnect'}
        onConfirm={() => void disconnect()}
        onCancel={() => setConfirmDisconnect(false)}
      >
        <p>
          Your habits stop ticking themselves off when you push. Check-ins already made from GitHub
          stay.
        </p>
      </ConfirmDialog>
    </div>
  )
}

interface ConnectedProps {
  github: GitHubStatus
  working: string | null
  onSync: () => void
  onDisconnect: () => void
}

/** The connected account, last sync, linked habits and the two buttons. */
function Connected({ github, working, onSync, onDisconnect }: ConnectedProps) {
  return (
    <>
      {github.last_sync_error && (
        <Alert>Last sync didn&apos;t work: {github.last_sync_error}</Alert>
      )}

      <p className={styles.text}>
        Connected as{' '}
        <a href={github.profile_url ?? undefined} target="_blank" rel="noreferrer">
          @{github.login}
          <span className="sr-only"> (opens GitHub in a new tab)</span>
        </a>
        .{' '}
        {github.last_synced_at ? (
          <span title={fullDateTime(github.last_synced_at)}>
            Last synced {timeAgo(github.last_synced_at)}.
          </span>
        ) : (
          'Not synced yet.'
        )}
      </p>

      {github.habits.length > 0 ? (
        <>
          <p className={styles.text}>These habits tick themselves off when you push:</p>
          <ul className={styles.habits}>
            {github.habits.map((linked) => (
              <li key={linked.habit}>
                <Link to={`/habits/${linked.habit}`}>
                  <span aria-hidden="true">{linked.icon} </span>
                  {linked.name}
                </Link>
                <span className={styles.repo}>{repoText(linked.repo)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className={styles.hint}>
          No habits are linked yet. Open a habit and choose &ldquo;Check in from GitHub&rdquo;.
        </p>
      )}
      <p className={styles.hint}>
        Syncs every 15 minutes. GitHub can take a few minutes to list a new push. {PUBLIC_ONLY}
      </p>

      <div className={styles.actions}>
        <Button
          variant="secondary"
          onClick={onSync}
          loading={working === 'sync'}
          loadingText="Syncing…"
          disabled={working !== null}
        >
          Sync now
        </Button>
        <Button variant="secondary" onClick={onDisconnect} disabled={working !== null}>
          Disconnect GitHub
        </Button>
      </div>
    </>
  )
}
