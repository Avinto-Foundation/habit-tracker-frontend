import { Flag } from 'lucide-react'
import { useRef, useState } from 'react'
import ReportDialog from './ReportDialog'
import styles from './Reports.module.css'

export interface ReportButtonProps {
  /** Who or what to report. */
  target: { username: string } | { feed_item: number }
  /** The button's name for screen readers, e.g. "Report Aarav's check-in: Run". */
  label: string
  /** The dialog's question, e.g. "Report this check-in?". */
  title: string
}

/**
 * A small "Report" button (flag icon) that opens the report box and then says
 * "Thanks…" in its place (announced as a status message, and focused, so focus
 * isn't lost with the button).
 */
export default function ReportButton({ target, label, title }: ReportButtonProps) {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const thanksRef = useRef<HTMLSpanElement>(null)

  return (
    <>
      <span ref={thanksRef} role="status" tabIndex={-1} className={styles.thanks}>
        {done}
      </span>
      {!done && (
        <button type="button" className={styles.button} onClick={() => setOpen(true)}>
          <Flag size={14} aria-hidden="true" />
          <span aria-hidden="true">Report</span>
          <span className="sr-only">{label}</span>
        </button>
      )}
      {open && (
        <ReportDialog
          title={title}
          target={target}
          onCancel={() => setOpen(false)}
          onDone={(message) => {
            setOpen(false)
            setDone(message)
            // The button is gone now: put focus on the message instead.
            setTimeout(() => thanksRef.current?.focus())
          }}
        />
      )}
    </>
  )
}
