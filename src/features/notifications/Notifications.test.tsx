import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../../test/axe'
import { MAYA } from '../../test/friends'
import { pushLive, waitForLive, watchLive } from '../../test/live'
import { fakeMarkRead, fakeNotifications, makeNotification } from '../../test/notifications'
import { renderApp } from '../../test/renderApp'
import { apiUrl, server } from '../../test/server'
import { HOME_HEADING, startLoggedIn } from '../../test/session'
import { badgeText } from './notificationText'

/** Open the app logged in (Today page) and return the bell. */
async function openApp() {
  const live = watchLive()
  startLoggedIn()
  renderApp('/')
  await screen.findByRole('heading', { level: 1, name: HOME_HEADING })
  await waitForLive(live)
  return screen.getByRole('button', { name: /^Notifications/ })
}

/** Open the panel and wait for the list (or its empty / error state). */
async function openPanel(user = userEvent.setup()) {
  const bell = await openApp()
  await user.click(bell)
  await waitFor(() => expect(screen.queryByText('Loading notifications…')).not.toBeInTheDocument())
  return { bell, user }
}

function items() {
  return within(screen.getByRole('list', { name: 'Notifications' })).getAllByRole('link')
}

describe('Notifications bell', () => {
  it('shows no number when nothing is unread', async () => {
    const bell = await openApp()

    expect(bell).toHaveAccessibleName('Notifications')
    expect(bell).toHaveAttribute('aria-expanded', 'false')
    expect(bell).toHaveTextContent(/^Notifications$/)
  })

  it('shows how many are unread, in its name too', async () => {
    fakeNotifications([], { count: 3 })

    const bell = await openApp()

    await waitFor(() => expect(bell).toHaveAccessibleName('Notifications, 3 unread'))
    expect(bell).toHaveTextContent('3')
  })

  it('shows "9+" for more than 9', () => {
    expect(badgeText(9)).toBe('9')
    expect(badgeText(12)).toBe('9+')
  })

  it('opens the list: newest first, unread marked in words too', async () => {
    fakeNotifications([
      makeNotification(2, { type: 'reaction' }),
      makeNotification(1, { type: 'friend_accepted', actor: MAYA, read: true, minutesAgo: 90 }),
    ])

    const { bell } = await openPanel()

    expect(bell).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('heading', { level: 2, name: 'Notifications' })).toBeVisible()
    const [first, second] = items()
    expect(first).toHaveAccessibleName(
      'Unread: Aarav Shrestha reacted 🔥 to your check-in: Run 5 min ago',
    )
    expect(first).toHaveAttribute('href', '/feed')
    expect(second).toHaveAccessibleName('You and Maya Gurung are now friends. 1 h ago')
    expect(second).toHaveAttribute('href', '/people/maya')
  })

  it('says when there are none', async () => {
    fakeNotifications([])

    await openPanel()

    expect(screen.getByText('No notifications yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument()
  })

  it('shows an error with "Try again"', async () => {
    fakeNotifications([], { fail: true })
    const { user } = await openPanel()

    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load your notifications.")

    fakeNotifications([makeNotification(1)])
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('list', { name: 'Notifications' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('Esc closes it and puts focus back on the bell; so does a click outside', async () => {
    fakeNotifications([makeNotification(1)])
    const { bell, user } = await openPanel()

    await user.keyboard('{Escape}')
    expect(bell).toHaveAttribute('aria-expanded', 'false')
    expect(bell).toHaveFocus()

    await user.click(bell)
    await user.click(screen.getByRole('heading', { level: 1, name: HOME_HEADING }))
    expect(bell).toHaveAttribute('aria-expanded', 'false')
  })

  it('opening one marks it read and goes to its page', async () => {
    fakeNotifications([makeNotification(2, { type: 'reaction' }), makeNotification(1)])
    const marked = fakeMarkRead()
    const { bell, user } = await openPanel()
    expect(bell).toHaveAccessibleName('Notifications, 2 unread')

    await user.click(items()[0])

    expect(await screen.findByRole('heading', { level: 1, name: 'Feed' })).toBeInTheDocument()
    expect(bell).toHaveAttribute('aria-expanded', 'false')
    expect(bell).toHaveAccessibleName('Notifications, 1 unread')
    await waitFor(() => expect(marked).toEqual([2]))
  })

  it('"Mark all as read" clears the number', async () => {
    fakeNotifications([makeNotification(2), makeNotification(1)])
    const marked = fakeMarkRead()
    const { bell, user } = await openPanel()

    await user.click(screen.getByRole('button', { name: 'Mark all as read' }))

    await waitFor(() => expect(bell).toHaveAccessibleName('Notifications'))
    expect(marked).toEqual(['all'])
    expect(items()[0]).not.toHaveAccessibleName(/^Unread/)
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument()
  })

  it('says so if "Mark all as read" fails', async () => {
    fakeNotifications([makeNotification(1)])
    fakeMarkRead({ fail: true })
    const { bell, user } = await openPanel()

    await user.click(screen.getByRole('button', { name: 'Mark all as read' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't mark them as read.")
    expect(bell).toHaveAccessibleName('Notifications, 1 unread')
  })

  it('"Load more" adds the next 20', async () => {
    fakeNotifications([makeNotification(3)], { more: [makeNotification(2), makeNotification(1)] })
    const { user } = await openPanel()

    await user.click(screen.getByRole('button', { name: 'Load more' }))

    await waitFor(() => expect(items()).toHaveLength(3))
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
  })

  it('has no accessibility problems when open', async () => {
    fakeNotifications([
      makeNotification(2, { type: 'squad_invite' }),
      makeNotification(1, { read: true }),
    ])
    const { bell } = await openPanel()

    await expectNoAxeViolations(bell.parentElement!)
  })
})

describe('Notifications: live updates', () => {
  it('a new one raises the number, appears at the top and is announced', async () => {
    fakeNotifications([makeNotification(1, { read: true })])
    const { bell } = await openPanel()

    await pushLive({
      type: 'notification.created',
      data: makeNotification(2, { type: 'reaction' }),
    })

    expect(bell).toHaveAccessibleName('Notifications, 1 unread')
    expect(items()[0]).toHaveAccessibleName(/^Unread: Aarav Shrestha reacted 🔥/)
    expect(items()).toHaveLength(2)
    expect(screen.getByText(/^New notification: Aarav Shrestha reacted/)).toBeInTheDocument()
    expect(bell).toHaveFocus() // focus never moves
  })

  it("nudges aren't announced twice (the nudge message already is)", async () => {
    const bell = await openApp()

    await pushLive({ type: 'notification.created', data: makeNotification(2, { type: 'nudge' }) })

    expect(bell).toHaveAccessibleName('Notifications, 1 unread')
    expect(screen.queryByText(/^New notification:/)).not.toBeInTheDocument()
  })

  it('a removed one disappears (and the number drops if it was unread)', async () => {
    fakeNotifications([makeNotification(2), makeNotification(1, { read: true })])
    const { bell } = await openPanel()

    await pushLive({ type: 'notification.deleted', data: { id: 1, read: true } })
    expect(bell).toHaveAccessibleName('Notifications, 1 unread')
    expect(items()).toHaveLength(1)

    await pushLive({ type: 'notification.deleted', data: { id: 2, read: false } })
    expect(bell).toHaveAccessibleName('Notifications')
    expect(screen.getByText('No notifications yet')).toBeInTheDocument()
  })

  it('read in another tab: marked read here, and the number comes from the server', async () => {
    fakeNotifications([makeNotification(2), makeNotification(1)])
    const { bell } = await openPanel()
    server.use(
      http.get(apiUrl('/notifications/unread-count/'), () => HttpResponse.json({ count: 1 })),
    )

    await pushLive({ type: 'notifications.read', data: { ids: [2] } })

    await waitFor(() => expect(bell).toHaveAccessibleName('Notifications, 1 unread'))
    expect(items()[0]).not.toHaveAccessibleName(/^Unread/)
    expect(items()[1]).toHaveAccessibleName(/^Unread/)
  })
})
