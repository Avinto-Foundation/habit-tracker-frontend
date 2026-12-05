import { isAxiosError } from 'axios'
import { useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { parseApiError } from '../api/errors'
import { acceptInvite, declineInvite } from '../api/friends'
import type { Invite } from '../api/types'
import Alert from '../components/Alert'
import Avatar from '../components/Avatar'
import Button from '../components/Button'
import LinkButton from '../components/LinkButton'
import LoadingScreen from '../components/LoadingScreen'
import styles from '../features/invites/Invites.module.css'
import { INVITE_GONE, useInvite } from '../features/invites/useInvite'
import { useAuth } from '../hooks/useAuth'
import type { RedirectState } from '../routes/redirect'
import { APP_NAME } from '../utils/constants'

const HEADING_ID = 'invite-heading'

/** Move focus to the page heading once the page has updated. */
function focusHeading() {
  setTimeout(() => document.getElementById(HEADING_ID)?.focus())
}

/**
 * An invite link (`/invite/:code`), for logged-in and logged-out visitors.
 *
 * - Not logged in: "Sam invited you to HabitSquad" with Create account (the code
 *   goes along to the sign-up page) and Log in (comes back here afterwards).
 * - Logged in: Accept (become friends) / Decline (silent), or a note when you're
 *   already friends or it's your own link.
 * - Unknown or old code: a friendly "doesn't work any more".
 *
 * Accessibility: one `<h1>`; Accept / Decline name the person; after Decline the
 * page changes, so focus moves to its new heading; results are announced.
 */
export default function InvitePage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const { user, status } = useAuth()
  const [version, setVersion] = useState(0)
  const invite = useInvite(code, `${user?.username ?? ''}|${version}`, status !== 'loading')
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [declined, setDeclined] = useState(false)

  async function accept(inviter: Invite['inviter']) {
    setBusy('accept')
    setError(null)
    try {
      await acceptInvite(code)
      navigate(`/people/${inviter.username}`, {
        state: { notice: `You and ${inviter.full_name} are now friends.` },
      })
    } catch (err) {
      setBusy(null)
      handleError(err)
    }
  }

  async function decline() {
    setBusy('decline')
    setError(null)
    try {
      await declineInvite(code)
      setDeclined(true)
      focusHeading()
    } catch (err) {
      handleError(err)
    }
    setBusy(null)
  }

  function handleError(err: unknown) {
    if (isAxiosError(err) && err.response?.status === 404) {
      setVersion((current) => current + 1) // shows "doesn't work any more"
    } else {
      setError(parseApiError(err).message ?? null)
    }
  }

  if (status === 'loading' || !invite || invite.status === 'loading') {
    return <LoadingScreen label="Opening the invite…" />
  }

  if (invite.status === 'error') {
    return (
      <section className={styles.page}>
        <title>{`Invite | ${APP_NAME}`}</title>
        <Alert>{invite.message}</Alert>
      </section>
    )
  }

  if (invite.status === 'not_found') {
    return (
      <section className={styles.page}>
        <title>{`Invite not found | ${APP_NAME}`}</title>
        <div className={styles.card}>
          <h1 id={HEADING_ID} tabIndex={-1}>
            This invite link doesn't work
          </h1>
          <p className={styles.explain}>{INVITE_GONE}</p>
          <div className={styles.actions}>
            {user ? (
              <LinkButton to="/">Go to Today</LinkButton>
            ) : (
              <LinkButton to="/signup">Create an account</LinkButton>
            )}
          </div>
        </div>
      </section>
    )
  }

  const { inviter, friendship_status: relation } = invite.invite
  const firstName = inviter.full_name.split(' ')[0]
  const who = <span className="sr-only"> ({inviter.full_name})</span>

  let heading: string
  let explain: string
  let actions: ReactNode
  if (declined) {
    heading = 'Invite declined'
    explain = `${inviter.full_name} won't be told.`
    actions = <LinkButton to="/">Go to Today</LinkButton>
  } else if (relation === null) {
    const loginState: RedirectState = {
      from: { pathname: `/invite/${code}`, search: '', hash: '' },
    }
    heading = `${inviter.full_name} invited you to ${APP_NAME}`
    explain = `Build habits together and keep each other going. Create an account and you'll get a friend request from ${firstName}.`
    actions = (
      <>
        <LinkButton to={`/signup?invite=${encodeURIComponent(code)}`}>Create account</LinkButton>
        <LinkButton to="/login" state={loginState} variant="secondary">
          Log in
        </LinkButton>
      </>
    )
  } else if (relation === 'self') {
    heading = 'This is your invite link'
    explain = `Share it with friends who aren't on ${APP_NAME} yet. When they sign up, they get a friend request from you.`
    actions = <LinkButton to="/friends">Go to Friends</LinkButton>
  } else if (relation === 'friends') {
    heading = `You're already friends with ${inviter.full_name}`
    explain = 'You can see each other’s shared habits and streaks.'
    actions = <LinkButton to={`/people/${inviter.username}`}>See their profile</LinkButton>
  } else {
    heading = `${inviter.full_name} invited you to be friends`
    explain = 'Friends see each other’s shared habits and streaks. Private habits stay private.'
    actions = (
      <>
        <Button
          onClick={() => void accept(inviter)}
          loading={busy === 'accept'}
          loadingText="Accepting…"
          disabled={busy === 'decline'}
        >
          Accept
          {who}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void decline()}
          loading={busy === 'decline'}
          disabled={busy === 'accept'}
        >
          Decline
          {who}
        </Button>
      </>
    )
  }

  return (
    <section className={styles.page}>
      <title>{`${heading} | ${APP_NAME}`}</title>
      {error && <Alert>{error}</Alert>}
      <div className={styles.card}>
        <Avatar user={inviter} size={88} />
        <h1 id={HEADING_ID} tabIndex={-1}>
          {heading}
        </h1>
        <p className={styles.username}>@{inviter.username}</p>
        {inviter.bio && <p className={styles.bio}>{inviter.bio}</p>}
        <p className={styles.explain}>{explain}</p>
        <div className={styles.actions}>{actions}</div>
      </div>
    </section>
  )
}
