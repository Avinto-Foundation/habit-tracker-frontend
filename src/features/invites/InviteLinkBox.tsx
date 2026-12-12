import { Copy, RefreshCw, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { parseApiError } from '../../api/errors'
import { getInviteLink, resetInviteLink } from '../../api/friends'
import type { InviteLink } from '../../api/types'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import ConfirmDialog from '../../components/ConfirmDialog'
import LoadingScreen from '../../components/LoadingScreen'
import TextField from '../../components/TextField'
import InviteByEmailForm from './InviteByEmailForm'
import { APP_NAME } from '../../utils/constants'
import styles from './Invites.module.css'

type LinkState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; link: InviteLink }

const INPUT_ID = 'invite-link'

/** True when the browser can open the phone's share sheet (Web Share API). */
function canShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function'
}

/**
 * "Invite friends to HabitSquad" (on the Friends page): my personal invite link
 * with Copy link, Share (phones) and Make a new link.
 *
 * Whoever signs up through the link gets a friend request from me, which they can
 * accept or decline.
 *
 * Below it, "Invite by email" emails the link to someone (InviteByEmailForm).
 *
 * Accessibility: the link is a labelled, read-only text box (selected on focus,
 * so it can be copied by hand too); "Link copied" and other results are announced
 * in a status region; making a new link asks first.
 */
export default function InviteLinkBox() {
  const [state, setState] = useState<LinkState>({ status: 'loading' })
  const [message, setMessage] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    getInviteLink()
      .then((link) => !ignore && setState({ status: 'ready', link }))
      .catch((err: unknown) => {
        if (!ignore) setState({ status: 'error', message: parseApiError(err).message ?? '' })
      })
    return () => {
      ignore = true
    }
  }, [])

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Link copied.')
    } catch {
      // No clipboard access (old browser, or not allowed): let them copy it by hand.
      const input = document.getElementById(INPUT_ID) as HTMLInputElement | null
      input?.focus()
      input?.select()
      setMessage("Couldn't copy the link. It's selected: copy it yourself.")
    }
  }

  async function share(url: string) {
    try {
      await navigator.share({
        title: APP_NAME,
        text: `Join me on ${APP_NAME} and let's keep our habits going together!`,
        url,
      })
    } catch {
      // Closing the share sheet also lands here: nothing to say.
    }
  }

  async function reset() {
    setResetting(true)
    setResetError(null)
    try {
      const link = await resetInviteLink()
      setState({ status: 'ready', link })
      setMessage('New link made. Your old link no longer works.')
      setConfirmReset(false)
    } catch (err) {
      setResetError(parseApiError(err).message ?? null)
      setConfirmReset(false)
    }
    setResetting(false)
  }

  return (
    <section aria-labelledby="invite-heading" className={styles.section}>
      <h2 id="invite-heading">Invite friends to {APP_NAME}</h2>
      <div className={styles.box}>
        <p>
          Not on {APP_NAME} yet? Send them your link. Anyone who signs up with it gets a friend
          request from you.
        </p>

        {state.status === 'loading' && <LoadingScreen label="Loading your invite link…" />}
        {state.status === 'error' && <Alert>{state.message}</Alert>}
        {resetError && <Alert>{resetError}</Alert>}
        {state.status === 'ready' && (
          <>
            <TextField
              id={INPUT_ID}
              label="Your invite link"
              value={state.link.url}
              readOnly
              spellCheck={false}
              onFocus={(event) => event.target.select()}
            />
            <div className={styles.linkActions}>
              <Button onClick={() => void copy(state.link.url)}>
                <Copy size={18} aria-hidden="true" /> Copy link
              </Button>
              {canShare() && (
                <Button variant="secondary" onClick={() => void share(state.link.url)}>
                  <Share2 size={18} aria-hidden="true" /> Share
                </Button>
              )}
              <Button variant="secondary" onClick={() => setConfirmReset(true)}>
                <RefreshCw size={18} aria-hidden="true" /> Make a new link
              </Button>
            </div>
          </>
        )}
        <p role="status" className={styles.status}>
          {message}
        </p>
        <InviteByEmailForm />
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Make a new invite link?"
        confirmLabel="Make a new link"
        busyLabel="Making…"
        busy={resetting}
        onConfirm={() => void reset()}
        onCancel={() => setConfirmReset(false)}
      >
        <p>
          Your old link will stop working, so anyone you sent it to will need the new one. Friend
          requests already sent stay.
        </p>
      </ConfirmDialog>
    </section>
  )
}
