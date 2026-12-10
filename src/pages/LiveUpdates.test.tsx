import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/axe'
import { fakeFeed, makeFeedItem, NO_REACTIONS } from '../test/feed'
import { AARAV, MAYA, NIRA } from '../test/friends'
import { pushLive, waitForLive, watchLive } from '../test/live'
import { makeNudge } from '../test/nudges'
import { renderApp } from '../test/renderApp'
import { apiUrl, server } from '../test/server'
import { HOME_HEADING, startLoggedIn } from '../test/session'
import { fakeSquad, makeMember, makeSquad, ME } from '../test/squads'

const LIST = 'Activity from you, your friends and squads'

async function openFeed() {
  const live = watchLive()
  startLoggedIn()
  const view = renderApp('/feed')
  await screen.findByRole('heading', { level: 1, name: 'Feed' })
  await feedLoaded()
  await waitForLive(live)
  return view
}

/** Events only matter once the feed has loaded. */
async function feedLoaded() {
  await waitFor(() => expect(screen.queryByText('Loading activity…')).not.toBeInTheDocument())
}

function feedNames() {
  return within(screen.getByRole('list', { name: LIST }))
    .getAllByRole('listitem')
    .filter((li) => li.id.startsWith('feed-item-'))
    .map((li) => li.querySelector('strong')?.textContent)
}

describe('Live connection', () => {
  it('connects with a ticket once logged in', async () => {
    const live = watchLive()
    startLoggedIn()
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: HOME_HEADING })

    await waitForLive(live)
    expect(live.urls).toEqual(['ws://localhost:8000/ws/?ticket=test-ticket'])
  })

  it("doesn't connect when logged out", async () => {
    const live = watchLive()
    let tickets = 0
    server.use(
      http.post(apiUrl('/ws-ticket/'), () => {
        tickets += 1
        return HttpResponse.json({ ticket: 'x', expires_at: '2026-12-10T08:00:30Z' })
      }),
    )
    renderApp('/login')
    await screen.findByRole('heading', { level: 1, name: 'Welcome back' })

    expect(tickets).toBe(0)
    expect(live.urls).toEqual([])
  })

  it('closes the connection on logout', async () => {
    const user = userEvent.setup()
    server.use(http.post(apiUrl('/auth/logout/'), () => new HttpResponse(null, { status: 205 })))
    const live = watchLive()
    startLoggedIn()
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: HOME_HEADING })
    await waitForLive(live)

    await user.click(screen.getByRole('button', { name: /account menu/ }))
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    await screen.findByRole('heading', { level: 1, name: 'Welcome back' })
    await waitFor(() => expect(live.open).toBe(0))
    expect(live.urls).toHaveLength(1) // and it didn't reconnect
  })
})

describe('Live feed', () => {
  it('holds new check-ins behind a "Show" button, then shows them first', async () => {
    const user = userEvent.setup()
    fakeFeed([makeFeedItem(1, { habit: { id: 1, name: 'Read', icon: '📚', color: '#3B82F6' } })])
    await openFeed()

    await pushLive({
      type: 'feed.created',
      data: makeFeedItem(2, {
        user: MAYA,
        habit: { id: 2, name: 'Gym', icon: '💪', color: '#000' },
      }),
    })

    // Nothing moved yet; screen readers are told politely.
    expect(feedNames()).toEqual(['Read'])
    expect(screen.getByText(/1 new check-in\. Use “Show”/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show 1 new check-in' }))

    expect(feedNames()).toEqual(['Gym', 'Read'])
    await waitFor(() => expect(document.getElementById('feed-item-2')).toHaveFocus())
    expect(screen.queryByRole('button', { name: /new check-in/ })).not.toBeInTheDocument()
  })

  it('counts several new check-ins and ignores repeats', async () => {
    fakeFeed([makeFeedItem(1)])
    await openFeed()

    await pushLive({ type: 'feed.created', data: makeFeedItem(2) })
    await pushLive({ type: 'feed.created', data: makeFeedItem(3) })
    await pushLive({ type: 'feed.created', data: makeFeedItem(3) })
    await pushLive({ type: 'feed.created', data: makeFeedItem(1) })

    expect(screen.getByRole('button', { name: 'Show 2 new check-ins' })).toBeInTheDocument()
  })

  it('shows the first check-in in an empty feed', async () => {
    const user = userEvent.setup()
    fakeFeed([])
    await openFeed()

    await pushLive({ type: 'feed.created', data: makeFeedItem(5) })
    await user.click(screen.getByRole('button', { name: 'Show 1 new check-in' }))

    expect(screen.getByRole('list', { name: LIST })).toHaveTextContent('Aarav Shrestha')
  })

  it('removes undone check-ins', async () => {
    fakeFeed([makeFeedItem(2), makeFeedItem(1)])
    await openFeed()

    await pushLive({ type: 'feed.deleted', data: { id: 2 } })

    await waitFor(() => expect(document.getElementById('feed-item-2')).not.toBeInTheDocument())
    expect(document.getElementById('feed-item-1')).toBeInTheDocument()
  })

  it('updates reaction counts and keeps my own reaction', async () => {
    fakeFeed([makeFeedItem(1, { reactions: { ...NO_REACTIONS, fire: 1 }, my_reaction: 'fire' })])
    await openFeed()

    await pushLive({
      type: 'reactions.updated',
      data: { id: 1, reactions: { ...NO_REACTIONS, fire: 3, heart: 1 } },
    })

    const item = document.getElementById('feed-item-1')!
    expect(within(item).getByRole('button', { name: 'Fire, 3 people' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(item).getByRole('button', { name: 'Heart, 1 person' })).toBeInTheDocument()
  })

  it('ignores reactions for other items', async () => {
    fakeFeed([makeFeedItem(1)])
    await openFeed()

    await pushLive({
      type: 'reactions.updated',
      data: { id: 99, reactions: { ...NO_REACTIONS, fire: 5 } },
    })

    expect(screen.getByRole('button', { name: 'Fire' })).toBeInTheDocument()
  })

  it('only takes check-ins from members on a squad page', async () => {
    fakeSquad(makeSquad({ members: [makeMember(ME, 'owner', []), makeMember(AARAV)] }))
    const live = watchLive()
    startLoggedIn()
    renderApp('/squads/5')
    await screen.findByRole('heading', { level: 1, name: 'Morning runners' })
    await feedLoaded()
    await waitForLive(live)

    await pushLive({ type: 'feed.created', data: makeFeedItem(7, { user: NIRA }) })
    expect(screen.queryByRole('button', { name: /new check-in/ })).not.toBeInTheDocument()

    await pushLive({ type: 'feed.created', data: makeFeedItem(8, { user: AARAV }) })
    expect(screen.getByRole('button', { name: 'Show 1 new check-in' })).toBeInTheDocument()
  })
})

describe('Live nudges', () => {
  it('shows a message on any page until closed', async () => {
    const user = userEvent.setup()
    fakeFeed([])
    const view = await openFeed()

    await pushLive({ type: 'nudge.received', data: makeNudge(3, MAYA, 'you_got_this') })

    const toast = await screen.findByText(/nudged you: “You've got this!”/)
    expect(toast).toHaveTextContent("Maya Gurung nudged you: “You've got this!”")
    expect(toast.closest('[aria-live="polite"]')).not.toBeNull()
    await expectNoAxeViolations(view.container)

    await user.click(screen.getByRole('button', { name: 'Close: Maya Gurung nudged you' }))
    expect(screen.queryByText(/nudged you/)).not.toBeInTheDocument()
  })

  it('adds it to "Nudges for you" on the Today page', async () => {
    const live = watchLive()
    startLoggedIn()
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: HOME_HEADING })
    await waitForLive(live)

    await pushLive({ type: 'nudge.received', data: makeNudge(4, AARAV, 'keep_going', 0) })

    const section = await screen.findByRole('region', { name: 'Nudges for you' })
    expect(within(section).getByRole('listitem')).toHaveTextContent('Aarav Shrestha: “Keep going!”')
  })
})
