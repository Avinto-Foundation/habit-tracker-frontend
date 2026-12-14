import { useId, useState, type FormEvent } from 'react'
import { parseApiError } from '../../api/errors'
import { sendToEsewa, startPledge, verifyPledge } from '../../api/pledges'
import type { ChallengeDetail, Pledge } from '../../api/types'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import TextField from '../../components/TextField'
import styles from './Pledges.module.css'
import { MAX_PLEDGE, MIN_PLEDGE, checkAmount, pledgeSentence, rupees } from './pledgeText'

interface Props {
  challenge: ChallengeDetail
  /** My pledge changed (e.g. a waiting payment was checked). */
  onChange: (pledge: Pledge) => void
}

/**
 * "Pledge money" on a challenge's page: my pledge's status, checking a payment
 * that's still waiting, and the form that sends me to eSewa (test mode only).
 *
 * Accessibility: a labelled region with its own heading; the "test mode" note is
 * text, not only a colour; errors go in an alert and the amount field.
 */
export default function PledgeSection({ challenge, onChange }: Props) {
  const headingId = useId()
  const [amount, setAmount] = useState('500')
  const [amountError, setAmountError] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'pledge' | 'check' | null>(null)

  const pledge = challenge.my_pledge
  if (!pledge && !challenge.can_pledge) return null

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const checked = checkAmount(amount)
    if ('error' in checked) {
      setAmountError(checked.error)
      return
    }
    setAmountError(undefined)
    setBusy('pledge')
    try {
      const started = await startPledge(challenge.id, checked.amount)
      sendToEsewa(started.esewa)
      // The page is leaving for eSewa; keep the button busy.
    } catch (err) {
      const { fields, message } = parseApiError(err)
      if (fields.amount) setAmountError(fields.amount)
      else setError(message ?? Object.values(fields)[0] ?? null)
      setBusy(null)
    }
  }

  async function check(transactionUuid: string) {
    setError(null)
    setBusy('check')
    try {
      const { pledge: updated } = await verifyPledge(transactionUuid)
      onChange(updated)
    } catch (err) {
      setError(parseApiError(err).message)
    }
    setBusy(null)
  }

  return (
    <section aria-labelledby={headingId} className={styles.box}>
      <h2 id={headingId}>
        Pledge money <span className={styles.testMode}>Test mode</span>
      </h2>
      {error && <Alert>{error}</Alert>}
      {pledge && (
        <p className={styles.status}>
          <strong>{pledge.status_label}:</strong> {pledgeSentence(pledge, challenge.cause_label)}
        </p>
      )}
      {pledge?.status === 'pending' && (
        <Button
          variant="secondary"
          loading={busy === 'check'}
          loadingText="Checking…"
          onClick={() => void check(pledge.transaction_uuid)}
        >
          Check payment
        </Button>
      )}
      {challenge.can_pledge && (
        <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
          <p className={styles.explain}>
            Put money on finishing: complete the challenge and you get it back; if you don't, it
            goes to <strong>{challenge.cause_label}</strong>. You pay with eSewa's{' '}
            <strong>test site: no real money</strong>.
          </p>
          <TextField
            label="Amount (Rs)"
            type="number"
            inputMode="numeric"
            min={MIN_PLEDGE}
            max={MAX_PLEDGE}
            step={50}
            hint={`${rupees(MIN_PLEDGE)} to ${rupees(MAX_PLEDGE)}, until the challenge starts.`}
            error={amountError}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
          <Button type="submit" loading={busy === 'pledge'} loadingText="Opening eSewa…">
            {pledge?.status === 'pending' || pledge?.status === 'failed'
              ? 'Pledge again with eSewa'
              : 'Pledge with eSewa'}
          </Button>
        </form>
      )}
    </section>
  )
}
