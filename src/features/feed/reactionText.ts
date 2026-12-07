import type { ReactionCounts, ReactionEmoji, ReactionSummary } from '../../api/types'

/** The four reactions, in the order they're shown. */
export const REACTIONS: readonly { emoji: ReactionEmoji; symbol: string; label: string }[] = [
  { emoji: 'fire', symbol: '🔥', label: 'Fire' },
  { emoji: 'clap', symbol: '👏', label: 'Clap' },
  { emoji: 'strong', symbol: '💪', label: 'Strong' },
  { emoji: 'heart', symbol: '❤️', label: 'Heart' },
]

/** How many reactions in all. */
export function totalReactions(counts: ReactionCounts): number {
  return REACTIONS.reduce((sum, { emoji }) => sum + counts[emoji], 0)
}

/** "1 person" / "3 people". */
export function peopleText(count: number): string {
  return count === 1 ? '1 person' : `${count} people`
}

/**
 * What the counts become when I change my reaction to `next` (null = none), so
 * the screen can update before the server answers.
 */
export function withReaction(
  current: ReactionSummary,
  next: ReactionEmoji | null,
): ReactionSummary {
  const reactions = { ...current.reactions }
  if (current.my_reaction) {
    reactions[current.my_reaction] = Math.max(0, reactions[current.my_reaction] - 1)
  }
  if (next) reactions[next] += 1
  return { reactions, my_reaction: next }
}

/** For screen readers: "2 fire, 1 heart". */
export function countsText(counts: ReactionCounts): string {
  return REACTIONS.filter(({ emoji }) => counts[emoji] > 0)
    .map(({ emoji, label }) => `${counts[emoji]} ${label.toLowerCase()}`)
    .join(', ')
}
