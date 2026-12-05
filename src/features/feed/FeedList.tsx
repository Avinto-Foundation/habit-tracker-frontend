import { useEffect, useState, type ReactNode } from 'react'
import { cursorFrom, getFeed } from '../../api/feed'
import { parseApiError } from '../../api/errors'
import type { FeedItem } from '../../api/types'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import LoadingScreen from '../../components/LoadingScreen'
import { useAuth } from '../../hooks/useAuth'
import styles from './Feed.module.css'
import FeedItemRow from './FeedItemRow'

type FeedState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; items: FeedItem[]; next: string | null; shown: number }

export interface FeedListProps {
  /** Only this squad's members. */
  squadId?: number
  /** How many items to show at first and per "Load more" (the server sends 20 at a time). */
  step?: number
  /** Shown when there's nothing at all. */
  empty: ReactNode
  /** Names the list for screen readers, e.g. "Activity from your friends". */
  label: string
  /** Prefix for item ids (two lists on one page must differ). */
  idPrefix?: string
}

/**
 * The activity feed: items, "Load more", "You're all caught up", empty and error
 * states. Used on the Feed page and (for one squad) on the squad page.
 *
 * Items already downloaded are shown first; only when they run out is the next
 * page fetched, using the cursor from the server's `next` link.
 *
 * Accessibility: a labelled list; after "Load more", focus moves to the first new
 * item so keyboard and screen reader users carry on reading where the new items
 * start; loading and "caught up" are announced.
 */
export default function FeedList({
  squadId,
  step = 20,
  empty,
  label,
  idPrefix = 'feed',
}: FeedListProps) {
  const { user } = useAuth()
  const [state, setState] = useState<FeedState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    getFeed({ squad: squadId })
      .then((page) => {
        if (!ignore) {
          setState({ status: 'ready', items: page.results, next: page.next, shown: step })
        }
      })
      .catch((err: unknown) => {
        if (!ignore) setState({ status: 'error', message: parseApiError(err).message ?? '' })
      })
    return () => {
      ignore = true
    }
  }, [squadId, step, attempt])

  const itemId = (item: FeedItem) => `${idPrefix}-item-${item.id}`

  function focusItem(item: FeedItem | undefined) {
    if (!item) return
    setTimeout(() => document.getElementById(itemId(item))?.focus())
  }

  async function loadMore() {
    if (state.status !== 'ready') return
    const firstNew = state.items[state.shown]
    // Enough already downloaded: just show more.
    if (state.shown + step <= state.items.length || !state.next) {
      setState({ ...state, shown: state.shown + step })
      focusItem(firstNew)
      return
    }
    setLoadingMore(true)
    setMoreError(null)
    try {
      const page = await getFeed({ squad: squadId, cursor: cursorFrom(state.next) })
      const items = [...state.items, ...page.results]
      setState({ status: 'ready', items, next: page.next, shown: state.shown + step })
      focusItem(items[state.shown])
    } catch (err) {
      setMoreError(parseApiError(err).message ?? null)
    }
    setLoadingMore(false)
  }

  if (state.status === 'loading') return <LoadingScreen label="Loading activity…" />

  if (state.status === 'error') {
    return (
      <div className={styles.errorBox}>
        <Alert>{state.message}</Alert>
        <Button
          variant="secondary"
          onClick={() => {
            setState({ status: 'loading' })
            setAttempt((current) => current + 1)
          }}
        >
          Try again
        </Button>
      </div>
    )
  }

  if (state.items.length === 0) return <div className={styles.emptyBox}>{empty}</div>

  const visible = state.items.slice(0, state.shown)
  const hasMore = state.shown < state.items.length || state.next !== null

  return (
    <>
      <ul className={styles.list} aria-label={label}>
        {visible.map((item) => (
          <FeedItemRow
            key={item.id}
            id={itemId(item)}
            item={item}
            mine={item.user.username === user?.username}
          />
        ))}
      </ul>
      {moreError && <Alert>{moreError}</Alert>}
      {hasMore ? (
        <Button
          variant="secondary"
          onClick={() => void loadMore()}
          loading={loadingMore}
          loadingText="Loading…"
          className={styles.more}
        >
          Load more
        </Button>
      ) : (
        <p role="status" className={styles.caughtUp}>
          You're all caught up.
        </p>
      )}
    </>
  )
}
