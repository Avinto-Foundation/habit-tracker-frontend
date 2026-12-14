import { api } from './client'
import type { GitHubHabitLink, GitHubStatus, GitHubSyncResult } from './types'

/** One function per backend GitHub endpoint. They return the response data or throw. */

/** GET /github/: is GitHub connected, as who, last sync, and the linked habits. */
export async function getGitHubStatus(): Promise<GitHubStatus> {
  const response = await api.get<GitHubStatus>('/github/')
  return response.data
}

/** POST /github/connect/: the GitHub page to send the browser to (503 if switched off). */
export async function startGitHubConnect(): Promise<string> {
  const response = await api.post<{ authorize_url: string }>('/github/connect/')
  return response.data.authorize_url
}

/** POST /github/connect/finish/: `code` and `state` from GitHub's return address. */
export async function finishGitHubConnect(code: string, state: string): Promise<GitHubStatus> {
  const response = await api.post<GitHubStatus>('/github/connect/finish/', { code, state })
  return response.data
}

/** DELETE /github/: disconnect (habits are unlinked, their check-ins stay). */
export async function disconnectGitHub(): Promise<void> {
  await api.delete('/github/')
}

/** POST /github/sync/: check linked habits in from new pushes right now. */
export async function syncGitHub(): Promise<GitHubSyncResult> {
  const response = await api.post<GitHubSyncResult>('/github/sync/')
  return response.data
}

/** PUT /habits/<id>/github/: check this habit in from pushes (to `repo`, or any if empty). */
export async function linkHabitToGitHub(habitId: number, repo: string): Promise<GitHubHabitLink> {
  const response = await api.put<GitHubHabitLink>(`/habits/${habitId}/github/`, { repo })
  return response.data
}

/** DELETE /habits/<id>/github/: stop checking this habit in from GitHub. */
export async function unlinkHabitFromGitHub(habitId: number): Promise<void> {
  await api.delete(`/habits/${habitId}/github/`)
}
