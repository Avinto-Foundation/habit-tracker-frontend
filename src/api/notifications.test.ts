import { describe, expect, it } from 'vitest'
import { fakeMarkRead, fakeNotifications, makeNotification } from '../test/notifications'
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications'

describe('notification API calls', () => {
  it('getNotifications() gets the first page, and the next with a cursor', async () => {
    const first = [makeNotification(2)]
    const more = [makeNotification(1)]
    fakeNotifications(first, { more })

    const page = await getNotifications()
    expect(page.results).toEqual(first)
    expect(page.next).toContain('cursor=more')

    expect((await getNotifications('more')).results).toEqual(more)
  })

  it('getUnreadCount() gets the number', async () => {
    fakeNotifications([], { count: 4 })

    expect(await getUnreadCount()).toBe(4)
  })

  it('marks one, or all, as read', async () => {
    const marked = fakeMarkRead()

    await markNotificationRead(7)
    await markAllNotificationsRead()

    expect(marked).toEqual([7, 'all'])
  })
})
