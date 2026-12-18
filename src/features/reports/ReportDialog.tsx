import { useEffect, useId, useRef, useState } from 'react'
import { createReport } from '../../api/admin'
import { parseApiError } from '../../api/errors'
import type { NewReport, ReportReason } from '../../api/types'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import dialogStyles from '../../components/ConfirmDialog.module.css'
import styles from './Reports.module.css'

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'other', label: 'Something else' },
]

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), textarea:not(:disabled)'

export interface ReportDialogProps {
  /** e.g. "Report Aarav Shrestha?" */
  title: string
  /** Who or what is reported (without the reason). */
  target: { username: string } | { feed_item: number }
  /** Called after the report was sent, with the message to show. */
  onDone: (message: string) => void
  onCancel: () => void
}

/**
 * The "Report" box: pick a reason, add a note if you like, send.
 *
 * Accessibility (modal dialog pattern): focus starts on the first reason, Tab
 * stays inside, Esc cancels, and focus goes back to the button that opened it.
 * The reasons are a radio group with a legend; errors are announced in an alert.
 */
export default function ReportDialog({ title, target, onDone, onCancel }: ReportDialogProps) {
  const titleId = useId()
  const noteId = useId()
  const boxRef = useRef<HTMLDivElement>(null)
  const sendRef = useRef<HTMLButtonElement>(null)
  const [reason, setReason] = useState<ReportReason>('spam')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    boxRef.current?.querySelector<HTMLElement>('input:checked')?.focus()
    return () => opener?.focus()
  }, [])

  // Esc cancels wherever focus is (e.g. if it was lost while sending).
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault()
        onCancel()
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [busy, onCancel])

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key !== 'Tab' || !boxRef.current) return
    const items = Array.from(boxRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      // Only the checked radio button is a Tab stop.
      (item) => !(item instanceof HTMLInputElement && item.type === 'radio' && !item.checked),
    )
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const report: NewReport = { ...target, reason, note: note.trim() }
      await createReport(report)
      onDone('Thanks for telling us. A moderator will look at it.')
    } catch (err) {
      const { message, fields } = parseApiError(err)
      setError(message ?? Object.values(fields)[0] ?? null)
      setBusy(false)
      // "Send" was disabled while sending, which dropped focus: put it back.
      setTimeout(() => sendRef.current?.focus())
    }
  }

  return (
    <div className={dialogStyles.backdrop}>
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={dialogStyles.dialog}
        onKeyDown={handleKeyDown}
      >
        <h2 id={titleId} className={dialogStyles.title}>
          {title}
        </h2>
        <form onSubmit={(event) => void send(event)} noValidate>
          {error && <Alert>{error}</Alert>}
          <fieldset className={styles.reasons}>
            <legend className={styles.legend}>What's wrong?</legend>
            {REASONS.map((option) => (
              <label key={option.value} className={styles.reason}>
                <input
                  type="radio"
                  name="reason"
                  value={option.value}
                  checked={reason === option.value}
                  onChange={() => setReason(option.value)}
                />
                {option.label}
              </label>
            ))}
          </fieldset>
          <label htmlFor={noteId} className={styles.noteLabel}>
            More details (optional)
          </label>
          <textarea
            id={noteId}
            className={styles.note}
            rows={3}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <p className={styles.private}>They won't be told who reported them.</p>
          <div className={dialogStyles.actions}>
            <Button variant="secondary" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
            <Button ref={sendRef} type="submit" loading={busy} loadingText="Sending…">
              Send report
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
