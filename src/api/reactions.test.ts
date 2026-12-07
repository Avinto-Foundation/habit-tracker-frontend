import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { NO_REACTIONS } from '../test/feed'
import { AARAV } from '../test/friends'
import { apiUrl, server } from '../test/server'
import { listReactions, removeReaction, setReaction } from './reactions'

describe('reaction API calls', () => {
  it('setReaction() sends the emoji and returns the new counts', async () => {
    let body: unknown = null
    const summary = { reactions: { ...NO_REACTIONS, fire: 1 }, my_reaction: 'fire' }
    server.use(
      http.put(apiUrl('/feed/4/reaction/'), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(summary)
      }),
    )

    expect(await setReaction(4, 'fire')).toEqual(summary)
    expect(body).toEqual({ emoji: 'fire' })
  })

  it('removeReaction() deletes my reaction', async () => {
    let called = false
    server.use(
      http.delete(apiUrl('/feed/4/reaction/'), () => {
        called = true
        return new HttpResponse(null, { status: 204 })
      }),
    )

    await removeReaction(4)
    expect(called).toBe(true)
  })

  it('listReactions() gets who reacted', async () => {
    const list = [{ user: AARAV, emoji: 'heart', updated_at: '2026-12-07T08:00:00Z' }]
    server.use(http.get(apiUrl('/feed/4/reactions/'), () => HttpResponse.json(list)))

    expect(await listReactions(4)).toEqual(list)
  })
})
