import { api } from './client'
import type { Challenge, ChallengeDetail, ChallengeInput } from './types'

/** One function per backend challenges endpoint. They return the response data or throw. */

/** GET /squads/<id>/challenges/: newest start first. */
export async function listSquadChallenges(squadId: number): Promise<Challenge[]> {
  const response = await api.get<Challenge[]>(`/squads/${squadId}/challenges/`)
  return response.data
}

/** POST /squads/<id>/challenges/: start one (any member). */
export async function createChallenge(
  squadId: number,
  data: ChallengeInput,
): Promise<ChallengeDetail> {
  const response = await api.post<ChallengeDetail>(`/squads/${squadId}/challenges/`, data)
  return response.data
}

/** GET /challenges/<id>/ (404 if it isn't in one of my squads). */
export async function getChallenge(id: number): Promise<ChallengeDetail> {
  const response = await api.get<ChallengeDetail>(`/challenges/${id}/`)
  return response.data
}

/** DELETE /challenges/<id>/: cancel (whoever started it, before the start). */
export async function cancelChallenge(id: number): Promise<void> {
  await api.delete(`/challenges/${id}/`)
}

/** POST /challenges/<id>/join/ with one of my habits. */
export async function joinChallenge(id: number, habit: number): Promise<ChallengeDetail> {
  const response = await api.post<ChallengeDetail>(`/challenges/${id}/join/`, { habit })
  return response.data
}

/** POST /challenges/<id>/leave/ (before the start). */
export async function leaveChallenge(id: number): Promise<ChallengeDetail> {
  const response = await api.post<ChallengeDetail>(`/challenges/${id}/leave/`)
  return response.data
}

/** GET /challenges/mine/: mine going on (first) or coming up. */
export async function listMyChallenges(): Promise<Challenge[]> {
  const response = await api.get<Challenge[]>('/challenges/mine/')
  return response.data
}
