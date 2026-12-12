import { useState, type FormEvent } from 'react'
import { parseApiError } from '../../api/errors'
import { inviteByEmail } from '../../api/friends'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import TextField from '../../components/TextField'
import styles from './Invites.module.css'

/** Good enough to catch typos; the server checks properly. */
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * "Invite by email" (inside the invite card on the Friends page): emails my
 * invite link to someone, with my name.
 *
 * Accessibility: a labelled email field (the right keyboard on phones); problems
 * with the address are shown under it and focus goes back to it; "Invite sent"
 * is announced in a status region.
 */
export default function InviteByEmailForm() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState('')
  const [sending, setSending] = useState(false)

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = event.currentTarget.elements.namedItem('email') as HTMLInputElement
    setError(null)
    setFormError(null)
    setSent('')
    const address = email.trim()
    if (!LOOKS_LIKE_EMAIL.test(address)) {
      setError(
        address ? 'Enter a valid email address, like name@example.com.' : 'Enter an email address.',
      )
      input.focus()
      return
    }
    setSending(true)
    try {
      setSent(await inviteByEmail(address))
      setEmail('')
    } catch (err) {
      const { fields, message } = parseApiError(err)
      if (fields.email) {
        setError(fields.email)
        input.focus()
      } else {
        setFormError(message)
      }
    }
    setSending(false)
  }

  return (
    <form className={styles.emailForm} onSubmit={(event) => void send(event)} noValidate>
      {formError && <Alert>{formError}</Alert>}
      <TextField
        name="email"
        type="email"
        label="Invite by email"
        hint="We'll email them your invite link."
        autoComplete="off"
        value={email}
        error={error ?? undefined}
        onChange={(event) => setEmail(event.target.value)}
      />
      <div>
        <Button type="submit" variant="secondary" loading={sending} loadingText="Sending…">
          Send invite
        </Button>
      </div>
      <p role="status" className={styles.status}>
        {sent}
      </p>
    </form>
  )
}
