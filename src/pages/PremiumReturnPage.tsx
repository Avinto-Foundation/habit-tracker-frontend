import { isAxiosError } from 'axios'
import { Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { parseApiError } from '../api/errors'
import { verifyPremium } from '../api/premium'
import type { PremiumVerified } from '../api/types'
import LoadingScreen from '../components/LoadingScreen'
import styles from '../features/invites/Invites.module.css'
import { rupees } from '../features/pledges/pledgeText'
import { endDate } from '../features/premium/premiumText'
import { useAuth } from '../hooks/useAuth'
import { APP_NAME } from '../utils/constants'

type State =
  | { status: 'checking' }
  | { status: 'checked'; result: PremiumVerified }
  | { status: 'unavailable'; message: string }
  | { status: 'error'; message: string }

/**
 * Where eSewa sends people back after paying for Premium: `/premium/:uuid/done`
 * (with eSewa's `?data=`) or `/premium/:uuid/failed`. The backend checks with eSewa
 * before anything counts, and this page says what it found. When it's paid, the
 * logged-in user is loaded again so the whole app knows.
 *
 * Accessibility: one `<h1>` that says the result; the link says where it goes.
 */
export default function PremiumReturnPage() {
  const { uuid = '' } = useParams()
  const [search] = useSearchParams()
  const data = search.get('data') ?? undefined
  const { refreshUser } = useAuth()
  const [state, setState] = useState<State>({ status: 'checking' })

  useEffect(() => {
    let ignore = false
    verifyPremium(uuid, data)
      .then((result) => {
        if (ignore) return
        setState({ status: 'checked', result })
        if (result.payment.status === 'paid') void refreshUser().catch(() => undefined)
      })
      .catch((error: unknown) => {
        if (ignore) return
        const message = parseApiError(error).message ?? ''
        const unavailable = isAxiosError(error) && error.response?.status === 503
        setState({ status: unavailable ? 'unavailable' : 'error', message })
      })
    return () => {
      ignore = true
    }
  }, [uuid, data, refreshUser])

  if (state.status === 'checking')
    return <LoadingScreen label="Checking your payment with eSewa…" />

  let heading: string
  let text: string
  if (state.status === 'checked') {
    const { payment, premium_until: until } = state.result
    const amount = rupees(payment.amount)
    if (payment.status === 'paid') {
      heading = "You're Premium! ⭐"
      text = `Thanks for your ${amount}. Premium lasts until ${until ? endDate(until) : 'its end date'}: no limits on habits and squads. (Test mode: no real money.)`
    } else if (payment.status === 'pending') {
      heading = 'Payment still being checked'
      text = `eSewa hasn't confirmed your ${amount} yet. We'll keep checking; look at the Premium page again in a few minutes.`
    } else {
      heading = "The payment didn't go through"
      text = 'Nothing was taken. You can try again from the Premium page.'
    }
  } else if (state.status === 'unavailable') {
    heading = 'Payment still being checked'
    text = state.message
  } else {
    heading = "This payment link doesn't work"
    text = state.message
  }

  return (
    <section className={styles.page}>
      <title>{`${heading} | ${APP_NAME}`}</title>
      <div className={styles.card}>
        <Star size={40} aria-hidden="true" />
        <h1>{heading}</h1>
        <p className={styles.explain}>{text}</p>
        <Link to="/premium">Go to the Premium page</Link>
      </div>
    </section>
  )
}
