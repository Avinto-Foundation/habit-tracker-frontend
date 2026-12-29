import { isAxiosError } from 'axios'
import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { parseApiError } from '../api/errors'
import {
  acceptSquadInvite,
  declineSquadInvite,
  listMySquadInvites,
  listSquads,
} from '../api/squads'
import type { MySquadInvite, SquadSummary } from '../api/types'
import Alert from '../components/Alert'
import Button from '../components/Button'
import LinkButton from '../components/LinkButton'
import LoadingScreen from '../components/LoadingScreen'
import styles from '../features/squads/Squads.module.css'
import { membersText } from '../features/squads/squadText'
import { useLiveEvent } from '../hooks/useLiveEvent'
import { pageNotice } from '../routes/redirect'
import { APP_NAME } from '../utils/constants'

type Lists =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; squads: SquadSummary[]; invites: MySquadInvite[] }

async function loadLists(): Promise<Lists> {
  const [squads, invites] = await Promise.all([listSquads(), listMySquadInvites()])
  return { status: 'ready', squads, invites }
}

/**
 * "Your squads" (`/squads`): invites waiting for my answer (Accept / Decline),
 * then every squad I'm in, and "New squad".
 *
 * The lists are loaded again when a squad invite arrives or is withdrawn (live),
 * and when the page is opened again, e.g. from the bell while already on it.
 *
 * Accessibility: one `<h1>`; invites and squads are lists under their own `<h2>`;
 * Accept / Decline name the squad for screen readers; when an invite's buttons
 * disappear, focus moves to the invites heading.
 */
export default function SquadsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [lists, setLists] = useState<Lists>({ status: 'loading' })
  const [busy, setBusy] = useState<number | null>(null) // invite being answered
  const [notice, setNotice] = useState<string | null>(pageNotice(location.state))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    loadLists()
      .then((loaded) => !ignore && setLists(loaded))
      .catch((err: unknown) => {
        if (!ignore) setLists({ status: 'error', message: parseApiError(err).message ?? '' })
      })
    return () => {
      ignore = true
    }
    // A new `location.key` means the page was opened again (e.g. a notification
    // for /squads clicked while already here): load the lists again.
  }, [location.key])

  /** Load the lists again quietly, keeping what's shown if that fails. */
  async function reload() {
    try {
      setLists(await loadLists())
    } catch {
      // Keep what's shown; the next change or a reload will catch up.
    }
  }

  // A squad invite arrived: show it without a reload.
  useLiveEvent('notification.created', (notification) => {
    if (notification.type === 'squad_invite') void reload()
  })
  // An invite was withdrawn (its notification disappears with it).
  useLiveEvent('notification.deleted', () => void reload())

  async function accept(invite: MySquadInvite) {
    setBusy(invite.id)
    setError(null)
    setNotice(null)
    try {
      const squad = await acceptSquadInvite(invite.id)
      navigate(`/squads/${squad.id}`, { state: { notice: `You joined “${squad.name}”.` } })
    } catch (err) {
      setError(
        isAxiosError(err) && err.response?.status === 404
          ? 'That invite no longer exists. The page has been updated.'
          : parseApiError(err).message,
      )
      await reloadAfterAnswer()
    }
  }

  async function decline(invite: MySquadInvite) {
    setBusy(invite.id)
    setError(null)
    setNotice(null)
    try {
      await declineSquadInvite(invite.id)
      setNotice(`Invite to “${invite.squad.name}” declined.`)
    } catch (err) {
      setError(parseApiError(err).message)
    }
    await reloadAfterAnswer()
  }

  async function reloadAfterAnswer() {
    try {
      setLists(await loadLists())
    } catch {
      // Keep what's shown; a reload will catch up.
    }
    setBusy(null)
    // After the page has updated: the pressed button may be gone, so don't leave
    // focus nowhere.
    setTimeout(() => {
      if (!document.activeElement || document.activeElement === document.body) {
        document.getElementById('squads-heading')?.focus()
      }
    })
  }

  return (
    <section>
      <title>{`Your squads | ${APP_NAME}`}</title>
      <div className={styles.header}>
        <h1>Your squads</h1>
        <LinkButton to="/squads/new">
          <Plus size={18} aria-hidden="true" /> New squad
        </LinkButton>
      </div>

      {error && <Alert>{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {lists.status === 'loading' && <LoadingScreen label="Loading your squads…" />}
      {lists.status === 'error' && <Alert>{lists.message}</Alert>}
      {lists.status === 'ready' && (
        <>
          {lists.invites.length > 0 && (
            <section aria-labelledby="invites-heading" className={styles.section}>
              <h2 id="invites-heading">Invites for you ({lists.invites.length})</h2>
              <ul className={`${styles.list} ${styles.grid}`}>
                {lists.invites.map((invite) => (
                  <li key={invite.id} className={styles.card}>
                    <span className={styles.icon} aria-hidden="true">
                      {invite.squad.icon}
                    </span>
                    <div className={styles.details}>
                      <span className={styles.name}>{invite.squad.name}</span>
                      <span className={styles.meta}>
                        {invite.invited_by.full_name} invited you ·{' '}
                        {membersText(invite.squad.member_count)}
                      </span>
                      {invite.squad.description && (
                        <span className={styles.meta}>{invite.squad.description}</span>
                      )}
                    </div>
                    <div className={styles.actions}>
                      <Button
                        onClick={() => void accept(invite)}
                        loading={busy === invite.id}
                        loadingText="Joining…"
                      >
                        Accept<span className="sr-only"> ({invite.squad.name})</span>
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => void decline(invite)}
                        disabled={busy === invite.id}
                      >
                        Decline<span className="sr-only"> ({invite.squad.name})</span>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="squads-heading" className={styles.section}>
            <h2 id="squads-heading" tabIndex={-1} className={styles.focusTarget}>
              Squads you're in ({lists.squads.length})
            </h2>
            {lists.squads.length === 0 ? (
              <div className={styles.emptyBox}>
                <p className={styles.emptyTitle}>No squads yet</p>
                <p>
                  Start one with a few friends and keep each other going. You can invite people from
                  your <Link to="/friends">friends</Link>.
                </p>
              </div>
            ) : (
              <ul className={`${styles.list} ${styles.grid}`}>
                {lists.squads.map((squad) => (
                  <li key={squad.id} className={styles.card}>
                    <span className={styles.icon} aria-hidden="true">
                      {squad.icon}
                    </span>
                    <div className={styles.details}>
                      <Link to={`/squads/${squad.id}`} className={styles.name}>
                        {squad.name}
                      </Link>
                      <span className={styles.meta}>
                        {membersText(squad.member_count)}
                        {squad.my_role === 'owner' && ' · You own it'}
                      </span>
                      {squad.description && (
                        <span className={styles.meta}>{squad.description}</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </section>
  )
}
