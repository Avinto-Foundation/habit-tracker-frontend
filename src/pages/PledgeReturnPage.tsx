import { isAxiosError } from 'axios'
import { HandCoins } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { parseApiError } from '../api/errors'
import { verifyPledge } from '../api/pledges'
import type { PledgeVerified } from '../api/types'
import LoadingScreen from '../components/LoadingScreen'
import styles from '../features/invites/Invites.module.css'
import { rupees } from '../features/pledges/pledgeText'
import { APP_NAME } from '../utils/constants'

type State =
  | { status: 'checking' }
  | { status: 'checked'; result: PledgeVerified }
  | { status: 'unavailable'; message: string }
  | { status: 'error'; message: string }

const HEADINGS = {
  paid: 'Pledge paid',
  pending: 'Payment still being checked',
  failed: "The payment didn't go through",
} as const

/**
 * Where eSewa sends people back after paying a pledge: `/pledges/:uuid/done`
 * (with eSewa's `?data=`) or `/pledges/:uuid/failed`. The backend checks with
 * eSewa before anything counts, and this page says what it found.
 *
 * Accessibility: one `<h1>` that says the result; the link says where it goes.
 */
export default function PledgeReturnPage() {
  const { uuid = '' } = useParams()
  const [search] = useSearchParams()
  const data = search.get('data') ?? undefined
  const [state, setState] = useState<State>({ status: 'checking' })

  useEffect(() => {
    let ignore = false
    verifyPledge(uuid, data)
      .then((result) => !ignore && setState({ status: 'checked', result }))
      .catch((error: unknown) => {
        if (ignore) return
        const message = parseApiError(error).message ?? ''
        const unavailable = isAxiosError(error) && error.response?.status === 503
        setState({ status: unavailable ? 'unavailable' : 'error', message })
      })
    return () => {
      ignore = true
    }
  }, [uuid, data])

  if (state.status === 'checking')
    return <LoadingScreen label="Checking your payment with eSewa…" />

  let heading: string
  let text: string
  let challengeId: number | null = null
  if (state.status === 'checked') {
    const { pledge, challenge } = state.result
    challengeId = challenge
    const amount = rupees(pledge.amount)
    if (pledge.status === 'pending' || pledge.status === 'failed') {
      heading = HEADINGS[pledge.status]
      text =
        pledge.status === 'pending'
          ? `eSewa hasn't confirmed your ${amount} yet. We'll keep checking; look at the challenge again in a few minutes.`
          : `Nothing was taken and nothing was pledged. You can try again from the challenge.`
    } else {
      heading = HEADINGS.paid
      text = `Your ${amount} is on the challenge. Complete it to get it back. (Test mode: no real money.)`
    }
  } else if (state.status === 'unavailable') {
    heading = HEADINGS.pending
    text = state.message
  } else {
    heading = "This payment link doesn't work"
    text = state.message
  }

  return (
    <section className={styles.page}>
      <title>{`${heading} | ${APP_NAME}`}</title>
      <div className={styles.card}>
        <HandCoins size={40} aria-hidden="true" />
        <h1>{heading}</h1>
        <p className={styles.explain}>{text}</p>
        {challengeId ? (
          <Link to={`/challenges/${challengeId}`}>Back to the challenge</Link>
        ) : (
          <Link to="/squads">Go to your squads</Link>
        )}
      </div>
    </section>
  )
}
