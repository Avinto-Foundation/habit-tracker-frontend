import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/axe'
import { fakeFeed, makeFeedItem, makeFeedItems } from '../test/feed'
import { makeCard } from '../test/friends'
import { renderApp } from '../test/renderApp'
import { apiUrl, server, testUser } from '../test/server'
import { startLoggedIn } from '../test/session'

const LIST = 'Activity from you, your friends and squads'

async function openFeed() {
  startLoggedIn()
  const view = renderApp('/feed')
  await screen.findByRole('heading', { level: 1, name: 'Feed' })
  return view
}

/** The feed's items (the page has other lists too, e.g. in the side panel). */
async function findFeedItems() {
  const list = await screen.findByRole('list', { name: LIST })
  return within(list).findAllByRole('listitem')
}

function items() {
  return within(screen.getByRole('list', { name: LIST })).getAllByRole('listitem')
}

describe('FeedPage', () => {
  it('has a "Feed" link in the header and a page title', async () => {
    fakeFeed([])
    await openFeed()

    const nav = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(nav.getByRole('link', { name: 'Feed' })).toHaveAttribute('aria-current', 'page')
    expect(document.title).toBe('Feed | HabitSquad')
  })

  it('shows who checked in what, when, and their streak', async () => {
    fakeFeed([makeFeedItem(1)])
    await openFeed()

    const [item] = await findFeedItems()
    expect(item).toHaveTextContent('Aarav Shrestha checked in 🏃 Run · 5 min ago')
    expect(item).toHaveTextContent('🔥 12-day streak')
    expect(within(item).getByRole('link', { name: 'Aarav Shrestha' })).toHaveAttribute(
      'href',
      '/people/aarav',
    )
    expect(item.querySelector('time')).toHaveAttribute('datetime')
  })

  it('makes milestones stand out', async () => {
    fakeFeed([makeFeedItem(1, { streak: 7, milestone: 7 })])
    await openFeed()

    const [item] = await findFeedItems()
    expect(item).toHaveTextContent('🎉 7-day streak!')
    // The milestone replaces the usual "🔥 7-day streak" line.
    expect(item).not.toHaveTextContent('🔥 7-day streak')
  })

  it('uses weeks for weekly habits', async () => {
    fakeFeed([makeFeedItem(1, { streak: 3, streak_unit: 'weeks' })])
    await openFeed()

    expect(await screen.findByText(/3-week streak/)).toBeInTheDocument()
  })

  it('shows no streak line for a first check-in', async () => {
    fakeFeed([makeFeedItem(1, { streak: 1 })])
    await openFeed()

    const [item] = await findFeedItems()
    expect(item).not.toHaveTextContent('streak')
  })

  it('says when a check-in was for yesterday', async () => {
    fakeFeed([makeFeedItem(1, { for_yesterday: true })])
    await openFeed()

    expect(await screen.findByText(/checked in/)).toHaveTextContent('Run for yesterday')
  })

  it('says "You" for my own check-ins', async () => {
    fakeFeed([makeFeedItem(1, { user: makeCard(testUser.username, testUser.full_name) })])
    await openFeed()

    const [item] = await findFeedItems()
    expect(item).toHaveTextContent('You checked in 🏃 Run')
    expect(within(item).queryByRole('link')).not.toBeInTheDocument()
  })

  it('"Load more" fetches the next page and moves focus to the first new item', async () => {
    const sent = fakeFeed(makeFeedItems(20, 25), makeFeedItems(5, 5))
    await openFeed()
    await screen.findByText('Habit 25')
    expect(items()).toHaveLength(20)

    await userEvent.click(screen.getByRole('button', { name: 'Load more' }))

    await waitFor(() => expect(items()).toHaveLength(25))
    expect(sent[1].get('cursor')).toBe('page-2')
    await waitFor(() => expect(items()[20]).toHaveFocus())
    expect(screen.getByRole('status')).toHaveTextContent("You're all caught up.")
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
  })

  it('says "all caught up" when everything fits on one page', async () => {
    fakeFeed(makeFeedItems(3))
    await openFeed()

    expect(await screen.findByText("You're all caught up.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
  })

  it('shows a friendly empty state with links', async () => {
    fakeFeed([])
    await openFeed()

    expect(await screen.findByText('Nothing here yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'friends' })).toHaveAttribute('href', '/friends')
    expect(screen.getByRole('link', { name: 'squad' })).toHaveAttribute('href', '/squads')
  })

  it('shows an error with "Try again"', async () => {
    let fail = true
    server.use(
      http.get(apiUrl('/feed/'), () =>
        fail
          ? HttpResponse.json({ detail: 'Something went wrong.' }, { status: 500 })
          : HttpResponse.json({ next: null, previous: null, results: [makeFeedItem(1)] }),
      ),
    )
    await openFeed()

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Run')).toBeInTheDocument()
  })

  it('keeps the items when loading more fails', async () => {
    fakeFeed(makeFeedItems(20, 25), makeFeedItems(5, 5))
    await openFeed()
    await screen.findByText('Habit 25')
    server.use(
      http.get(apiUrl('/feed/'), () =>
        HttpResponse.json({ detail: 'Something went wrong.' }, { status: 500 }),
      ),
    )

    await userEvent.click(screen.getByRole('button', { name: 'Load more' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(items()).toHaveLength(20)
    expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled()
  })

  it('has no accessibility problems', async () => {
    fakeFeed([makeFeedItem(2, { milestone: 7, streak: 7 }), makeFeedItem(1)])
    const { container } = await openFeed()
    await findFeedItems()

    await expectNoAxeViolations(container)
  })
})
