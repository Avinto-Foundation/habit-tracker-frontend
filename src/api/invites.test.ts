import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AARAV, makeFriendship } from '../test/friends'
import { CODE, makeInvite } from '../test/invites'
import { apiUrl, sampleInviteLink, server, testUser } from '../test/server'
import * as authApi from './auth'
import * as friendsApi from './friends'

describe('invite link API calls', () => {
  it('getInviteLink() gets my link', async () => {
    expect(await friendsApi.getInviteLink()).toEqual(sampleInviteLink)
  })

  it('resetInviteLink() posts and returns the new link', async () => {
    const fresh = { ...sampleInviteLink, code: 'new-code' }
    let called = false
    server.use(
      http.post(apiUrl('/invite-link/reset/'), () => {
        called = true
        return HttpResponse.json(fresh)
      }),
    )

    expect(await friendsApi.resetInviteLink()).toEqual(fresh)
    expect(called).toBe(true)
  })

  it('getInvite() gets whose link it is', async () => {
    server.use(http.get(apiUrl(`/invites/${CODE}/`), () => HttpResponse.json(makeInvite())))

    expect(await friendsApi.getInvite(CODE)).toEqual(makeInvite())
  })

  it('acceptInvite() posts to accept and returns the friendship', async () => {
    const friendship = makeFriendship(4, AARAV, 'incoming', 'accepted')
    server.use(http.post(apiUrl(`/invites/${CODE}/accept/`), () => HttpResponse.json(friendship)))

    expect(await friendsApi.acceptInvite(CODE)).toEqual(friendship)
  })

  it('declineInvite() posts to decline', async () => {
    let called = false
    server.use(
      http.post(apiUrl(`/invites/${CODE}/decline/`), () => {
        called = true
        return new HttpResponse(null, { status: 204 })
      }),
    )

    await friendsApi.declineInvite(CODE)
    expect(called).toBe(true)
  })

  it('register() sends invite_code when given', async () => {
    let body: unknown
    server.use(
      http.post(apiUrl('/auth/register/'), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(testUser, { status: 201 })
      }),
    )

    await authApi.register({
      full_name: 'Nisha Rai',
      username: 'nisha',
      email: 'nisha@example.com',
      password: 'my-Strong-pass-1',
      password_confirm: 'my-Strong-pass-1',
      invite_code: CODE,
    })
    expect(body).toMatchObject({ invite_code: CODE })
  })

  it('loginWithGoogle() sends invite_code only when given', async () => {
    const bodies: Record<string, unknown>[] = []
    server.use(
      http.post(apiUrl('/auth/google/'), async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>)
        return HttpResponse.json({ access: 'a', refresh: 'r', user: testUser, created: true })
      }),
    )

    await authApi.loginWithGoogle('token', false, 'Asia/Kathmandu', CODE)
    await authApi.loginWithGoogle('token', false, 'Asia/Kathmandu')

    expect(bodies[0]).toMatchObject({ invite_code: CODE })
    expect(bodies[1]).not.toHaveProperty('invite_code')
  })
})
