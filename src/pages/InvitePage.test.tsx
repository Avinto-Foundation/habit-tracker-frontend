import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { Invite } from '../api/types'
import { expectNoAxeViolations } from '../test/axe'
import { AARAV, fakeProfile, makeFriendship, makeProfile } from '../test/friends'
import { CODE, fakeInvite, makeInvite } from '../test/invites'
import { renderApp } from '../test/renderApp'
import { apiUrl, server, testUser } from '../test/server'
import { fakeLoginOk, startLoggedIn } from '../test/session'

const URL = `/invite/${CODE}`

async function openInvite({ loggedIn = true } = {}) {
  if (loggedIn) startLoggedIn()
  const view = renderApp(URL)
  await screen.findByRole('heading', { level: 1 })
  return view
}

describe('InvitePage, not logged in', () => {
  it('says who invited you, with Create account and Log in', async () => {
    fakeInvite(makeInvite())
    await openInvite({ loggedIn: false })

    expect(
      screen.getByRole('heading', { level: 1, name: 'Aarav Shrestha invited you to HabitSquad' }),
    ).toBeInTheDocument()
    expect(document.title).toBe('Aarav Shrestha invited you to HabitSquad | HabitSquad')
    expect(screen.getByText('@aarav')).toBeInTheDocument()
    expect(screen.getByText('Running every morning')).toBeInTheDocument()
    expect(screen.getByText(/you'll get a friend request from Aarav/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute(
      'href',
      `/signup?invite=${CODE}`,
    )
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Log in' })).toHaveAttribute(
      'href',
      '/login',
    )
  })

  it('"Log in" comes back to the invite afterwards', async () => {
    // Like the backend: with a login token the answer says how we relate.
    server.use(
      http.get(apiUrl(`/invites/${CODE}/`), ({ request }) =>
        HttpResponse.json(makeInvite(request.headers.get('Authorization') ? 'none' : null)),
      ),
    )
    fakeLoginOk()
    await openInvite({ loggedIn: false })

    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Log in' }))
    await userEvent.type(await screen.findByLabelText('Email'), testUser.email)
    await userEvent.type(screen.getByLabelText('Password'), 'my-Strong-pass-1')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(
      await screen.findByRole('heading', { name: 'Aarav Shrestha invited you to be friends' }),
    ).toBeInTheDocument()
  })

  it('explains when the link no longer works', async () => {
    fakeInvite('not_found')
    await openInvite({ loggedIn: false })

    expect(
      screen.getByRole('heading', { level: 1, name: "This invite link doesn't work" }),
    ).toBeInTheDocument()
    expect(
      screen.getByText("This invite link doesn't work any more. Ask your friend for a new one."),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/signup',
    )
  })

  it('has no accessibility problems', async () => {
    fakeInvite(makeInvite())
    const { container } = await openInvite({ loggedIn: false })

    await expectNoAxeViolations(container)
  })
})

describe('InvitePage, logged in', () => {
  it.each([
    ['none', null],
    ['request_received', 7],
    ['request_sent', 8],
  ] as const)('offers Accept and Decline when the status is %s', async (status, id) => {
    fakeInvite(makeInvite(status, AARAV, id))
    await openInvite()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Aarav Shrestha invited you to be friends' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Accept (Aarav Shrestha)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Decline (Aarav Shrestha)' })).toBeInTheDocument()
  })

  it('"Accept" makes you friends and opens their profile', async () => {
    fakeInvite(makeInvite('request_received', AARAV, 7))
    let accepted = false
    server.use(
      http.post(apiUrl(`/invites/${CODE}/accept/`), () => {
        accepted = true
        return HttpResponse.json(makeFriendship(7, AARAV, 'incoming', 'accepted'))
      }),
    )
    fakeProfile(makeProfile(AARAV, { friendship_status: 'friends', friendship_id: 7 }))
    await openInvite()

    await userEvent.click(screen.getByRole('button', { name: 'Accept (Aarav Shrestha)' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Aarav Shrestha' }),
    ).toBeInTheDocument()
    expect(screen.getByText('You and Aarav Shrestha are now friends.')).toBeInTheDocument()
    expect(accepted).toBe(true)
  })

  it('"Decline" says the inviter won\'t be told and moves focus to the heading', async () => {
    fakeInvite(makeInvite('request_received', AARAV, 7))
    let declined = false
    server.use(
      http.post(apiUrl(`/invites/${CODE}/decline/`), () => {
        declined = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await openInvite()

    await userEvent.click(screen.getByRole('button', { name: 'Decline (Aarav Shrestha)' }))

    const heading = await screen.findByRole('heading', { level: 1, name: 'Invite declined' })
    expect(screen.getByText("Aarav Shrestha won't be told.")).toBeInTheDocument()
    expect(declined).toBe(true)
    await waitFor(() => expect(heading).toHaveFocus())
  })

  it('shows the "doesn\'t work" page if the link stopped working meanwhile', async () => {
    let invite: Invite | 'not_found' = makeInvite('none')
    server.use(
      http.get(apiUrl(`/invites/${CODE}/`), () =>
        invite === 'not_found'
          ? HttpResponse.json({ detail: 'Not found.' }, { status: 404 })
          : HttpResponse.json(invite),
      ),
      http.post(apiUrl(`/invites/${CODE}/accept/`), () => {
        invite = 'not_found'
        return HttpResponse.json({ detail: 'Not found.' }, { status: 404 })
      }),
    )
    await openInvite()

    await userEvent.click(screen.getByRole('button', { name: 'Accept (Aarav Shrestha)' }))

    expect(
      await screen.findByRole('heading', { name: "This invite link doesn't work" }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Today' })).toHaveAttribute('href', '/')
  })

  it('shows other errors and keeps the buttons', async () => {
    fakeInvite(makeInvite('none'))
    server.use(
      http.post(apiUrl(`/invites/${CODE}/accept/`), () =>
        HttpResponse.json({ detail: 'Something went wrong.' }, { status: 500 }),
      ),
    )
    await openInvite()

    await userEvent.click(screen.getByRole('button', { name: 'Accept (Aarav Shrestha)' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Accept (Aarav Shrestha)' })).toBeEnabled()
  })

  it('says when you are already friends', async () => {
    fakeInvite(makeInvite('friends', AARAV, 7))
    await openInvite()

    expect(
      screen.getByRole('heading', { level: 1, name: "You're already friends with Aarav Shrestha" }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See their profile' })).toHaveAttribute(
      'href',
      '/people/aarav',
    )
    expect(screen.queryByRole('button', { name: /Accept/ })).not.toBeInTheDocument()
  })

  it('says when it is your own link', async () => {
    fakeInvite(makeInvite('self', { ...AARAV, username: 'sam', full_name: 'Sam Adhikari' }))
    await openInvite()

    expect(
      screen.getByRole('heading', { level: 1, name: 'This is your invite link' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Friends' })).toHaveAttribute('href', '/friends')
    expect(screen.queryByRole('button', { name: /Accept/ })).not.toBeInTheDocument()
  })

  it('has no accessibility problems', async () => {
    fakeInvite(makeInvite('none'))
    const { container } = await openInvite()

    await expectNoAxeViolations(container)
  })
})
