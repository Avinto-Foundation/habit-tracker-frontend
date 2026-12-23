import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { SquadDetail } from '../api/types'
import { expectNoAxeViolations } from '../test/axe'
import { fakeFeed, makeFeedItems } from '../test/feed'
import { AARAV, makeFriendship, MAYA, NIRA } from '../test/friends'
import { renderApp } from '../test/renderApp'
import { apiUrl, server } from '../test/server'
import { startLoggedIn } from '../test/session'
import {
  fakeSquad,
  fakeSquadLists,
  makeMember,
  makePendingInvite,
  makeSquad,
  ME,
} from '../test/squads'

/** My friends (for the invite picker). */
function fakeFriends(...people: (typeof AARAV)[]) {
  server.use(
    http.get(apiUrl('/friends/'), () =>
      HttpResponse.json(people.map((p, i) => makeFriendship(i + 1, p, 'outgoing', 'accepted'))),
    ),
  )
}

async function openSquad(squad: SquadDetail | (() => SquadDetail) = makeSquad()) {
  fakeSquad(squad)
  startLoggedIn()
  const view = renderApp('/squads/5')
  const first = typeof squad === 'function' ? squad() : squad
  await screen.findByRole('heading', { level: 1, name: first.name })
  return view
}

/** The owner opens the invite form from "Invite friends" in the top card. */
async function openInvites() {
  const button = screen.getByRole('button', { name: 'Invite friends' })
  await userEvent.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'true')
}

function members() {
  return within(screen.getByRole('region', { name: /^Members/ }))
}

/** A squad owned by Aarav, where I'm a member. */
const AS_MEMBER = makeSquad({
  my_role: 'member',
  owner: AARAV,
  members: [makeMember(AARAV, 'owner'), makeMember(ME, 'member', [])],
})

describe('SquadPage', () => {
  // --- What everyone sees -----------------------------------------------------

  it('shows the squad, its members and their shared habits', async () => {
    fakeFriends()
    await openSquad()

    expect(document.title).toBe('Morning runners | HabitSquad')
    expect(screen.getByText('5 km before 8')).toBeInTheDocument()
    expect(screen.getByText('2 of 10 members · Owner: you')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to your squads' })).toHaveAttribute(
      'href',
      '/squads',
    )

    const me = within(members().getByRole('heading', { level: 3, name: /Sam Adhikari/ }))
    expect(me.getByText('Owner')).toBeInTheDocument()
    expect(me.getByText('(you)')).toBeInTheDocument()
    expect(members().getByText("You aren't sharing any habits.")).toBeInTheDocument()

    expect(members().getByRole('link', { name: 'Aarav Shrestha' })).toHaveAttribute(
      'href',
      '/people/aarav',
    )
    const habits = within(members().getByRole('list', { name: "Aarav Shrestha's habits" }))
    expect(habits.getByRole('heading', { level: 4, name: 'Run' })).toBeInTheDocument()
    expect(habits.getByText(/4 days/)).toBeInTheDocument()
    expect(habits.getByText('Done today')).toBeInTheDocument()
  })

  it('says when the squad does not exist or I am not in it', async () => {
    server.use(
      http.get(apiUrl('/squads/:id/'), () =>
        HttpResponse.json({ detail: 'Not found.' }, { status: 404 }),
      ),
    )
    startLoggedIn()
    renderApp('/squads/5')

    expect(await screen.findByRole('heading', { name: 'Squad not found' })).toBeInTheDocument()
  })

  it('a member sees no owner tools', async () => {
    await openSquad(AS_MEMBER)

    expect(screen.getByText('2 of 10 members · Owner: Aarav Shrestha')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit squad' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete squad' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Invite friends' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Invite friends' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Leave squad' })).toBeInTheDocument()
  })

  it('members see pending invites without a Cancel button', async () => {
    await openSquad({ ...AS_MEMBER, invites: [makePendingInvite(3, MAYA, AARAV)] })

    const invited = within(screen.getByRole('region', { name: 'Invited (1)' }))
    expect(invited.getByText('Maya Gurung')).toBeInTheDocument()
    expect(invited.getByText(/invited by Aarav Shrestha/)).toBeInTheDocument()
    expect(invited.queryByRole('button')).not.toBeInTheDocument()
  })

  // --- Inviting (owner) -----------------------------------------------------------

  it('opens and closes the invite form from the top card', async () => {
    fakeFriends(MAYA)
    await openSquad()
    const button = screen.getByRole('button', { name: 'Invite friends' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('heading', { name: 'Invite friends' })).not.toBeInTheDocument()

    await openInvites()
    expect(await screen.findByRole('combobox', { name: 'Friend' })).toBeInTheDocument()

    await userEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('combobox', { name: 'Friend' })).not.toBeInTheDocument()
  })

  it('offers only friends who are not in the squad or invited', async () => {
    fakeFriends(AARAV, MAYA, NIRA)
    await openSquad(makeSquad({ invites: [makePendingInvite(3, NIRA)] }))
    await openInvites()

    const picker = await screen.findByRole('combobox', { name: 'Friend' })
    const options = within(picker)
      .getAllByRole('option')
      .map((o) => o.textContent)
    expect(options).toEqual(['Choose a friend…', 'Maya Gurung (@maya)'])
    expect(screen.getByText(/7 of 10 places left/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Invite' })).toBeDisabled()
  })

  it('invites a friend', async () => {
    fakeFriends(AARAV, MAYA)
    let squad = makeSquad()
    let sent: unknown
    server.use(
      http.post(apiUrl('/squads/5/invites/'), async ({ request }) => {
        sent = await request.json()
        const invite = makePendingInvite(3, MAYA)
        squad = { ...squad, invites: [invite] }
        return HttpResponse.json(invite, { status: 201 })
      }),
    )
    await openSquad(() => squad)
    await openInvites()

    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Friend' }), 'maya')
    await userEvent.click(screen.getByRole('button', { name: 'Invite' }))

    expect(await screen.findByText('Invite sent to Maya Gurung.')).toBeInTheDocument()
    expect(sent).toEqual({ username: 'maya' })
    expect(screen.getByRole('heading', { name: 'Waiting for an answer (1)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel invite (Maya Gurung)' })).toBeInTheDocument()
  })

  it('shows the reason when an invite is refused', async () => {
    fakeFriends(MAYA)
    server.use(
      http.post(apiUrl('/squads/5/invites/'), () =>
        HttpResponse.json({ username: ['You can only invite friends.'] }, { status: 400 }),
      ),
    )
    await openSquad()
    await openInvites()

    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Friend' }), 'maya')
    await userEvent.click(screen.getByRole('button', { name: 'Invite' }))

    expect(await screen.findByText('You can only invite friends.')).toBeInTheDocument()
  })

  it('says when there is nobody to invite', async () => {
    fakeFriends()
    await openSquad()
    await openInvites()

    expect(
      await screen.findByText(/You can only invite friends, and you don't have any yet/),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Find people on the Friends page' })).toBeVisible()
  })

  it('says when all friends are in or invited', async () => {
    fakeFriends(AARAV)
    await openSquad()
    await openInvites()

    expect(
      await screen.findByText('All your friends are already in this squad or invited.'),
    ).toBeInTheDocument()
  })

  it('says when the squad is full (counting invites)', async () => {
    fakeFriends(MAYA)
    const people = Array.from({ length: 8 }, (_, i) => ({
      username: `user${i}`,
      full_name: `User ${i}`,
      bio: '',
      avatar: null,
    }))
    await openSquad(
      makeSquad({
        members: [makeMember(ME, 'owner', []), ...people.map((p) => makeMember(p))],
        invites: [makePendingInvite(3, AARAV)],
      }),
    )
    await openInvites()

    expect(screen.getByText(/This squad is full: 10 people/)).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Friend' })).not.toBeInTheDocument()
  })

  it('the owner can cancel an invite', async () => {
    fakeFriends(AARAV, MAYA)
    let squad = makeSquad({ invites: [makePendingInvite(3, MAYA)] })
    let cancelled = false
    server.use(
      http.delete(apiUrl('/squads/5/invites/3/'), () => {
        cancelled = true
        squad = { ...squad, invites: [] }
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await openSquad(() => squad)
    await openInvites()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel invite (Maya Gurung)' }))

    expect(await screen.findByText('Invite to Maya Gurung cancelled.')).toBeInTheDocument()
    expect(cancelled).toBe(true)
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Invite friends' })).toHaveFocus(),
    )
  })

  // --- Removing, leaving, deleting ------------------------------------------------------

  it('the owner removes a member after confirming', async () => {
    fakeFriends(AARAV)
    let squad = makeSquad()
    let removed = false
    server.use(
      http.delete(apiUrl('/squads/5/members/aarav/'), () => {
        removed = true
        squad = makeSquad({ members: [makeMember(ME, 'owner', [])] })
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await openSquad(() => squad)

    await userEvent.click(screen.getByRole('button', { name: 'Remove (Aarav Shrestha)' }))
    const dialog = within(
      screen.getByRole('alertdialog', { name: 'Remove Aarav Shrestha from “Morning runners”?' }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Remove' }))

    expect(
      await screen.findByText('Aarav Shrestha was removed from the squad.'),
    ).toBeInTheDocument()
    expect(removed).toBe(true)
    expect(screen.queryByRole('link', { name: 'Aarav Shrestha' })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Members (1)' })).toHaveFocus())
  })

  it('the owner cannot remove themselves', async () => {
    fakeFriends()
    await openSquad()

    expect(screen.queryByRole('button', { name: 'Remove (Sam Adhikari)' })).not.toBeInTheDocument()
  })

  it.each([
    ['owner with others', makeSquad(), 'Aarav Shrestha will become the owner.'],
    [
      'only member',
      makeSquad({ members: [makeMember(ME, 'owner', [])] }),
      "You're the only member, so “Morning runners” will be deleted.",
    ],
    ['member', AS_MEMBER, 'To come back, the owner has to invite you again.'],
  ])('"Leave squad" explains what happens (%s)', async (_, squad, text) => {
    fakeFriends()
    await openSquad(squad)

    await userEvent.click(screen.getByRole('button', { name: 'Leave squad' }))

    const dialog = screen.getByRole('alertdialog', { name: 'Leave “Morning runners”?' })
    expect(dialog).toHaveTextContent(text)
  })

  it('leaving goes back to the squads list', async () => {
    let left = false
    server.use(
      http.post(apiUrl('/squads/5/leave/'), () => {
        left = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    fakeSquadLists()
    await openSquad(AS_MEMBER)

    await userEvent.click(screen.getByRole('button', { name: 'Leave squad' }))
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Leave squad' }),
    )

    expect(await screen.findByText('You left “Morning runners”.')).toBeInTheDocument()
    expect(left).toBe(true)
    expect(screen.getByRole('heading', { level: 1, name: 'Your squads' })).toBeInTheDocument()
  })

  it('the owner deletes the squad after confirming', async () => {
    fakeFriends()
    let deleted = false
    server.use(
      http.delete(apiUrl('/squads/5/'), () => {
        deleted = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    fakeSquadLists()
    await openSquad()

    await userEvent.click(screen.getByRole('button', { name: 'Delete squad' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete “Morning runners”?' })
    expect(dialog).toHaveTextContent('all 2 members')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete squad' }))

    expect(await screen.findByText('“Morning runners” was deleted.')).toBeInTheDocument()
    expect(deleted).toBe(true)
  })

  it('shows a notice passed from another page', async () => {
    fakeFriends()
    fakeSquad(makeSquad())
    startLoggedIn()
    renderApp('/squads/new')
    server.use(http.post(apiUrl('/squads/'), () => HttpResponse.json(makeSquad(), { status: 201 })))

    await userEvent.type(await screen.findByLabelText('Name'), 'Morning runners')
    await userEvent.click(screen.getByRole('button', { name: 'Create squad' }))

    expect(
      await screen.findByText('“Morning runners” was created. Now invite some friends.'),
    ).toBeInTheDocument()
  })

  it('has no accessibility problems', async () => {
    fakeFriends(AARAV, MAYA)
    const { container } = await openSquad(makeSquad({ invites: [makePendingInvite(3, NIRA)] }))
    await openInvites()
    await screen.findByRole('combobox', { name: 'Friend' })

    await expectNoAxeViolations(container)
  })
})

describe('SquadPage, squad activity', () => {
  function activity() {
    return within(screen.getByRole('region', { name: 'Squad activity' }))
  }

  it("shows the squad's latest 5 check-ins and asks for this squad only", async () => {
    const sent = fakeFeed(makeFeedItems(8))
    await openSquad()

    await activity().findByText('Habit 8')
    expect(activity().getAllByRole('listitem')).toHaveLength(5)
    expect(sent[0].get('squad')).toBe('5')
  })

  it('"Load more" shows the next ones', async () => {
    fakeFeed(makeFeedItems(8))
    await openSquad()
    await activity().findByText('Habit 8')

    await userEvent.click(activity().getByRole('button', { name: 'Load more' }))

    expect(activity().getAllByRole('listitem')).toHaveLength(8)
    expect(activity().getByText("You're all caught up.")).toBeInTheDocument()
  })

  it('says when there are no check-ins yet', async () => {
    fakeFeed([])
    await openSquad()

    expect(await activity().findByText('No check-ins in this squad yet.')).toBeInTheDocument()
  })
})
