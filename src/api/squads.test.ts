import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AARAV } from '../test/friends'
import { apiUrl, server } from '../test/server'
import { makeMyInvite, makePendingInvite, makeSquad, makeSquadSummary } from '../test/squads'
import * as squadsApi from './squads'

describe('squads API calls', () => {
  it('listSquads() and listMySquadInvites() get the lists', async () => {
    server.use(
      http.get(apiUrl('/squads/'), () => HttpResponse.json([makeSquadSummary()])),
      http.get(apiUrl('/squads/invites/'), () => HttpResponse.json([makeMyInvite(1)])),
    )

    expect(await squadsApi.listSquads()).toEqual([makeSquadSummary()])
    expect(await squadsApi.listMySquadInvites()).toEqual([makeMyInvite(1)])
  })

  it('createSquad() posts the details', async () => {
    let sent: unknown
    server.use(
      http.post(apiUrl('/squads/'), async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(makeSquad(), { status: 201 })
      }),
    )

    const squad = await squadsApi.createSquad({ name: 'Runners', icon: '🏃', description: '' })

    expect(sent).toEqual({ name: 'Runners', icon: '🏃', description: '' })
    expect(squad.id).toBe(5)
  })

  it('getSquad() and updateSquad() use the squad id', async () => {
    let patched: unknown
    server.use(
      http.get(apiUrl('/squads/5/'), () => HttpResponse.json(makeSquad())),
      http.patch(apiUrl('/squads/5/'), async ({ request }) => {
        patched = await request.json()
        return HttpResponse.json(makeSquad({ name: 'Early birds' }))
      }),
    )

    expect((await squadsApi.getSquad(5)).name).toBe('Morning runners')
    expect((await squadsApi.updateSquad(5, { name: 'Early birds' })).name).toBe('Early birds')
    expect(patched).toEqual({ name: 'Early birds' })
  })

  it('inviteToSquad() posts the username', async () => {
    let sent: unknown
    server.use(
      http.post(apiUrl('/squads/5/invites/'), async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(makePendingInvite(3, AARAV), { status: 201 })
      }),
    )

    expect((await squadsApi.inviteToSquad(5, 'aarav')).id).toBe(3)
    expect(sent).toEqual({ username: 'aarav' })
  })

  it('acceptSquadInvite() returns the squad', async () => {
    server.use(http.post(apiUrl('/squads/invites/3/accept/'), () => HttpResponse.json(makeSquad())))

    expect((await squadsApi.acceptSquadInvite(3)).id).toBe(5)
  })

  it.each([
    ['deleteSquad', 'delete', '/squads/5/', [5]],
    ['leaveSquad', 'post', '/squads/5/leave/', [5]],
    ['removeSquadMember', 'delete', '/squads/5/members/aarav/', [5, 'aarav']],
    ['cancelSquadInvite', 'delete', '/squads/5/invites/3/', [5, 3]],
    ['declineSquadInvite', 'post', '/squads/invites/3/decline/', [3]],
  ] as const)('%s() calls %s %s', async (name, method, path, args) => {
    let called = false
    server.use(
      http[method](apiUrl(path), () => {
        called = true
        return new HttpResponse(null, { status: 204 })
      }),
    )

    await (squadsApi[name] as (...a: unknown[]) => Promise<void>)(...args)

    expect(called).toBe(true)
  })
})
