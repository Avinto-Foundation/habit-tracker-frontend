import { Check, Hand } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { parseApiError } from '../../api/errors'
import { sendNudge } from '../../api/nudges'
import type { NudgeMessage, UserCard } from '../../api/types'
import Button from '../../components/Button'
import styles from './Nudges.module.css'
import { NUDGE_MESSAGES, firstNameOf } from './nudgeText'

export interface NudgeButtonProps {
  person: UserCard
  /** From the API: friend or squad mate, not nudged yet today, something left to do. */
  canNudge: boolean
  /** From the API: I already nudged them today. */
  nudgedToday: boolean
}

type Phase = 'closed' | 'choosing' | 'sending' | 'sent'

/**
 * "Nudge" for a friend or squad mate who still has something to do today. It opens
 * the three messages ("Keep going!" …); choosing one sends it. Afterwards it shows
 * "Nudged today". Nothing is shown when there's nothing to nudge about.
 *
 * Accessibility: the Nudge button says whether the messages are open
 * (`aria-expanded`) and names the person for screen readers; opening moves focus
 * to the first message; Escape or Cancel closes and returns focus to Nudge; after
 * sending, focus moves to "Nudged today" and the result is announced.
 */
export default function NudgeButton({ person, canNudge, nudgedToday }: NudgeButtonProps) {
  const [phase, setPhase] = useState<Phase>('closed')
  const [sentText, setSentText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const firstChoiceRef = useRef<HTMLButtonElement>(null)
  const doneRef = useRef<HTMLSpanElement>(null)
  const groupId = useId()
  const name = firstNameOf(person)

  if (phase !== 'sent' && !nudgedToday && !canNudge && !error) return null

  function open() {
    setError(null)
    setPhase('choosing')
    setTimeout(() => firstChoiceRef.current?.focus())
  }

  function close() {
    setPhase('closed')
    setTimeout(() => toggleRef.current?.focus())
  }

  async function send(message: NudgeMessage, text: string) {
    setPhase('sending')
    setError(null)
    try {
      await sendNudge(person.username, message)
      setSentText(`Nudge sent to ${name}: “${text}”`)
      setPhase('sent')
      setTimeout(() => doneRef.current?.focus())
    } catch (err) {
      const { message: general, fields } = parseApiError(err)
      setError(fields.username ?? general ?? fields.message ?? null)
      setPhase('closed')
      setTimeout(() => toggleRef.current?.focus())
    }
  }

  if (phase === 'sent' || nudgedToday) {
    return (
      <div className={styles.box}>
        <span ref={doneRef} tabIndex={-1} className={styles.done}>
          <Check size={16} aria-hidden="true" /> Nudged today
          <span className="sr-only"> ({person.full_name})</span>
        </span>
        <p role="status" className={styles.status}>
          {sentText}
        </p>
      </div>
    )
  }

  const choosing = phase === 'choosing' || phase === 'sending'

  return (
    <div
      className={styles.box}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && phase === 'choosing') {
          event.stopPropagation()
          close()
        }
      }}
    >
      {canNudge && (
        <Button
          ref={toggleRef}
          variant="secondary"
          aria-expanded={choosing}
          aria-controls={choosing ? groupId : undefined}
          onClick={() => (choosing ? close() : open())}
          disabled={phase === 'sending'}
        >
          <Hand size={16} aria-hidden="true" /> Nudge
          <span className="sr-only"> {person.full_name}</span>
        </Button>
      )}
      {choosing && (
        <div
          id={groupId}
          role="group"
          aria-label={`Send ${name} a nudge`}
          className={styles.choices}
        >
          {NUDGE_MESSAGES.map(({ message, text }, index) => (
            <Button
              key={message}
              ref={index === 0 ? firstChoiceRef : undefined}
              variant="secondary"
              className={styles.choice}
              onClick={() => void send(message, text)}
              disabled={phase === 'sending'}
            >
              {text}
            </Button>
          ))}
          <Button
            variant="secondary"
            className={styles.choice}
            onClick={close}
            disabled={phase === 'sending'}
          >
            Cancel
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  )
}
