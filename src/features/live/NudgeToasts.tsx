import { X } from 'lucide-react'
import { useState } from 'react'
import type { Nudge } from '../../api/types'
import { useLiveEvent } from '../../hooks/useLiveEvent'
import styles from './Live.module.css'

/** At most this many messages at once (the newest). */
const MAX = 3

/**
 * "Aarav Shrestha nudged you: “Keep going!”", shown in a corner of any page when a
 * nudge arrives, until closed.
 *
 * Accessibility: the messages are in a polite live region, so screen readers read
 * them out without interrupting; focus is never moved; they stay until closed
 * (no time limit to read them), and each close button names the message.
 */
export default function NudgeToasts() {
  const [nudges, setNudges] = useState<Nudge[]>([])

  useLiveEvent('nudge.received', (nudge) => {
    setNudges((current) => [nudge, ...current.filter((n) => n.id !== nudge.id)].slice(0, MAX))
  })

  const close = (id: number) => setNudges((current) => current.filter((n) => n.id !== id))

  return (
    <div className={styles.toasts} aria-live="polite">
      {nudges.map((nudge) => (
        <div key={nudge.id} className={styles.toast}>
          <span aria-hidden="true">👋</span>
          <p>
            <strong>{nudge.sender.full_name}</strong> nudged you: “{nudge.message_text}”
          </p>
          <button
            type="button"
            className={styles.close}
            onClick={() => close(nudge.id)}
            aria-label={`Close: ${nudge.sender.full_name} nudged you`}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  )
}
