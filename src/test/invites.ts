import { http, HttpResponse } from 'msw'
import type { Invite, UserCard } from '../api/types'
import { AARAV } from './friends'
import { apiUrl, server } from './server'

export const CODE = 'k3J9xQ2mZr8T'

/** An invite link as GET /invites/<code>/ returns it. Not logged in by default. */
export function makeInvite(
  status: Invite['friendship_status'] = null,
  inviter: UserCard = AARAV,
  friendshipId: number | null = null,
): Invite {
  return { inviter, friendship_status: status, friendship_id: friendshipId }
}

/**
 * Fake GET /invites/<code>/. `'not_found'` answers 404; a function is called on
 * every request (so the answer can change after an action).
 */
export function fakeInvite(invite: Invite | 'not_found' | (() => Invite), code = CODE) {
  server.use(
    http.get(apiUrl(`/invites/${code}/`), () => {
      if (invite === 'not_found') {
        return HttpResponse.json({ detail: 'Not found.' }, { status: 404 })
      }
      return HttpResponse.json(typeof invite === 'function' ? invite() : invite)
    }),
  )
}
