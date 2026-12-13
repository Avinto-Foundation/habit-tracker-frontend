import { isAxiosError } from 'axios'
import { useEffect, useId, useState } from 'react'
import { parseApiError } from '../../api/errors'
import { getPushPublicKey } from '../../api/push'
import Alert from '../../components/Alert'
import Checkbox from '../../components/Checkbox'
import LoadingScreen from '../../components/LoadingScreen'
import styles from '../profile/Profile.module.css'
import {
  browserSupportsPush,
  currentSubscription,
  notificationPermission,
  PushPermissionError,
  resavePush,
  turnOffPush,
  turnOnPush,
} from './browserPush'

type View =
  | { status: 'loading' }
  | { status: 'unsupported' }
  | { status: 'serverOff' }
  | { status: 'error'; message: string }
  | { status: 'ready'; publicKey: string; on: boolean; blocked: boolean }

const BLOCKED_MESSAGE =
  "Notifications are blocked for HabitSquad in this browser. To get them, allow notifications in the browser's site settings (the icon next to the address), then reload this page."

function problemMessage(error: unknown): string {
  if (isAxiosError(error)) return parseApiError(error).message ?? ''
  return "This browser couldn't turn notifications on or off. Please try again."
}

/**
 * Profile → "Notifications on this device": browser push, turned on per device by
 * the person (we never ask for permission on our own). Covers friend requests,
 * squad invites, reactions, nudges and the daily reminder.
 *
 * Accessibility: a real checkbox with a description; it changes straight away and
 * the result is announced in a status region; problems are shown in an alert; when
 * the browser blocks notifications we explain how to allow them instead.
 */
export default function PushSettings() {
  const [view, setView] = useState<View>({ status: 'loading' })
  const [working, setWorking] = useState(false)
  const [done, setDone] = useState('')
  const [problem, setProblem] = useState('')
  const hintId = useId()

  useEffect(() => {
    let ignore = false
    async function load() {
      if (!browserSupportsPush()) return setView({ status: 'unsupported' })
      const server = await getPushPublicKey()
      if (ignore) return
      if (!server.enabled || !server.public_key) return setView({ status: 'serverOff' })
      const permission = notificationPermission()
      const subscription = await currentSubscription()
      if (ignore) return
      const on = Boolean(subscription) && permission === 'granted'
      if (subscription && on) void resavePush(subscription)
      setView({
        status: 'ready',
        publicKey: server.public_key,
        on,
        blocked: permission === 'denied',
      })
    }
    load().catch((error: unknown) => {
      if (!ignore) setView({ status: 'error', message: problemMessage(error) })
    })
    return () => {
      ignore = true
    }
  }, [])

  if (view.status === 'loading') return <LoadingScreen label="Checking notifications…" />
  if (view.status === 'error') return <Alert>{view.message}</Alert>
  if (view.status === 'unsupported') {
    return (
      <p className={styles.sectionHint}>
        This browser can&apos;t show notifications from websites. Try Chrome, Edge or Firefox.
      </p>
    )
  }
  if (view.status === 'serverOff') {
    return (
      <p className={styles.sectionHint}>
        Notifications aren&apos;t switched on for HabitSquad yet.
      </p>
    )
  }

  const ready = view
  async function toggle(turnOn: boolean) {
    setWorking(true)
    setDone('')
    setProblem('')
    try {
      if (turnOn) await turnOnPush(ready.publicKey)
      else await turnOffPush()
      setView({ ...ready, on: turnOn })
      setDone(
        turnOn ? 'Notifications are on for this device.' : 'Notifications are off for this device.',
      )
    } catch (error) {
      if (error instanceof PushPermissionError && error.permission === 'denied') {
        setView({ ...ready, on: false, blocked: true })
      } else if (error instanceof PushPermissionError) {
        setProblem("You didn't allow notifications, so they're still off.")
      } else {
        setProblem(problemMessage(error))
      }
    }
    setWorking(false)
  }

  if (view.blocked) return <Alert>{BLOCKED_MESSAGE}</Alert>

  return (
    <div>
      {problem && <Alert>{problem}</Alert>}
      <Checkbox
        label="Show notifications on this device"
        checked={view.on}
        disabled={working}
        aria-describedby={hintId}
        onChange={(event) => void toggle(event.target.checked)}
      />
      <p id={hintId} className={styles.sectionHint}>
        Friend requests, squad invites, reactions, nudges and your daily reminder, even when
        HabitSquad isn&apos;t open. Turn it on separately on each device.
      </p>
      <p role="status" className={styles.sectionHint}>
        {working ? 'Saving…' : done}
      </p>
    </div>
  )
}
