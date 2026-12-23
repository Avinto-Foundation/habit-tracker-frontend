import { isAxiosError } from 'axios'
import { ArrowLeft, LogOut, Pencil, Trash2, UserPlus } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { parseApiError } from '../api/errors'
import { listFriends } from '../api/friends'
import {
  cancelSquadInvite,
  deleteSquad,
  getSquad,
  inviteToSquad,
  leaveSquad,
  removeSquadMember,
} from '../api/squads'
import type { Friendship, PendingSquadInvite, SquadDetail, SquadMember } from '../api/types'
import Alert from '../components/Alert'
import Avatar from '../components/Avatar'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import LinkButton from '../components/LinkButton'
import PageColumns from '../components/PageColumns'
import LoadingScreen from '../components/LoadingScreen'
import NudgeButton from '../features/nudges/NudgeButton'
import SharedHabitRow from '../features/people/SharedHabitRow'
import SquadChallenges from '../features/challenges/SquadChallenges'
import FeedList from '../features/feed/FeedList'
import styles from '../features/squads/Squads.module.css'
import { firstName, membersText } from '../features/squads/squadText'
import { useAuth } from '../hooks/useAuth'
import { pageNotice } from '../routes/redirect'
import { APP_NAME } from '../utils/constants'

type Loaded =
  | { status: 'ready'; squad: SquadDetail }
  | { status: 'not-found' }
  | { status: 'error'; message: string }

type Confirm =
  { kind: 'remove'; member: SquadMember } | { kind: 'leave' } | { kind: 'delete' } | null

const GONE = 'That invite or member is no longer there. The page has been updated.'

const memberRow = (username: string) => `member-${username}`

/**
 * A squad's page (`/squads/:id`): name, icon, description, then every member with
 * the habits they share (streaks, done today), a Nudge button for members who
 * still have something to do today, and pending invites.
 *
 * Then the squad's challenges (any member can start one) and its activity.
 *
 * The owner can also invite friends, cancel invites, remove members, edit and
 * delete the squad. Anyone can leave. After every action the squad is loaded again,
 * so what's shown is always the server's.
 *
 * Accessibility: one `<h1>` (the squad), `<h2>` per section, an `<h3>` per member
 * and `<h4>` per habit, so screen reader users can jump around; buttons name the
 * person ("Remove (Aarav Shrestha)"); dangerous actions ask first; when a button
 * disappears, focus moves to a sensible place instead of being lost.
 */
export default function SquadPage() {
  const { id } = useParams()
  const squadId = Number(id)
  const validId = Number.isInteger(squadId) && squadId > 0
  const { user: me } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const selectId = useId()

  const [loaded, setLoaded] = useState<(Loaded & { id: number }) | null>(null)
  const [friends, setFriends] = useState<Friendship[] | null>(null)
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState<string | null>(null) // what's being done
  const [notice, setNotice] = useState<string | null>(pageNotice(location.state))
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [inviteOpen, setInviteOpen] = useState(false) // the owner's invite form

  const state = loaded?.id === squadId ? loaded : null

  useEffect(() => {
    if (!validId) return
    let ignore = false
    getSquad(squadId)
      .then(async (squad) => {
        if (ignore) return
        setLoaded({ status: 'ready', squad, id: squadId })
        // Only the owner invites, so only the owner needs the friends list.
        if (squad.my_role === 'owner') {
          const list = await listFriends().catch(() => [])
          if (!ignore) setFriends(list)
        }
      })
      .catch((err: unknown) => {
        if (ignore) return
        if (isAxiosError(err) && err.response?.status === 404) {
          setLoaded({ status: 'not-found', id: squadId })
        } else {
          setLoaded({ status: 'error', message: parseApiError(err).message ?? '', id: squadId })
        }
      })
    return () => {
      ignore = true
    }
  }, [squadId, validId])

  if (!validId || state?.status === 'not-found') {
    return (
      <section className={styles.page}>
        <title>{`Squad not found | ${APP_NAME}`}</title>
        <h1>Squad not found</h1>
        <p>This squad doesn't exist or you're not in it.</p>
        <Link to="/squads">Back to your squads</Link>
      </section>
    )
  }
  if (!state) return <LoadingScreen label="Loading squad…" />
  if (state.status === 'error') {
    return (
      <section className={styles.page}>
        <h1>Squad</h1>
        <Alert>{state.message}</Alert>
      </section>
    )
  }

  const { squad } = state
  const isOwner = squad.my_role === 'owner'
  const placesUsed = squad.members.length + squad.invites.length
  const full = placesUsed >= squad.max_members
  const taken = new Set([
    ...squad.members.map((m) => m.user.username),
    ...squad.invites.map((i) => i.user.username),
  ])
  const candidates = (friends ?? [])
    .map((f) => f.user)
    .filter((person) => !taken.has(person.username))
  const others = squad.members.filter((m) => m.user.username !== me?.username)

  /** Run an action, then load the squad again and say how it went. */
  async function act(key: string, focusId: string, action: () => Promise<string>) {
    setBusy(key)
    setError(null)
    setNotice(null)
    try {
      setNotice(await action())
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) setError(GONE)
      else {
        const { message, fields } = parseApiError(err)
        setError(message ?? fields.username ?? Object.values(fields)[0] ?? null)
      }
    }
    try {
      setLoaded({ status: 'ready', squad: await getSquad(squad.id), id: squad.id })
    } catch {
      // Keep what's shown; a reload will catch up.
    }
    setBusy(null)
    setTimeout(() => {
      if (!document.activeElement || document.activeElement === document.body) {
        document.getElementById(focusId)?.focus()
      }
    })
  }

  function invite() {
    const person = candidates.find((c) => c.username === chosen)
    if (!person) return
    void act('invite', selectId, async () => {
      await inviteToSquad(squad.id, person.username)
      setChosen('')
      return `Invite sent to ${person.full_name}.`
    })
  }

  function cancelInvite(pending: PendingSquadInvite) {
    void act(`invite-${pending.id}`, 'invites-heading', async () => {
      await cancelSquadInvite(squad.id, pending.id)
      return `Invite to ${pending.user.full_name} cancelled.`
    })
  }

  async function confirmed() {
    if (!confirm) return
    if (confirm.kind === 'remove') {
      const { user } = confirm.member
      await act(`remove-${user.username}`, 'members-heading', async () => {
        await removeSquadMember(squad.id, user.username)
        return `${user.full_name} was removed from the squad.`
      })
      setConfirm(null)
      return
    }
    setBusy(confirm.kind)
    setError(null)
    try {
      if (confirm.kind === 'leave') {
        await leaveSquad(squad.id)
        navigate('/squads', { state: { notice: `You left “${squad.name}”.` } })
      } else {
        await deleteSquad(squad.id)
        navigate('/squads', { state: { notice: `“${squad.name}” was deleted.` } })
      }
    } catch (err) {
      setError(parseApiError(err).message)
      setBusy(null)
      setConfirm(null)
    }
  }

  let leaveText = 'To come back, the owner has to invite you again.'
  if (others.length === 0) {
    leaveText = `You're the only member, so “${squad.name}” will be deleted.`
  } else if (isOwner) {
    leaveText = `${others[0].user.full_name} will become the owner. To come back, they have to invite you again.`
  }

  let dialog = { title: '', label: '', busyLabel: '', text: '' }
  if (confirm?.kind === 'remove') {
    dialog = {
      title: `Remove ${confirm.member.user.full_name} from “${squad.name}”?`,
      label: 'Remove',
      busyLabel: 'Removing…',
      text: "They won't be told. You can invite them again later.",
    }
  } else if (confirm?.kind === 'leave') {
    dialog = {
      title: `Leave “${squad.name}”?`,
      label: 'Leave squad',
      busyLabel: 'Leaving…',
      text: leaveText,
    }
  } else if (confirm?.kind === 'delete') {
    dialog = {
      title: `Delete “${squad.name}”?`,
      label: 'Delete squad',
      busyLabel: 'Deleting…',
      text: `This removes the squad for all ${membersText(squad.members.length)}. Their habits aren't affected. You can't undo this.`,
    }
  }
  const dialogBusy =
    confirm?.kind === 'remove'
      ? busy === `remove-${confirm.member.user.username}`
      : busy !== null && busy === confirm?.kind

  /** "Invite friends" (the owner) or "Invited (2)" (members). */
  const invitesSection = (
    <section aria-labelledby="invites-heading" className={styles.section}>
      <h2 id="invites-heading" tabIndex={-1} className={styles.focusTarget}>
        {isOwner ? 'Invite friends' : `Invited (${squad.invites.length})`}
      </h2>

      {isOwner && (
        <>
          {full ? (
            <p className={styles.hint}>
              This squad is full: {squad.max_members} people, counting invites waiting for an
              answer.
            </p>
          ) : friends === null ? (
            <p className={styles.hint}>Loading your friends…</p>
          ) : friends.length === 0 ? (
            <p className={styles.hint}>
              You can only invite friends, and you don't have any yet.{' '}
              <Link to="/friends">Find people on the Friends page</Link>.
            </p>
          ) : candidates.length === 0 ? (
            <p className={styles.hint}>All your friends are already in this squad or invited.</p>
          ) : (
            <>
              <p className={styles.hint}>
                {squad.max_members - placesUsed} of {squad.max_members} places left. They join when
                they accept.
              </p>
              <form
                className={styles.inviteForm}
                onSubmit={(event) => {
                  event.preventDefault()
                  invite()
                }}
              >
                <div>
                  <label htmlFor={selectId}>Friend</label>
                  <select
                    id={selectId}
                    className={styles.select}
                    value={chosen}
                    onChange={(event) => setChosen(event.target.value)}
                  >
                    <option value="">Choose a friend…</option>
                    {candidates.map((person) => (
                      <option key={person.username} value={person.username}>
                        {person.full_name} (@{person.username})
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="submit"
                  loading={busy === 'invite'}
                  loadingText="Inviting…"
                  disabled={!chosen}
                >
                  Invite
                </Button>
              </form>
            </>
          )}
          {squad.invites.length > 0 && (
            <h3 className={styles.memberName}>Waiting for an answer ({squad.invites.length})</h3>
          )}
        </>
      )}

      {squad.invites.length > 0 && (
        <ul className={styles.list} aria-label="Invites waiting for an answer">
          {squad.invites.map((pending) => (
            <li key={pending.id} className={styles.card}>
              <Avatar user={pending.user} size={36} />
              <div className={styles.details}>
                <span className={styles.name}>{pending.user.full_name}</span>
                <span className={styles.meta}>
                  @{pending.user.username} · invited by {pending.invited_by.full_name}
                </span>
              </div>
              {isOwner && (
                <Button
                  variant="secondary"
                  onClick={() => cancelInvite(pending)}
                  loading={busy === `invite-${pending.id}`}
                >
                  Cancel invite
                  <span className="sr-only"> ({pending.user.full_name})</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  return (
    <section>
      <title>{`${squad.name} | ${APP_NAME}`}</title>
      <Link to="/squads" className={styles.back}>
        <ArrowLeft size={14} aria-hidden="true" /> Back to your squads
      </Link>

      {error && <Alert>{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      <div className={styles.top}>
        <span className={styles.bigIcon} aria-hidden="true">
          {squad.icon}
        </span>
        <div className={styles.summary}>
          <h1>{squad.name}</h1>
          {squad.description && <p>{squad.description}</p>}
          <p className={styles.meta}>
            {squad.members.length} of {squad.max_members} members · Owner:{' '}
            {isOwner ? 'you' : squad.owner.full_name}
          </p>
        </div>
        <div className={styles.topActions}>
          {isOwner && (
            <>
              <LinkButton to={`/squads/${squad.id}/edit`} variant="secondary">
                <Pencil size={16} aria-hidden="true" /> Edit squad
              </LinkButton>
              <Button
                variant="secondary"
                aria-expanded={inviteOpen}
                onClick={() => setInviteOpen((open) => !open)}
              >
                <UserPlus size={16} aria-hidden="true" /> Invite friends
              </Button>
            </>
          )}
          <Button variant="secondary" onClick={() => setConfirm({ kind: 'leave' })}>
            <LogOut size={16} aria-hidden="true" /> Leave squad
          </Button>
          {isOwner && (
            <Button variant="danger" onClick={() => setConfirm({ kind: 'delete' })}>
              <Trash2 size={16} aria-hidden="true" /> Delete squad
            </Button>
          )}
        </div>
      </div>

      {isOwner && inviteOpen && <div className={styles.invitePanel}>{invitesSection}</div>}

      <PageColumns
        side={
          <>
            <SquadChallenges key={squad.id} squadId={squad.id} />

            {/* --- Squad activity --- */}
            <section aria-labelledby="activity-heading" className={styles.section}>
              <h2 id="activity-heading">Squad activity</h2>
              <FeedList
                key={squad.id}
                squadId={squad.id}
                step={5}
                idPrefix="squad-feed"
                acceptLive={(item) =>
                  squad.members.some((m) => m.user.username === item.user.username)
                }
                label={`Check-ins in ${squad.name}`}
                empty={<p>No check-ins in this squad yet.</p>}
              />
            </section>
          </>
        }
      >
        {/* --- Members --- */}
        <section aria-labelledby="members-heading" className={styles.section}>
          <h2 id="members-heading" tabIndex={-1} className={styles.focusTarget}>
            Members ({squad.members.length})
          </h2>
          <ul className={styles.list}>
            {squad.members.map((member) => {
              const isMe = member.user.username === me?.username
              return (
                <li
                  key={member.user.username}
                  id={memberRow(member.user.username)}
                  tabIndex={-1}
                  className={styles.member}
                >
                  <div className={styles.memberHead}>
                    <Avatar user={member.user} size={44} />
                    <div className={styles.details}>
                      <h3 className={styles.memberName}>
                        <Link to={`/people/${member.user.username}`}>{member.user.full_name}</Link>
                        {isMe && <span className={styles.meta}> (you)</span>}
                        {member.role === 'owner' && <span className={styles.badge}>Owner</span>}
                      </h3>
                      <span className={styles.meta}>@{member.user.username}</span>
                    </div>
                    {isOwner && !isMe && (
                      <Button
                        variant="secondary"
                        onClick={() => setConfirm({ kind: 'remove', member })}
                        disabled={busy !== null}
                      >
                        Remove<span className="sr-only"> ({member.user.full_name})</span>
                      </Button>
                    )}
                  </div>
                  {!isMe && (
                    <NudgeButton
                      person={member.user}
                      canNudge={member.can_nudge}
                      nudgedToday={member.nudged_today}
                    />
                  )}
                  {member.habits.length === 0 ? (
                    <p className={styles.noHabits}>
                      {isMe
                        ? "You aren't sharing any habits."
                        : `${firstName(member.user)} isn't sharing any habits yet.`}
                    </p>
                  ) : (
                    <ul
                      className={styles.habits}
                      aria-label={`${isMe ? 'Your' : `${member.user.full_name}'s`} habits`}
                    >
                      {member.habits.map((entry) => (
                        <SharedHabitRow key={entry.habit.id} entry={entry} level={4} />
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </section>

        {/* Members see who's invited; the owner sees it under "Invite friends". */}
        {!isOwner && squad.invites.length > 0 && invitesSection}
      </PageColumns>

      <ConfirmDialog
        open={confirm !== null}
        title={dialog.title}
        confirmLabel={dialog.label}
        busyLabel={dialog.busyLabel}
        busy={dialogBusy}
        danger
        onConfirm={() => void confirmed()}
        onCancel={() => setConfirm(null)}
      >
        <p>{dialog.text}</p>
      </ConfirmDialog>
    </section>
  )
}
