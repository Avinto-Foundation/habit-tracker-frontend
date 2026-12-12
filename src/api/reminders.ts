import { api } from './client'
import type { ReminderSettings } from './types'

/** GET /auth/me/reminders/: my daily reminder email (on/off, time in my time zone). */
export async function getReminderSettings(): Promise<ReminderSettings> {
  const response = await api.get<ReminderSettings>('/auth/me/reminders/')
  return response.data
}

/** PATCH /auth/me/reminders/ */
export async function updateReminderSettings(
  changes: Partial<ReminderSettings>,
): Promise<ReminderSettings> {
  const response = await api.patch<ReminderSettings>('/auth/me/reminders/', changes)
  return response.data
}

/** POST /reminders/unsubscribe/<token>/: the link in reminder emails (no login needed). */
export async function unsubscribeFromReminders(token: string): Promise<void> {
  await api.post(`/reminders/unsubscribe/${encodeURIComponent(token)}/`)
}
