import { useEffect, useId, useState, type FormEvent } from 'react'
import { parseApiError } from '../../api/errors'
import { getReminderSettings, updateReminderSettings } from '../../api/reminders'
import type { ReminderSettings } from '../../api/types'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Checkbox from '../../components/Checkbox'
import fieldStyles from '../../components/Field.module.css'
import LoadingScreen from '../../components/LoadingScreen'
import { useAuth } from '../../hooks/useAuth'
import { zoneLabel } from '../onboarding/timezones'
import { REMINDER_TIMES, timeLabel } from './reminderTimes'

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; saved: ReminderSettings }

/**
 * "Reminders" on the Profile page: a daily reminder (email, plus push on devices
 * with notifications on), on or off, at a chosen time
 * (in the user's own time zone). It's only sent when there are habits left to do.
 *
 * Accessibility: a real checkbox and a native `<select>` (type a number to jump),
 * both labelled; the time is disabled while reminders are off; "Saved" and errors
 * are shown in alerts that screen readers announce.
 */
export default function ReminderSettingsForm() {
  const { user } = useAuth()
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [enabled, setEnabled] = useState(true)
  const [time, setTime] = useState('20:00')
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const timeId = useId()

  useEffect(() => {
    let ignore = false
    getReminderSettings()
      .then((saved) => {
        if (ignore) return
        setEnabled(saved.enabled)
        setTime(saved.time)
        setState({ status: 'ready', saved })
      })
      .catch((error: unknown) => {
        if (!ignore) {
          setState({ status: 'error', message: parseApiError(error).message ?? '' })
        }
      })
    return () => {
      ignore = true
    }
  }, [])

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setResult(null)
    try {
      const saved = await updateReminderSettings({ enabled, time })
      setState({ status: 'ready', saved })
      setResult({
        ok: true,
        message: saved.enabled
          ? `Saved. We'll remind you at ${timeLabel(saved.time)} if you still have habits to do.`
          : "Saved. You won't get daily reminders.",
      })
    } catch (error) {
      const { fields, message } = parseApiError(error)
      setResult({ ok: false, message: fields.time ?? message ?? '' })
    }
    setSaving(false)
  }

  if (state.status === 'loading') return <LoadingScreen label="Loading your reminders…" />
  if (state.status === 'error') return <Alert>{state.message}</Alert>

  const zone = user ? zoneLabel(user.timezone) : 'your time zone'

  return (
    <form onSubmit={(event) => void save(event)} noValidate>
      {result && <Alert variant={result.ok ? 'success' : 'error'}>{result.message}</Alert>}

      <Checkbox
        label="Remind me every day"
        checked={enabled}
        onChange={(event) => setEnabled(event.target.checked)}
      />

      <div className={fieldStyles.field}>
        <label htmlFor={timeId} className={fieldStyles.label}>
          Time
        </label>
        <select
          id={timeId}
          className={fieldStyles.select}
          value={time}
          disabled={!enabled}
          aria-describedby={`${timeId}-hint`}
          onChange={(event) => setTime(event.target.value)}
        >
          {REMINDER_TIMES.map((value) => (
            <option key={value} value={value}>
              {timeLabel(value)}
            </option>
          ))}
        </select>
        <p id={`${timeId}-hint`} className={fieldStyles.hint}>
          In your time zone ({zone}). By email, and as a notification on devices where you turned
          them on. Only sent if you still have habits to do that day.
        </p>
      </div>

      <Button type="submit" loading={saving} loadingText="Saving…">
        Save reminders
      </Button>
    </form>
  )
}
