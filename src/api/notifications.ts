import { api } from './client'
import type { NotificationPage } from './types'

/**
 * GET /notifications/: my notifications from the last 30 days, newest first,
 * 20 at a time. `cursor` comes from `cursorFrom(page.next)` (api/feed).
 */
export async function getNotifications(cursor?: string | null): Promise<NotificationPage> {
  const response = await api.get<NotificationPage>('/notifications/', {
    params: cursor ? { cursor } : {},
  })
  return response.data
}

/** GET /notifications/unread-count/: the number on the bell. */
export async function getUnreadCount(): Promise<number> {
  const response = await api.get<{ count: number }>('/notifications/unread-count/')
  return response.data.count
}

/** POST /notifications/<id>/read/ (nothing changes if it was read already). */
export async function markNotificationRead(id: number): Promise<void> {
  await api.post(`/notifications/${id}/read/`)
}

/** POST /notifications/read-all/ */
export async function markAllNotificationsRead(): Promise<void> {
  await api.post('/notifications/read-all/')
}
