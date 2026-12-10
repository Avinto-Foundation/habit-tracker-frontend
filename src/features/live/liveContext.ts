import { createContext } from 'react'
import type { LiveEvent } from '../../api/types'

export type LiveListener = (event: LiveEvent) => void

export interface LiveContextValue {
  /** Listen to every live event. Returns a function that stops listening. */
  subscribe: (listener: LiveListener) => () => void
}

/** Outside a LiveProvider (e.g. a component tested on its own) nothing ever arrives. */
export const LiveContext = createContext<LiveContextValue>({ subscribe: () => () => {} })
