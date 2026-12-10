import { useEffect, useState, type ReactNode } from 'react'
import { cursorFrom, getFeed } from '../../api/feed'
import { parseApiError } from '../../api/errors'
import type { FeedItem } from '../../api/types'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import LoadingScreen from '../../components/LoadingScreen'
import { useAuth } from '../../hooks/useAuth'
import { useLiveEvent } from '../../hooks/useLiveEvent'
import styles from './Feed.module.css'
import FeedItemRow from './FeedItemRow'

type FeedState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready'
      items: FeedItem[]
      next: string | null
      shown: number
      /** Arrived live, waiting for "Show new check-ins" (newest first). */
      fresh: FeedItem[]
    }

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
  /** Which live check-ins belong in this list (e.g. only the squad's members). */
  acceptLive?: (item: FeedItem) => boolean
}

const everything = () => true

function newText(count: number) {
  return count === 1 ? '1 new check-in' : `${count} new check-ins`
}

/**
 * The activity feed: items, "Load more", "You're all caught up", empty and error
 * states. Used on the Feed page and (for one squad) on the squad page.
 *
 * Items already downloaded are shown first; only when they run out is the next
 * page fetched, using the cursor from the server's `next` link.
 *
 * Live updates: check-ins arriving while the list is open wait behind a "Show 1
 * new check-in" button instead of pushing the list down while someone is reading
 * it; undone check-ins disappear.
 *
 * Accessibility: a labelled list; after "Load more" or "Show new check-ins", focus
 * moves to the first new item so keyboard and screen reader users carry on
 * reading where the new items start; loading, "caught up" and new check-ins are
 * announced (politely, without moving focus).
 */
export default function FeedList({
  squadId,
  step = 20,
  empty,
  label,
  idPrefix = 'feed',
  acceptLive = everything,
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
          setState({
            status: 'ready',
            items: page.results,
            next: page.next,
            shown: step,
            fresh: [],
          })
        }
      })
      .catch((err: unknown) => {
        if (!ignore) setState({ status: 'error', message: parseApiError(err).message ?? '' })
      })
    return () => {
      ignore = true
    }
  }, [squadId, step, attempt])

  useLiveEvent('feed.created', (item) => {
    if (!acceptLive(item)) return
    setState((current) => {
      if (current.status !== 'ready') return current
      const known = [...current.fresh, ...current.items].some((i) => i.id === item.id)
      return known ? current : { ...current, fresh: [item, ...current.fresh] }
    })
  })

  useLiveEvent('feed.deleted', ({ id }) => {
    setState((current) => {
      if (current.status !== 'ready') return current
      const index = current.items.findIndex((i) => i.id === id)
      return {
        ...current,
        items: current.items.filter((i) => i.id !== id),
        fresh: current.fresh.filter((i) => i.id !== id),
        shown: index !== -1 && index < current.shown ? current.shown - 1 : current.shown,
      }
    })
  })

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
      setState((current) =>
        current.status === 'ready' ? { ...current, shown: current.shown + step } : current,
      )
      focusItem(firstNew)
      return
    }
    setLoadingMore(true)
    setMoreError(null)
    try {
      const page = await getFeed({ squad: squadId, cursor: cursorFrom(state.next) })
      setState((current) => {
        if (current.status !== 'ready') return current
        const known = new Set(current.items.map((i) => i.id))
        const items = [...current.items, ...page.results.filter((i) => !known.has(i.id))]
        return { ...current, items, next: page.next, shown: current.shown + step }
      })
      const items = [...state.items, ...page.results]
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

  const { fresh } = state

  function showFresh() {
    if (state.status !== 'ready' || fresh.length === 0) return
    setState({
      ...state,
      items: [...fresh, ...state.items],
      shown: state.shown + fresh.length,
      fresh: [],
    })
    focusItem(fresh[0])
  }

  const freshBox = (
    <>
      {/* Read out politely when check-ins arrive; never moves focus. */}
      <div aria-live="polite" className="sr-only">
        {fresh.length > 0 ? `${newText(fresh.length)}. Use “Show” at the top of the list.` : ''}
      </div>
      {fresh.length > 0 && (
        <Button variant="secondary" onClick={showFresh} className={styles.fresh}>
          Show {newText(fresh.length)}
        </Button>
      )}
    </>
  )

  if (state.items.length === 0) {
    return (
      <>
        {freshBox}
        {fresh.length === 0 && <div className={styles.emptyBox}>{empty}</div>}
      </>
    )
  }

  const visible = state.items.slice(0, state.shown)
  const hasMore = state.shown < state.items.length || state.next !== null

  return (
    <>
      {freshBox}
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
