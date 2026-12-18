import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import { getStaffUsers, updateStaffUser, type UserFilters } from '../../api/admin'
import { parseApiError } from '../../api/errors'
import type { NumberedPage, Role, StaffUser } from '../../api/types'
import Alert from '../../components/Alert'
import Avatar from '../../components/Avatar'
import Button from '../../components/Button'
import ConfirmDialog from '../../components/ConfirmDialog'
import fieldStyles from '../../components/Field.module.css'
import LoadingScreen from '../../components/LoadingScreen'
import TextField from '../../components/TextField'
import { useAuth } from '../../hooks/useAuth'
import { APP_NAME } from '../../utils/constants'
import styles from './Admin.module.css'
import Pager from './Pager'
import { hasRole, ROLE_LABELS } from './roles'

const ROLES = Object.keys(ROLE_LABELS) as Role[]

/**
 * /admin/users: everyone, newest first, with search and filters. Moderators can
 * deactivate and reactivate members; admins can also do that to moderators and
 * change roles. Nobody changes themselves here, and admins can't be deactivated.
 * The buttons follow those rules; the server checks them again.
 */
export default function UsersPanel() {
  const { user: me } = useAuth()
  const isAdmin = hasRole(me, 'admin')
  const roleFilterId = useId()
  const activeFilterId = useId()
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<UserFilters>({ search: '', role: '', active: '' })
  const [page, setPage] = useState(1)
  const [data, setData] = useState<NumberedPage<StaffUser> | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<StaffUser | null>(null)

  useEffect(() => {
    let ignore = false
    getStaffUsers({ ...filters, page })
      .then((result) => {
        if (ignore) return
        setData(result)
        setLoadError(null)
      })
      .catch((err: unknown) => !ignore && setLoadError(parseApiError(err).message))
    return () => {
      ignore = true
    }
  }, [filters, page])

  function applyFilters(changes: UserFilters) {
    setFilters((current) => ({ ...current, ...changes }))
    setPage(1)
  }

  function canManage(row: StaffUser) {
    if (!me || row.id === me.id || row.role === 'admin') return false
    return row.role === 'member' || isAdmin
  }

  async function change(row: StaffUser, changes: { is_active?: boolean; role?: Role }) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateStaffUser(row.id, changes)
      if (changes.role) {
        setNotice(`@${updated.username} is now ${ROLE_LABELS[updated.role].toLowerCase()}.`)
      } else {
        setNotice(`@${updated.username} was ${updated.is_active ? 'reactivated' : 'deactivated'}.`)
      }
      setData(
        (current) =>
          current && {
            ...current,
            results: current.results.map((item) => (item.id === updated.id ? updated : item)),
          },
      )
    } catch (err) {
      const { message, fields } = parseApiError(err)
      setError(message ?? Object.values(fields)[0] ?? null)
    }
    setBusy(false)
    setConfirm(null)
  }

  return (
    <section aria-labelledby="users-heading">
      <title>{`Users | Admin | ${APP_NAME}`}</title>
      <h2 id="users-heading">Users</h2>

      <form
        role="search"
        aria-label="Find users"
        className={styles.searchRow}
        onSubmit={(event) => {
          event.preventDefault()
          applyFilters({ search: search.trim() })
        }}
      >
        <TextField
          label="Name, username or email"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className={fieldStyles.field}>
          <label htmlFor={roleFilterId} className={fieldStyles.label}>
            Role
          </label>
          <select
            id={roleFilterId}
            className={fieldStyles.select}
            value={filters.role}
            onChange={(event) => applyFilters({ role: event.target.value as Role | '' })}
          >
            <option value="">Any role</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </div>
        <div className={fieldStyles.field}>
          <label htmlFor={activeFilterId} className={fieldStyles.label}>
            Account status
          </label>
          <select
            id={activeFilterId}
            className={fieldStyles.select}
            value={filters.active}
            onChange={(event) =>
              applyFilters({ active: event.target.value as UserFilters['active'] })
            }
          >
            <option value="">Any</option>
            <option value="true">Active</option>
            <option value="false">Deactivated</option>
          </select>
        </div>
        <Button type="submit" variant="secondary" className={styles.searchButton}>
          Search
        </Button>
      </form>

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}
      {loadError && <Alert>{loadError}</Alert>}

      {!data && !loadError && <LoadingScreen label="Loading users…" />}
      {data && data.results.length === 0 && (
        <div className={styles.emptyBox}>
          <p>No one matches.</p>
        </div>
      )}
      {data && data.results.length > 0 && (
        <>
          <p className={styles.count}>
            {data.count} {data.count === 1 ? 'person' : 'people'}
          </p>
          <ul className={styles.list} aria-label="Users">
            {data.results.map((row) => (
              <li key={row.id} className={`${styles.card} ${styles.userRow}`}>
                <Avatar user={row} size={40} />
                <div className={styles.userInfo}>
                  <h3 className={styles.cardTitle}>
                    <Link to={`/people/${row.username}`}>{row.full_name}</Link>{' '}
                    <span className={styles.muted}>@{row.username}</span>
                    {row.id === me?.id && <span className={styles.tag}>You</span>}
                    {row.role !== 'member' && (
                      <span className={styles.tag}>{ROLE_LABELS[row.role]}</span>
                    )}
                    {!row.is_active && <span className={styles.tag}>Deactivated</span>}
                  </h3>
                  <p className={styles.meta}>
                    {row.email} · {row.habit_count} {row.habit_count === 1 ? 'habit' : 'habits'}
                    {row.open_report_count > 0 && (
                      <strong>
                        {' · '}
                        {row.open_report_count} open{' '}
                        {row.open_report_count === 1 ? 'report' : 'reports'}
                      </strong>
                    )}
                  </p>
                </div>
                <UserActions
                  key={`${row.id}-${row.role}`}
                  row={row}
                  busy={busy}
                  canManage={canManage(row)}
                  canSetRole={isAdmin && row.id !== me?.id}
                  onDeactivate={() => setConfirm(row)}
                  onReactivate={() => void change(row, { is_active: true })}
                  onRole={(role) => void change(row, { role })}
                />
              </li>
            ))}
          </ul>
          <Pager page={page} count={data.count} onPage={setPage} disabled={busy} />
        </>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={`Deactivate @${confirm?.username ?? ''}?`}
        confirmLabel="Deactivate account"
        busyLabel="Deactivating…"
        busy={busy}
        danger
        onConfirm={() => confirm && void change(confirm, { is_active: false })}
        onCancel={() => setConfirm(null)}
      >
        <p>
          They're logged out everywhere, can't log in, and disappear from search, feeds, friends and
          squads. Nothing is deleted, and you can reactivate them later.
        </p>
      </ConfirmDialog>
    </section>
  )
}

interface UserActionsProps {
  row: StaffUser
  busy: boolean
  canManage: boolean
  canSetRole: boolean
  onDeactivate: () => void
  onReactivate: () => void
  onRole: (role: Role) => void
}

function UserActions({
  row,
  busy,
  canManage,
  canSetRole,
  onDeactivate,
  onReactivate,
  onRole,
}: UserActionsProps) {
  const roleId = useId()
  const [role, setRole] = useState<Role>(row.role)
  if (!canManage && !canSetRole) return null
  return (
    <div role="group" aria-label={`Manage @${row.username}`} className={styles.actions}>
      {canSetRole && (
        // A button saves the role: changing a select with the arrow keys mustn't
        // change someone's access on its own.
        <div className={styles.roleField}>
          <label htmlFor={roleId} className="sr-only">
            Role for @{row.username}
          </label>
          <select
            id={roleId}
            className={fieldStyles.select}
            value={role}
            disabled={busy}
            onChange={(event) => setRole(event.target.value as Role)}
          >
            {ROLES.map((option) => (
              <option key={option} value={option}>
                {ROLE_LABELS[option]}
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            onClick={() => onRole(role)}
            disabled={busy || role === row.role}
          >
            Change role
            <span className="sr-only"> for @{row.username}</span>
          </Button>
        </div>
      )}
      {canManage &&
        (row.is_active ? (
          <Button variant="danger" onClick={onDeactivate} disabled={busy}>
            Deactivate
            <span className="sr-only"> @{row.username}</span>
          </Button>
        ) : (
          <Button variant="secondary" onClick={onReactivate} disabled={busy}>
            Reactivate
            <span className="sr-only"> @{row.username}</span>
          </Button>
        ))}
    </div>
  )
}
