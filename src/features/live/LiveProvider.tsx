import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { getWsTicket, liveSocketUrl } from '../../api/live'
import { LiveConnection } from './liveConnection'
import { LiveContext, type LiveContextValue, type LiveListener } from './liveContext'
import NudgeToasts from './NudgeToasts'

export interface LiveProviderProps {
  /** Connect only while logged in. */
  enabled: boolean
  children: ReactNode
}

/**
 * Keeps one live connection (WebSocket) open while logged in and passes what the
 * server pushes to whoever listens (`useLiveEvent`). Logging out closes it.
 * Also shows a short message when someone nudges you (NudgeToasts).
 */
export default function LiveProvider({ enabled, children }: LiveProviderProps) {
  const listeners = useRef(new Set<LiveListener>())

  useEffect(() => {
    if (!enabled) return
    const connection = new LiveConnection({
      getTicket: getWsTicket,
      makeUrl: (ticket) => liveSocketUrl(ticket),
      onEvent: (event) => {
        for (const listener of [...listeners.current]) listener(event)
      },
    })
    connection.start()
    return () => connection.stop()
  }, [enabled])

  const value = useMemo<LiveContextValue>(
    () => ({
      subscribe(listener) {
        listeners.current.add(listener)
        return () => {
          listeners.current.delete(listener)
        }
      },
    }),
    [],
  )

  return (
    <LiveContext value={value}>
      {children}
      {enabled && <NudgeToasts />}
    </LiveContext>
  )
}
