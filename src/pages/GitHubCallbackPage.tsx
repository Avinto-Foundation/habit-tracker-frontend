import { GitBranch } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { parseApiError } from '../api/errors'
import { finishGitHubConnect } from '../api/github'
import type { GitHubStatus } from '../api/types'
import LoadingScreen from '../components/LoadingScreen'
import styles from '../features/invites/Invites.module.css'
import { APP_NAME } from '../utils/constants'

type State =
  | { status: 'checking' }
  | { status: 'connected'; github: GitHubStatus }
  | { status: 'failed'; message: string }

/**
 * GitHub's `code` works only once, but React runs effects twice in development
 * (Strict Mode). Remember the request per code, so both runs share one answer.
 */
const finishing = new Map<string, Promise<GitHubStatus>>()

function finishOnce(code: string, state: string): Promise<GitHubStatus> {
  let request = finishing.get(code)
  if (!request) {
    request = finishGitHubConnect(code, state)
    finishing.set(code, request)
  }
  return request
}

/** Messages for the `?error=` GitHub adds when it doesn't connect. */
function githubErrorMessage(error: string): string {
  if (error === 'access_denied') return "You didn't allow access, so GitHub wasn't connected."
  return "GitHub didn't connect. Please try again from your profile."
}

/**
 * Where GitHub sends people back after "Authorize" (`/github/callback?code=&state=`,
 * or `?error=` when they said no). The backend checks the state and swaps the code
 * for access; this page says how it went.
 *
 * Accessibility: one `<h1>` that says the result; the link says where it goes.
 */
export default function GitHubCallbackPage() {
  const [search] = useSearchParams()
  const code = search.get('code') ?? ''
  const githubState = search.get('state') ?? ''
  const error = search.get('error')
  const missing = !error && (!code || !githubState)
  const [state, setState] = useState<State>(() => {
    if (error) return { status: 'failed', message: githubErrorMessage(error) }
    if (missing) return { status: 'failed', message: "This link isn't complete." }
    return { status: 'checking' }
  })

  useEffect(() => {
    if (error || missing) return
    let ignore = false
    finishOnce(code, githubState)
      .then((github) => !ignore && setState({ status: 'connected', github }))
      .catch((err: unknown) => {
        if (ignore) return
        const { message, fields } = parseApiError(err)
        setState({ status: 'failed', message: message ?? Object.values(fields)[0] ?? '' })
      })
    return () => {
      ignore = true
    }
  }, [code, githubState, error, missing])

  if (state.status === 'checking') return <LoadingScreen label="Connecting GitHub…" />

  const connected = state.status === 'connected'
  const heading = connected ? 'GitHub connected' : "GitHub wasn't connected"

  return (
    <section className={styles.page}>
      <title>{`${heading} | ${APP_NAME}`}</title>
      <div className={styles.card}>
        <GitBranch size={40} aria-hidden="true" />
        <h1>{heading}</h1>
        <p className={styles.explain}>
          {connected
            ? `Connected as @${state.github.login}. Now open a habit and choose “Check in from GitHub”: it ticks itself off when you push.`
            : state.message}
        </p>
        {connected ? (
          <Link to="/habits">Go to your habits</Link>
        ) : (
          <Link to="/profile">Back to your profile</Link>
        )}
      </div>
    </section>
  )
}
