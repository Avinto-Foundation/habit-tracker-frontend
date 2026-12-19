import { useEffect, useState } from 'react'
import { getPremium } from '../../api/premium'
import type { PremiumStatus } from '../../api/types'
import LinkButton from '../../components/LinkButton'
import styles from './Premium.module.css'
import { endDate, usageText } from './premiumText'

/**
 * "Your plan" on the Profile page: Free (with what I use of the limits) or Premium
 * until a date, and a link to the Premium page. Shows nothing if it can't load.
 */
export default function YourPlan() {
  const [status, setStatus] = useState<PremiumStatus | null>(null)

  useEffect(() => {
    let ignore = false
    getPremium()
      .then((data) => !ignore && setStatus(data))
      .catch(() => undefined)
    return () => {
      ignore = true
    }
  }, [])

  if (!status) return null
  const { habits, squads } = status.limits
  return (
    <div className={styles.plan}>
      {status.is_premium && status.premium_until ? (
        <p>
          <strong>
            <span aria-hidden="true">⭐ </span>Premium
          </strong>{' '}
          until {endDate(status.premium_until)}.
        </p>
      ) : (
        <p>
          <strong>Free plan:</strong> {usageText(habits, 'active habit', 'active habits')},{' '}
          {usageText(squads, 'squad you created', 'squads you created')}.
        </p>
      )}
      <LinkButton to="/premium" variant="secondary">
        {status.is_premium ? 'Extend Premium' : 'See Premium'}
      </LinkButton>
    </div>
  )
}
