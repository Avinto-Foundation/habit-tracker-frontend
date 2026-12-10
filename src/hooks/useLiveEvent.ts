import { useContext, useEffect, useRef } from 'react'
import type { LiveEventData, LiveEventType } from '../api/types'
import { LiveContext } from '../features/live/liveContext'

/**
 * Run `handler` whenever the server pushes a live event of this type.
 *
 * @example
 * useLiveEvent('nudge.received', (nudge) => setNudges((list) => [nudge, ...list]))
 */
export function useLiveEvent<T extends LiveEventType>(
  type: T,
  handler: (data: LiveEventData<T>) => void,
): void {
  const { subscribe } = useContext(LiveContext)
  // Always call the latest handler, without listening again on every render.
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  })

  useEffect(
    () =>
      subscribe((event) => {
        if (event.type === type) latest.current(event.data as LiveEventData<T>)
      }),
    [subscribe, type],
  )
}
