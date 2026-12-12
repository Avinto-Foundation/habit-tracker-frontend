import { api } from './client'
import type { FriendRequests, Friendship, Invite, InviteLink, Profile, SearchResult } from './types'

/** One function per backend friends endpoint. They return the response data or throw. */

/**
 * GET /users/search/?q=: find people by username or name (at least 2 characters).
 * Pass an AbortSignal to cancel a search that's no longer needed (the user typed more).
 */
export async function searchUsers(query: string, signal?: AbortSignal): Promise<SearchResult[]> {
  const response = await api.get<SearchResult[]>('/users/search/', { params: { q: query }, signal })
  return response.data
}

/** GET /friends/requests/: pending requests, incoming and outgoing. */
export async function listFriendRequests(): Promise<FriendRequests> {
  const response = await api.get<FriendRequests>('/friends/requests/')
  return response.data
}

/**
 * POST /friends/requests/: ask someone to be friends. If they had already asked
 * you, you become friends at once (the result then has `status: 'accepted'`).
 */
export async function sendFriendRequest(username: string): Promise<Friendship> {
  const response = await api.post<Friendship>('/friends/requests/', { username })
  return response.data
}

/** POST /friends/requests/<id>/accept/: say yes to a request sent to you. */
export async function acceptFriendRequest(id: number): Promise<Friendship> {
  const response = await api.post<Friendship>(`/friends/requests/${id}/accept/`)
  return response.data
}

/** POST /friends/requests/<id>/decline/: say no (the sender isn't told). */
export async function declineFriendRequest(id: number): Promise<void> {
  await api.post(`/friends/requests/${id}/decline/`)
}

/** DELETE /friends/requests/<id>/: take back a request you sent. */
export async function cancelFriendRequest(id: number): Promise<void> {
  await api.delete(`/friends/requests/${id}/`)
}

/** GET /friends/: my friends, sorted by name. */
export async function listFriends(): Promise<Friendship[]> {
  const response = await api.get<Friendship[]>('/friends/')
  return response.data
}

/** DELETE /friends/<id>/: unfriend (the other person isn't told). */
export async function unfriend(id: number): Promise<void> {
  await api.delete(`/friends/${id}/`)
}

/**
 * GET /users/<username>/: someone's profile. Friends (and you, for your own) also
 * get the habits shared with friends; for everyone else `habits` is null.
 */
export async function getProfile(username: string): Promise<Profile> {
  const response = await api.get<Profile>(`/users/${encodeURIComponent(username)}/`)
  return response.data
}

/** GET /invite-link/: my personal invite link (made the first time). */
export async function getInviteLink(): Promise<InviteLink> {
  const response = await api.get<InviteLink>('/invite-link/')
  return response.data
}

/** POST /invite-link/reset/: a new link; the old one stops working. */
export async function resetInviteLink(): Promise<InviteLink> {
  const response = await api.post<InviteLink>('/invite-link/reset/')
  return response.data
}

/** POST /invite-link/email/: email my invite link to someone. Returns the message to show. */
export async function inviteByEmail(email: string): Promise<string> {
  const response = await api.post<{ detail: string }>('/invite-link/email/', { email })
  return response.data.detail
}

/** GET /invites/<code>/: whose link this is (works without logging in). */
export async function getInvite(code: string): Promise<Invite> {
  const response = await api.get<Invite>(`/invites/${encodeURIComponent(code)}/`)
  return response.data
}

/** POST /invites/<code>/accept/: become friends with the inviter. */
export async function acceptInvite(code: string): Promise<Friendship> {
  const response = await api.post<Friendship>(`/invites/${encodeURIComponent(code)}/accept/`)
  return response.data
}

/** POST /invites/<code>/decline/: say no (the inviter isn't told). */
export async function declineInvite(code: string): Promise<void> {
  await api.post(`/invites/${encodeURIComponent(code)}/decline/`)
}
