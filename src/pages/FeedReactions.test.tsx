import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { MESSAGES } from '../api/errors'
import type { ReactionEmoji } from '../api/types'
import { expectNoAxeViolations } from '../test/axe'
import { fakeFeed, makeFeedItem, NO_REACTIONS } from '../test/feed'
import { AARAV, MAYA } from '../test/friends'
import { renderApp } from '../test/renderApp'
import { apiUrl, server } from '../test/server'
import { ME } from '../test/squads'
import { startLoggedIn } from '../test/session'

/** The feed's items (the page has other lists too, e.g. in the side panel). */
async function findFeedItems() {
  const list = await screen.findByRole('list', {
    name: 'Activity from you, your friends and squads',
  })
  return within(list).findAllByRole('listitem')
}

async function openFeed() {
  startLoggedIn()
  const view = renderApp('/feed')
  await screen.findByRole('heading', { level: 1, name: 'Feed' })
  const [item] = await findFeedItems()
  return { view, item }
}

/** Fake PUT / DELETE /feed/1/reaction/ the way the backend counts. Returns what was sent. */
function fakeReactionApi(start: Partial<Record<ReactionEmoji, number>> = {}) {
  const counts = { ...NO_REACTIONS, ...start }
  let mine: ReactionEmoji | null = null
  const sent: (ReactionEmoji | 'delete')[] = []
  server.use(
    http.put(apiUrl('/feed/1/reaction/'), async ({ request }) => {
      const { emoji } = (await request.json()) as { emoji: ReactionEmoji }
      sent.push(emoji)
      if (mine) counts[mine] -= 1
      counts[emoji] += 1
      mine = emoji
      return HttpResponse.json({ reactions: { ...counts }, my_reaction: mine })
    }),
    http.delete(apiUrl('/feed/1/reaction/'), () => {
      sent.push('delete')
      if (mine) counts[mine] -= 1
      mine = null
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return sent
}

describe('Reactions in the feed', () => {
  it('shows the four reactions with counts as toggle buttons', async () => {
    fakeFeed([makeFeedItem(1, { reactions: { ...NO_REACTIONS, fire: 3 } })])
    const { item } = await openFeed()

    const group = within(within(item).getByRole('group', { name: 'React' }))
    const buttons = group.getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Fire, 3 people',
      'Clap',
      'Strong',
      'Heart',
    ])
    buttons.forEach((b) => expect(b).toHaveAttribute('aria-pressed', 'false'))
  })

  it('marks my reaction as pressed', async () => {
    fakeFeed([makeFeedItem(1, { reactions: { ...NO_REACTIONS, heart: 1 }, my_reaction: 'heart' })])
    const { item } = await openFeed()

    expect(within(item).getByRole('button', { name: 'Heart, 1 person' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('reacts, switches and removes', async () => {
    const user = userEvent.setup()
    fakeFeed([makeFeedItem(1, { reactions: { ...NO_REACTIONS, fire: 2 } })])
    const sent = fakeReactionApi({ fire: 2 })
    const { item } = await openFeed()
    const inItem = within(item)

    await user.click(inItem.getByRole('button', { name: 'Fire, 2 people' }))
    expect(inItem.getByRole('button', { name: 'Fire, 3 people' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.click(inItem.getByRole('button', { name: 'Clap' }))
    await waitFor(() =>
      expect(inItem.getByRole('button', { name: 'Clap, 1 person' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    )
    expect(inItem.getByRole('button', { name: 'Fire, 2 people' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    await user.click(inItem.getByRole('button', { name: 'Clap, 1 person' }))
    await waitFor(() => expect(sent).toEqual(['fire', 'clap', 'delete']))
    expect(inItem.getByRole('button', { name: 'Clap' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('updates at once, before the server answers', async () => {
    const user = userEvent.setup()
    fakeFeed([makeFeedItem(1)])
    server.use(
      http.put(apiUrl('/feed/1/reaction/'), async () => {
        await delay('infinite')
        return HttpResponse.json({})
      }),
    )
    const { item } = await openFeed()

    await user.click(within(item).getByRole('button', { name: 'Strong' }))

    expect(within(item).getByRole('button', { name: 'Strong, 1 person' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('goes back and explains when saving fails', async () => {
    const user = userEvent.setup()
    fakeFeed([makeFeedItem(1)])
    server.use(http.put(apiUrl('/feed/1/reaction/'), () => HttpResponse.error()))
    const { item } = await openFeed()

    await user.click(within(item).getByRole('button', { name: 'Fire' }))

    expect(await within(item).findByRole('alert')).toHaveTextContent(
      `Couldn't save your reaction. ${MESSAGES.network}`,
    )
    expect(within(item).getByRole('button', { name: 'Fire' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('shows counts but no buttons on my own check-ins', async () => {
    fakeFeed([makeFeedItem(1, { user: ME, reactions: { ...NO_REACTIONS, fire: 2, heart: 1 } })])
    const { item } = await openFeed()

    expect(within(item).queryByRole('group', { name: 'React' })).not.toBeInTheDocument()
    expect(item).toHaveTextContent('Reactions: 2 fire, 1 heart')
  })

  it('shows nothing extra on my own check-in nobody reacted to', async () => {
    fakeFeed([makeFeedItem(1, { user: ME })])
    const { item } = await openFeed()

    expect(within(item).queryByRole('button')).not.toBeInTheDocument()
  })

  it('lists who reacted, with links to their profiles', async () => {
    const user = userEvent.setup()
    fakeFeed([makeFeedItem(1, { user: ME, reactions: { ...NO_REACTIONS, fire: 1, heart: 1 } })])
    server.use(
      http.get(apiUrl('/feed/1/reactions/'), () =>
        HttpResponse.json([
          { user: AARAV, emoji: 'fire', updated_at: '2026-12-07T08:00:00Z' },
          { user: MAYA, emoji: 'heart', updated_at: '2026-12-07T07:00:00Z' },
        ]),
      ),
    )
    const { item } = await openFeed()

    const toggle = within(item).getByRole('button', { name: 'See who reacted (2)' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)

    const list = await within(item).findByRole('list', { name: 'People who reacted' })
    const rows = within(list).getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent('Aarav Shrestha🔥Fire')
    expect(within(rows[1]).getByRole('link', { name: 'Maya Gurung' })).toHaveAttribute(
      'href',
      '/people/maya',
    )
    expect(within(item).getByRole('button', { name: 'Hide who reacted' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )

    await user.click(within(item).getByRole('button', { name: 'Hide who reacted' }))
    expect(within(item).queryByRole('list')).not.toBeInTheDocument()
  })

  it('has no accessibility problems', async () => {
    fakeFeed([
      makeFeedItem(1, { reactions: { ...NO_REACTIONS, fire: 1 }, my_reaction: 'fire' }),
      makeFeedItem(2, { user: ME, reactions: { ...NO_REACTIONS, clap: 2 } }),
    ])
    const { view } = await openFeed()

    await expectNoAxeViolations(view.container)
  })
})
