import { useEffect, useState } from 'react'
import { getAdminStats } from '../../api/admin'
import { parseApiError } from '../../api/errors'
import type { AdminStats, PledgeStatus } from '../../api/types'
import Alert from '../../components/Alert'
import LoadingScreen from '../../components/LoadingScreen'
import { APP_NAME } from '../../utils/constants'
import styles from './Admin.module.css'

const PLEDGE_LABELS: Record<PledgeStatus, string> = {
  pending: 'Waiting for payment',
  paid: 'Paid',
  failed: 'Payment failed',
  refund_due: 'Refund due',
  refunded: 'Refunded',
  forfeited: 'Kept (challenge lost)',
}

const number = new Intl.NumberFormat('en')

/** One group of numbers: a heading and a list of label → value. */
function Group({ title, rows }: { title: string; rows: [string, number | string][] }) {
  return (
    <section className={styles.statGroup} aria-label={title}>
      <h3 className={styles.statTitle}>{title}</h3>
      <dl className={styles.stats}>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.stat}>
            <dt>{label}</dt>
            <dd>{typeof value === 'number' ? number.format(value) : value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** /admin/stats (admins): how the app is being used, in numbers. */
export default function StatsPanel() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    getAdminStats()
      .then((data) => !ignore && setStats(data))
      .catch((err: unknown) => !ignore && setError(parseApiError(err).message))
    return () => {
      ignore = true
    }
  }, [])

  return (
    <section aria-labelledby="stats-heading">
      <title>{`Stats | Admin | ${APP_NAME}`}</title>
      <h2 id="stats-heading">Stats</h2>
      {error && <Alert>{error}</Alert>}
      {!stats && !error && <LoadingScreen label="Loading stats…" />}
      {stats && (
        <div className={styles.statGroups}>
          <Group
            title="People"
            rows={[
              ['Accounts', stats.users.total],
              ['Active', stats.users.active],
              ['Logged in, last 7 days', stats.users.active_last_7_days],
              ['New, last 7 days', stats.users.new_last_7_days],
              ['Deactivated', stats.users.deactivated],
            ]}
          />
          <Group
            title="Check-ins"
            rows={[
              ['Last 24 hours', stats.checkins.last_24_hours],
              ['Last 7 days', stats.checkins.last_7_days],
              ['All time', stats.checkins.total],
            ]}
          />
          <Group
            title="Together"
            rows={[
              ['Squads', stats.squads],
              ['Challenges running', stats.challenges.active],
              ['Challenges, all time', stats.challenges.total],
              ['Open reports', stats.open_reports],
            ]}
          />
          <Group
            title="Pledges (test mode)"
            rows={(Object.keys(PLEDGE_LABELS) as PledgeStatus[]).map((status) => [
              PLEDGE_LABELS[status],
              `${number.format(stats.pledges[status].count)} · Rs ${number.format(stats.pledges[status].amount)}`,
            ])}
          />
        </div>
      )}
    </section>
  )
}
