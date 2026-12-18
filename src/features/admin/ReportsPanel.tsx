import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getReports, resolveReport } from '../../api/admin'
import { parseApiError } from '../../api/errors'
import type { AdminReport, NumberedPage, ReportAction, ReportStatus } from '../../api/types'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import ConfirmDialog from '../../components/ConfirmDialog'
import LoadingScreen from '../../components/LoadingScreen'
import { useAuth } from '../../hooks/useAuth'
import { APP_NAME } from '../../utils/constants'
import { fullDateTime } from '../feed/feedText'
import styles from './Admin.module.css'
import Pager from './Pager'
import { hasRole } from './roles'

type Filter = ReportStatus | 'all'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'all', label: 'All' },
]

const DONE: Record<ReportAction, string> = {
  dismiss: 'Dismissed',
  remove_content: 'Check-in removed',
  deactivate_user: 'Account deactivated',
}

/** Can `me` deactivate the reported person? (The server checks again.) */
function canDeactivate(me: ReturnType<typeof useAuth>['user'], report: AdminReport) {
  const target = report.reported_user
  if (!target.is_active || target.role === 'admin' || !me) return false
  return target.role === 'member' || hasRole(me, 'admin')
}

/**
 * /admin/reports: reports about people and check-ins, newest first. Open ones can
 * be dismissed, or handled by removing the check-in or deactivating the account
 * (both asked again first). Doing so also closes the other open reports about the
 * same check-in or person, so the list is loaded again afterwards.
 */
export default function ReportsPanel() {
  const { user } = useAuth()
  const [filter, setFilter] = useState<Filter>('open')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<NumberedPage<AdminReport> | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<{ report: AdminReport; action: ReportAction } | null>(null)

  const load = useCallback(async (status: Filter, number: number) => {
    try {
      setData(await getReports(status, number))
      setLoadError(null)
    } catch (err) {
      setLoadError(parseApiError(err).message)
    }
  }, [])

  useEffect(() => {
    let ignore = false
    getReports(filter, page)
      .then((result) => {
        if (ignore) return
        setData(result)
        setLoadError(null)
      })
      .catch((err: unknown) => !ignore && setLoadError(parseApiError(err).message))
    return () => {
      ignore = true
    }
  }, [filter, page])

  function choose(next: Filter) {
    setFilter(next)
    setPage(1)
    setData(null)
    setNotice(null)
    setError(null)
  }

  async function handle(report: AdminReport, action: ReportAction) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await resolveReport(report.id, action)
      setNotice(`${DONE[action]}: report about @${report.reported_user.username}.`)
    } catch (err) {
      const { message, fields } = parseApiError(err)
      setError(message ?? Object.values(fields)[0] ?? null)
    }
    await load(filter, page)
    setBusy(false)
    setConfirm(null)
    // The report's buttons are gone now: don't leave focus nowhere.
    setTimeout(() => {
      if (!document.activeElement || document.activeElement === document.body) {
        document.getElementById('reports-heading')?.focus()
      }
    })
  }

  function confirmText() {
    if (!confirm) return null
    const { report, action } = confirm
    const who = report.reported_user
    if (action === 'remove_content') {
      return {
        title: 'Remove this check-in from the feed?',
        label: 'Remove check-in',
        busy: 'Removing…',
        body: `“${report.feed_item?.text ?? ''}” by @${who.username} disappears from everyone's feed. The check-in itself (and their streak) stays.`,
      }
    }
    return {
      title: `Deactivate @${who.username}?`,
      label: 'Deactivate account',
      busy: 'Deactivating…',
      body: `${who.full_name} is logged out everywhere, can't log in, and disappears from search, feeds, friends and squads. Nothing is deleted; you can reactivate them on the Users page.`,
    }
  }
  const text = confirmText()

  return (
    <section aria-labelledby="reports-heading">
      <title>{`Reports | Admin | ${APP_NAME}`}</title>
      <h2 id="reports-heading" tabIndex={-1}>
        Reports
      </h2>
      <div role="group" aria-label="Show" className={styles.filters}>
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.filter}
            aria-pressed={filter === option.value}
            onClick={() => choose(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}
      {loadError && <Alert>{loadError}</Alert>}

      {!data && !loadError && <LoadingScreen label="Loading reports…" />}
      {data && data.results.length === 0 && (
        <div className={styles.emptyBox}>
          <p>{filter === 'open' ? 'No open reports. All clear!' : 'No reports here.'}</p>
        </div>
      )}
      {data && data.results.length > 0 && (
        <>
          <p className={styles.count}>
            {data.count} {data.count === 1 ? 'report' : 'reports'}
          </p>
          <ul className={styles.list} aria-label="Reports">
            {data.results.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                busy={busy}
                canDeactivate={canDeactivate(user, report)}
                onAction={(action) =>
                  action === 'dismiss'
                    ? void handle(report, action)
                    : setConfirm({ report, action })
                }
              />
            ))}
          </ul>
          <Pager page={page} count={data.count} onPage={setPage} disabled={busy} />
        </>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={text?.title ?? ''}
        confirmLabel={text?.label ?? ''}
        busyLabel={text?.busy}
        busy={busy}
        danger
        onConfirm={() => confirm && void handle(confirm.report, confirm.action)}
        onCancel={() => setConfirm(null)}
      >
        <p>{text?.body}</p>
      </ConfirmDialog>
    </section>
  )
}

interface ReportCardProps {
  report: AdminReport
  busy: boolean
  canDeactivate: boolean
  onAction: (action: ReportAction) => void
}

function ReportCard({ report, busy, canDeactivate, onAction }: ReportCardProps) {
  const who = report.reported_user
  const item = report.feed_item
  return (
    <li className={styles.card}>
      <h3 className={styles.cardTitle}>
        {report.reason_label}: {item ? 'a check-in by' : ''}{' '}
        <Link to={`/people/${who.username}`}>{who.full_name}</Link>{' '}
        <span className={styles.muted}>@{who.username}</span>
        {!who.is_active && <span className={styles.tag}>Deactivated</span>}
      </h3>
      {item && (
        <p className={styles.item}>
          {item.text}
          {!item.exists && <span className={styles.tag}>Removed</span>}
        </p>
      )}
      {report.note && <p className={styles.note}>“{report.note}”</p>}
      <p className={styles.meta}>
        Reported by @{report.reporter.username} ·{' '}
        <time dateTime={report.created_at}>{fullDateTime(report.created_at)}</time>
      </p>

      {report.status === 'open' ? (
        <div
          role="group"
          aria-label={`Handle report about @${who.username}`}
          className={styles.actions}
        >
          <Button variant="secondary" onClick={() => onAction('dismiss')} disabled={busy}>
            Dismiss
          </Button>
          {item?.exists && (
            <Button variant="danger" onClick={() => onAction('remove_content')} disabled={busy}>
              Remove check-in
            </Button>
          )}
          {canDeactivate && (
            <Button variant="danger" onClick={() => onAction('deactivate_user')} disabled={busy}>
              Deactivate account
            </Button>
          )}
        </div>
      ) : (
        <p className={styles.handled}>
          <strong>{report.action ? DONE[report.action] : 'Closed'}</strong>
          {report.handled_by && ` by @${report.handled_by.username}`}
          {report.handled_at && (
            <>
              {' · '}
              <time dateTime={report.handled_at}>{fullDateTime(report.handled_at)}</time>
            </>
          )}
          {report.resolution_note && ` · “${report.resolution_note}”`}
        </p>
      )}
    </li>
  )
}
