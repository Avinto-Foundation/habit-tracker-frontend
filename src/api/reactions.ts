import { api } from './client'
import type { Reaction, ReactionEmoji, ReactionSummary } from './types'

/** PUT /feed/<id>/reaction/: set (or change) my reaction. Returns the new counts. */
export async function setReaction(itemId: number, emoji: ReactionEmoji): Promise<ReactionSummary> {
  const response = await api.put<ReactionSummary>(`/feed/${itemId}/reaction/`, { emoji })
  return response.data
}

/** DELETE /feed/<id>/reaction/: take my reaction away. */
export async function removeReaction(itemId: number): Promise<void> {
  await api.delete(`/feed/${itemId}/reaction/`)
}

/** GET /feed/<id>/reactions/: who reacted, newest first. */
export async function listReactions(itemId: number): Promise<Reaction[]> {
  const response = await api.get<Reaction[]>(`/feed/${itemId}/reactions/`)
  return response.data
}
