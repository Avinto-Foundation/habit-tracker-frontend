import { useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { parseApiError } from '../../api/errors'
import { listReactions, removeReaction, setReaction } from '../../api/reactions'
import type { FeedItem, Reaction, ReactionEmoji, ReactionSummary } from '../../api/types'
import Avatar from '../../components/Avatar'
import { useLiveEvent } from '../../hooks/useLiveEvent'
import styles from './Feed.module.css'
import { REACTIONS, countsText, peopleText, totalReactions, withReaction } from './reactionText'

type Who =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; list: Reaction[] }

export interface ReactionBarProps {
  item: FeedItem
  /** My own check-in: counts only, no buttons (you can't react to yourself). */
  mine: boolean
}

/**
 * Reactions under a feed item: 🔥 👏 💪 ❤️ with counts, and "See who reacted".
 *
 * Tapping an emoji sets my reaction; tapping it again removes it; tapping another
 * switches. The counts change at once and go back (with a message) if saving fails.
 *
 * Counts also change live when other people react (my own choice stays as it is).
 *
 * Accessibility: each emoji is a toggle button (`aria-pressed`) named in words
 * ("Fire, 3 people"); "See who reacted" says whether the list is open
 * (`aria-expanded`); errors are read out.
 */
export default function ReactionBar({ item, mine }: ReactionBarProps) {
  const [summary, setSummary] = useState<ReactionSummary>({
    reactions: item.reactions,
    my_reaction: item.my_reaction,
  })
  const [error, setError] = useState<string | null>(null)
  const [who, setWho] = useState<Who | null>(null)
  const saving = useRef(false)
  const listId = useId()
  const total = totalReactions(summary.reactions)

  async function loadWho() {
    setWho({ status: 'loading' })
    try {
      setWho({ status: 'ready', list: await listReactions(item.id) })
    } catch (err) {
      setWho({ status: 'error', message: parseApiError(err).message ?? '' })
    }
  }

  useLiveEvent('reactions.updated', ({ id, reactions }) => {
    if (id !== item.id) return
    setSummary((current) => ({ ...current, reactions }))
    // Keep an open "who reacted" list up to date, without a "Loading…" flash.
    if (who?.status === 'ready') {
      listReactions(item.id)
        .then((list) => setWho((current) => (current ? { status: 'ready', list } : current)))
        .catch(() => {})
    }
  })

  async function choose(emoji: ReactionEmoji) {
    if (saving.current) return
    saving.current = true
    const before = summary
    const next = before.my_reaction === emoji ? null : emoji
    setError(null)
    setSummary(withReaction(before, next))
    try {
      if (next) setSummary(await setReaction(item.id, next))
      else await removeReaction(item.id)
      if (who) void loadWho()
    } catch (err) {
      setSummary(before)
      setError(`Couldn't save your reaction. ${parseApiError(err).message ?? ''}`.trim())
    }
    saving.current = false
  }

  function toggleWho() {
    if (who) setWho(null)
    else void loadWho()
  }

  return (
    <div className={styles.reactions}>
      {mine ? (
        total > 0 && (
          <p className={styles.reactionCounts}>
            <span aria-hidden="true">
              {REACTIONS.filter(({ emoji }) => summary.reactions[emoji] > 0)
                .map(({ emoji, symbol }) => `${symbol} ${summary.reactions[emoji]}`)
                .join('  ')}
            </span>
            <span className="sr-only">Reactions: {countsText(summary.reactions)}</span>
          </p>
        )
      ) : (
        <div role="group" aria-label="React" className={styles.reactionButtons}>
          {REACTIONS.map(({ emoji, symbol, label }) => {
            const count = summary.reactions[emoji]
            const pressed = summary.my_reaction === emoji
            return (
              <button
                key={emoji}
                type="button"
                className={pressed ? `${styles.reaction} ${styles.pressed}` : styles.reaction}
                aria-pressed={pressed}
                aria-label={count > 0 ? `${label}, ${peopleText(count)}` : label}
                title={label}
                onClick={() => void choose(emoji)}
              >
                <span aria-hidden="true">{symbol}</span>
                {count > 0 && <span aria-hidden="true">{count}</span>}
              </button>
            )
          })}
        </div>
      )}

      {total > 0 && (
        <button
          type="button"
          className={styles.whoButton}
          aria-expanded={who !== null}
          aria-controls={who ? listId : undefined}
          onClick={toggleWho}
        >
          {who ? 'Hide who reacted' : `See who reacted (${total})`}
        </button>
      )}

      {who && (
        <div id={listId} className={styles.who}>
          {who.status === 'loading' && <p role="status">Loading…</p>}
          {who.status === 'error' && <p role="alert">{who.message}</p>}
          {who.status === 'ready' && (
            <ul aria-label="People who reacted" className={styles.whoList}>
              {who.list.map((reaction) => {
                const info = REACTIONS.find((r) => r.emoji === reaction.emoji)
                return (
                  <li key={reaction.user.username} className={styles.whoRow}>
                    <Avatar user={reaction.user} size={24} />
                    <Link to={`/people/${reaction.user.username}`}>{reaction.user.full_name}</Link>
                    <span aria-hidden="true">{info?.symbol}</span>
                    <span className="sr-only">{info?.label}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className={styles.reactionError}>
          {error}
        </p>
      )}
    </div>
  )
}
