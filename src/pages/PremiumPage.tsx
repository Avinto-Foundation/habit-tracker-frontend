import { useEffect, useState } from 'react'
import { parseApiError } from '../api/errors'
import { sendToEsewa } from '../api/pledges'
import { buyPremium, getPremium } from '../api/premium'
import type { PremiumPlan, PremiumPlanKey, PremiumStatus } from '../api/types'
import Alert from '../components/Alert'
import Button from '../components/Button'
import LoadingScreen from '../components/LoadingScreen'
import styles from '../features/premium/Premium.module.css'
import { endDate, lengthText, usageText } from '../features/premium/premiumText'
import { rupees } from '../features/pledges/pledgeText'
import { APP_NAME } from '../utils/constants'

/** "Save 17%": how much cheaper the yearly plan is than 12 months. */
function saving(plan: PremiumPlan, plans: PremiumPlan[]): string | null {
  const monthly = plans.find((item) => item.key === 'monthly')
  if (plan.key !== 'yearly' || !monthly) return null
  const months = plan.days / monthly.days
  const percent = Math.round((1 - plan.amount / (monthly.amount * months)) * 100)
  return percent > 0 ? `Save ${percent}%` : null
}

/**
 * /premium: my plan, Free vs Premium side by side, and the plans. Choosing one
 * sends me to eSewa (test mode) to pay; eSewa sends me back to
 * /premium/<id>/done or /failed (PremiumReturnPage).
 *
 * Accessibility: the comparison is a real table with a caption and header cells;
 * each plan has its own heading; each Pay button says which plan it's for.
 */
export default function PremiumPage() {
  const [status, setStatus] = useState<PremiumStatus | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<PremiumPlanKey | null>(null)

  useEffect(() => {
    let ignore = false
    getPremium()
      .then((data) => !ignore && setStatus(data))
      .catch((err: unknown) => !ignore && setLoadError(parseApiError(err).message))
    return () => {
      ignore = true
    }
  }, [])

  async function choose(plan: PremiumPlanKey) {
    setBusy(plan)
    setError(null)
    try {
      const started = await buyPremium(plan)
      sendToEsewa(started.esewa) // leaves the app
    } catch (err) {
      setError(parseApiError(err).message)
      setBusy(null)
    }
  }

  if (loadError) {
    return (
      <section className={styles.page}>
        <h1>Premium</h1>
        <Alert>{loadError}</Alert>
      </section>
    )
  }
  if (!status) return <LoadingScreen label="Loading plans…" />

  const { habits, squads } = status.limits
  const free = status.free_limits

  return (
    <section className={styles.page}>
      <title>{`Premium | ${APP_NAME}`}</title>
      <h1>Premium</h1>
      <p className={styles.intro}>
        No limits on habits and squads, and a ⭐ on your profile. Everything else is the same for
        everyone.
      </p>

      <div className={styles.status}>
        {status.is_premium && status.premium_until ? (
          <p>
            <strong>
              <span aria-hidden="true">⭐ </span>You're Premium
            </strong>{' '}
            until {endDate(status.premium_until)}. Buying again adds the days to that date.
          </p>
        ) : (
          <p>
            <strong>You're on the free plan.</strong>
          </p>
        )}
        <p className={styles.usage}>
          You have {usageText(habits, 'active habit', 'active habits')} and{' '}
          {usageText(squads, 'squad you created', 'squads you created')}.
        </p>
      </div>

      <table className={styles.compare}>
        <caption>Free and Premium compared</caption>
        <thead>
          <tr>
            <th scope="col">What you get</th>
            <th scope="col">Free</th>
            <th scope="col">Premium</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Active habits</th>
            <td>Up to {free.habits}</td>
            <td>Unlimited</td>
          </tr>
          <tr>
            <th scope="row">Squads you create</th>
            <td>Up to {free.squads}</td>
            <td>Unlimited</td>
          </tr>
          <tr>
            <th scope="row">⭐ Premium badge on your profile</th>
            <td>No</td>
            <td>Yes</td>
          </tr>
          <tr>
            <th scope="row">Friends, squads, challenges, feed, reminders</th>
            <td>Yes</td>
            <td>Yes</td>
          </tr>
        </tbody>
      </table>

      <h2>{status.is_premium ? 'Add more time' : 'Choose a plan'}</h2>
      {error && <Alert>{error}</Alert>}
      <ul className={styles.plans} aria-label="Plans">
        {status.plans.map((plan) => {
          const save = saving(plan, status.plans)
          return (
            <li key={plan.key} className={styles.planCard}>
              <h3>{plan.name}</h3>
              <p className={styles.price}>
                {rupees(plan.amount)} <span>/ {lengthText(plan.days)}</span>
              </p>
              {save && <p className={styles.save}>{save}</p>}
              <Button
                onClick={() => void choose(plan.key)}
                loading={busy === plan.key}
                loadingText="Opening eSewa…"
                disabled={busy !== null}
              >
                Pay {rupees(plan.amount)} with eSewa
                <span className="sr-only"> for the {plan.name} plan</span>
              </Button>
            </li>
          )
        })}
      </ul>
      <p className={styles.note}>
        <strong>Test mode:</strong> eSewa's test page, no real money. Paid once, no automatic
        renewal. When Premium ends nothing is deleted; you just can't add more than the free limits.
      </p>
    </section>
  )
}
