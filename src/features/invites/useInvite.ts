import { isAxiosError } from 'axios'
import { useEffect, useState } from 'react'
import { parseApiError } from '../../api/errors'
import { getInvite } from '../../api/friends'
import type { Invite } from '../../api/types'

export type InviteState =
  | { status: 'loading' }
  | { status: 'ready'; invite: Invite }
  | { status: 'not_found' } // unknown code, or an old one
  | { status: 'error'; message: string }

/** Shown when a link doesn't work (same words as the backend's 404). */
export const INVITE_GONE = "This invite link doesn't work any more. Ask your friend for a new one."

/**
 * Load an invite link (whose link it is, and how I relate to them).
 *
 * `key` should change whenever the answer may be different, e.g. after logging
 * in or after Accept / Decline; the invite is then loaded again. Pass `enabled:
 * false` to wait (e.g. until we know whether the user is logged in).
 */
export function useInvite(code: string | null, key = '', enabled = true): InviteState | null {
  const [loaded, setLoaded] = useState<{ id: string; state: InviteState } | null>(null)
  const id = `${code}|${key}`

  useEffect(() => {
    if (!code || !enabled) return
    let ignore = false
    getInvite(code)
      .then((invite) => !ignore && setLoaded({ id, state: { status: 'ready', invite } }))
      .catch((err: unknown) => {
        if (ignore) return
        const state: InviteState =
          isAxiosError(err) && err.response?.status === 404
            ? { status: 'not_found' }
            : { status: 'error', message: parseApiError(err).message ?? '' }
        setLoaded({ id, state })
      })
    return () => {
      ignore = true
    }
  }, [code, enabled, id])

  if (!code) return null
  // A new key shows "loading" until its answer arrives (never an old answer).
  return loaded?.id === id ? loaded.state : { status: 'loading' }
}
