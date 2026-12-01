import { api } from './client'
import type {
  MySquadInvite,
  PendingSquadInvite,
  SquadDetail,
  SquadInput,
  SquadSummary,
} from './types'

/** One function per backend squads endpoint. They return the response data or throw. */

/** GET /squads/: the squads I'm in, sorted by name. */
export async function listSquads(): Promise<SquadSummary[]> {
  const response = await api.get<SquadSummary[]>('/squads/')
  return response.data
}

/** POST /squads/: create a squad; I become its owner. */
export async function createSquad(data: SquadInput): Promise<SquadDetail> {
  const response = await api.post<SquadDetail>('/squads/', data)
  return response.data
}

/** GET /squads/<id>/: the squad page (404 if it doesn't exist or I'm not in it). */
export async function getSquad(id: number): Promise<SquadDetail> {
  const response = await api.get<SquadDetail>(`/squads/${id}/`)
  return response.data
}

/** PATCH /squads/<id>/: edit (owner only). */
export async function updateSquad(id: number, data: Partial<SquadInput>): Promise<SquadDetail> {
  const response = await api.patch<SquadDetail>(`/squads/${id}/`, data)
  return response.data
}

/** DELETE /squads/<id>/: delete for everyone (owner only). */
export async function deleteSquad(id: number): Promise<void> {
  await api.delete(`/squads/${id}/`)
}

/** POST /squads/<id>/leave/: leave (ownership passes on; the last one out deletes it). */
export async function leaveSquad(id: number): Promise<void> {
  await api.post(`/squads/${id}/leave/`)
}

/** DELETE /squads/<id>/members/<username>/: remove a member (owner only). */
export async function removeSquadMember(id: number, username: string): Promise<void> {
  await api.delete(`/squads/${id}/members/${encodeURIComponent(username)}/`)
}

/** POST /squads/<id>/invites/: invite a friend (owner only). */
export async function inviteToSquad(id: number, username: string): Promise<PendingSquadInvite> {
  const response = await api.post<PendingSquadInvite>(`/squads/${id}/invites/`, { username })
  return response.data
}

/** DELETE /squads/<id>/invites/<inviteId>/: take back an invite (owner only). */
export async function cancelSquadInvite(id: number, inviteId: number): Promise<void> {
  await api.delete(`/squads/${id}/invites/${inviteId}/`)
}

/** GET /squads/invites/: squad invites sent to me. */
export async function listMySquadInvites(): Promise<MySquadInvite[]> {
  const response = await api.get<MySquadInvite[]>('/squads/invites/')
  return response.data
}

/** POST /squads/invites/<id>/accept/: join; returns the squad page. */
export async function acceptSquadInvite(inviteId: number): Promise<SquadDetail> {
  const response = await api.post<SquadDetail>(`/squads/invites/${inviteId}/accept/`)
  return response.data
}

/** POST /squads/invites/<id>/decline/: say no (nobody is told). */
export async function declineSquadInvite(inviteId: number): Promise<void> {
  await api.post(`/squads/invites/${inviteId}/decline/`)
}
