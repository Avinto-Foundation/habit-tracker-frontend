import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { MySquadInvite } from '../api/types'
import { expectNoAxeViolations } from '../test/axe'
import { pushLive, waitForLive, watchLive } from '../test/live'
import { fakeNotifications, makeNotification } from '../test/notifications'
import { renderApp } from '../test/renderApp'
import { apiUrl, server } from '../test/server'
import { startLoggedIn } from '../test/session'
import {
  fakeSquad,
  fakeSquadLists,
  makeMyInvite,
  makeSquad,
  makeSquadSummary,
} from '../test/squads'

async function openSquads() {
  startLoggedIn()
  const view = renderApp('/squads')
  await screen.findByRole('heading', { name: /^Squads you're in/ })
  return view
}

describe('SquadsPage', () => {
  it('lists my squads with member count and my role', async () => {
    fakeSquadLists([
      makeSquadSummary(),
      makeSquadSummary({
        id: 6,
        name: 'Bookworms',
        icon: '📚',
        description: '',
        member_count: 1,
        my_role: 'member',
      }),
    ])
    await openSquads()

    expect(document.title).toBe('Your squads | HabitSquad')
    expect(screen.getByRole('heading', { level: 1, name: 'Your squads' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: "Squads you're in (2)" })).toBeInTheDocument()
    const [runners, books] = screen.getAllByRole('listitem')
    expect(within(runners).getByRole('link', { name: 'Morning runners' })).toHaveAttribute(
      'href',
      '/squads/5',
    )
    expect(runners).toHaveTextContent('2 members · You own it')
    expect(runners).toHaveTextContent('5 km before 8')
    expect(books).toHaveTextContent('1 member')
    expect(books).not.toHaveTextContent('You own it')
  })

  it('has a "Squads" link in the header and a "New squad" button', async () => {
    fakeSquadLists()
    await openSquads()

    const nav = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(nav.getByRole('link', { name: 'Squads' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'New squad' })).toHaveAttribute('href', '/squads/new')
  })

  it('shows a friendly empty state and no invites section', async () => {
    fakeSquadLists()
    await openSquads()

    expect(screen.getByText('No squads yet')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Invites for you/ })).not.toBeInTheDocument()
  })

  it('shows invites for me', async () => {
    fakeSquadLists([], [makeMyInvite(3)])
    await openSquads()

    const invites = within(screen.getByRole('region', { name: 'Invites for you (1)' }))
    expect(invites.getByText('Bookworms')).toBeInTheDocument()
    expect(invites.getByText(/Aarav Shrestha invited you · 3 members/)).toBeInTheDocument()
    expect(invites.getByRole('button', { name: 'Accept (Bookworms)' })).toBeInTheDocument()
    expect(invites.getByRole('button', { name: 'Decline (Bookworms)' })).toBeInTheDocument()
  })

  it('"Accept" joins and opens the squad', async () => {
    fakeSquadLists([], [makeMyInvite(3)])
    const joined = makeSquad({ id: 9, name: 'Bookworms', my_role: 'member' })
    server.use(http.post(apiUrl('/squads/invites/3/accept/'), () => HttpResponse.json(joined)))
    fakeSquad(joined)
    await openSquads()

    await userEvent.click(screen.getByRole('button', { name: 'Accept (Bookworms)' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Bookworms' })).toBeInTheDocument()
    expect(screen.getByText('You joined “Bookworms”.')).toBeInTheDocument()
  })

  it('"Decline" removes the invite and says so', async () => {
    let invites: MySquadInvite[] = [makeMyInvite(3)]
    fakeSquadLists([], () => invites)
    let declined = false
    server.use(
      http.post(apiUrl('/squads/invites/3/decline/'), () => {
        declined = true
        invites = []
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await openSquads()

    await userEvent.click(screen.getByRole('button', { name: 'Decline (Bookworms)' }))

    expect(await screen.findByText('Invite to “Bookworms” declined.')).toBeInTheDocument()
    expect(declined).toBe(true)
    expect(screen.queryByRole('heading', { name: /Invites for you/ })).not.toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: "Squads you're in (0)" })).toHaveFocus(),
    )
  })

  it('explains when an invite was cancelled meanwhile', async () => {
    let invites: MySquadInvite[] = [makeMyInvite(3)]
    fakeSquadLists([], () => invites)
    server.use(
      http.post(apiUrl('/squads/invites/3/accept/'), () => {
        invites = []
        return HttpResponse.json({ detail: 'Not found.' }, { status: 404 })
      }),
    )
    await openSquads()

    await userEvent.click(screen.getByRole('button', { name: 'Accept (Bookworms)' }))

    expect(
      await screen.findByText('That invite no longer exists. The page has been updated.'),
    ).toBeInTheDocument()
  })

  it('shows an error if the lists cannot be loaded', async () => {
    server.use(http.get(apiUrl('/squads/'), () => HttpResponse.error()))
    server.use(http.get(apiUrl('/squads/invites/'), () => HttpResponse.json([])))
    startLoggedIn()
    renderApp('/squads')

    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('has no accessibility problems', async () => {
    fakeSquadLists([makeSquadSummary()], [makeMyInvite(3)])
    const { container } = await openSquads()

    await expectNoAxeViolations(container)
  })
})

describe('SquadsPage, staying up to date', () => {
  it('shows an invite that arrives while the page is open, and drops a withdrawn one', async () => {
    let invites: MySquadInvite[] = []
    fakeSquadLists([], () => invites)
    const live = watchLive()
    await openSquads()
    await waitForLive(live)
    expect(screen.queryByRole('heading', { name: /^Invites for you/ })).not.toBeInTheDocument()

    invites = [makeMyInvite(1)]
    await pushLive({
      type: 'notification.created',
      data: makeNotification(2, { type: 'squad_invite' }),
    })
    expect(await screen.findByRole('heading', { name: 'Invites for you (1)' })).toBeInTheDocument()

    invites = []
    await pushLive({ type: 'notification.deleted', data: { id: 2, read: false } })
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: /^Invites for you/ })).not.toBeInTheDocument(),
    )
  })

  it('loads again when its notification is opened while already on the page', async () => {
    let invites: MySquadInvite[] = []
    fakeSquadLists([], () => invites)
    fakeNotifications([makeNotification(2, { type: 'squad_invite' })])
    const user = userEvent.setup()
    await openSquads()

    invites = [makeMyInvite(1)]
    await user.click(screen.getByRole('button', { name: /^Notifications/ }))
    await user.click(await screen.findByRole('link', { name: /invited you/ }))

    expect(await screen.findByRole('heading', { name: 'Invites for you (1)' })).toBeInTheDocument()
  })
})
