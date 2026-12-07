import { describe, expect, it } from 'vitest'
import { NO_REACTIONS } from '../../test/feed'
import { countsText, peopleText, totalReactions, withReaction } from './reactionText'

describe('reaction text', () => {
  it('adds my new reaction', () => {
    expect(withReaction({ reactions: NO_REACTIONS, my_reaction: null }, 'fire')).toEqual({
      reactions: { ...NO_REACTIONS, fire: 1 },
      my_reaction: 'fire',
    })
  })

  it('moves my reaction to another emoji', () => {
    const before = { reactions: { ...NO_REACTIONS, fire: 2 }, my_reaction: 'fire' as const }
    expect(withReaction(before, 'heart')).toEqual({
      reactions: { ...NO_REACTIONS, fire: 1, heart: 1 },
      my_reaction: 'heart',
    })
  })

  it('takes my reaction away (never below zero)', () => {
    const before = { reactions: { ...NO_REACTIONS }, my_reaction: 'clap' as const }
    expect(withReaction(before, null)).toEqual({ reactions: NO_REACTIONS, my_reaction: null })
  })

  it('counts and describes reactions', () => {
    const counts = { ...NO_REACTIONS, fire: 2, heart: 1 }
    expect(totalReactions(counts)).toBe(3)
    expect(countsText(counts)).toBe('2 fire, 1 heart')
    expect(peopleText(1)).toBe('1 person')
    expect(peopleText(3)).toBe('3 people')
  })
})
