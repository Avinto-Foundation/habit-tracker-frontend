import { api } from './client'
import type { Nudge, NudgeMessage } from './types'

/** POST /nudges/: nudge a friend or squad mate (once a day). */
export async function sendNudge(username: string, message: NudgeMessage): Promise<Nudge> {
  const response = await api.post<Nudge>('/nudges/', { username, message })
  return response.data
}

/** GET /nudges/: nudges I received in the last 7 days, newest first. */
export async function listNudges(): Promise<Nudge[]> {
  const response = await api.get<Nudge[]>('/nudges/')
  return response.data
}
