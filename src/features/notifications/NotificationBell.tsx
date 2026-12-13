import { Bell, Flame } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { cursorFrom } from '../../api/feed'
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api/notifications'
import type { AppNotification } from '../../api/types'
import Alert from '../../components/Alert'
import Avatar from '../../components/Avatar'
import Button from '../../components/Button'
import { useLiveEvent } from '../../hooks/useLiveEvent'
import { fullDateTime, timeAgo } from '../feed/feedText'
import { badgeText } from './notificationText'
import styles from './Notifications.module.css'

const asRead = (item: AppNotification): AppNotification => ({ ...item, read: true })

/**
 * The bell in the header: the number of unread notifications, and a panel with
 * the list (friend requests, squad invites, reactions, nudges...).
 *
 * - The unread number is loaded once, then kept up to date by live events.
 * - The list is (re)loaded each time the panel opens, 20 at a time ("Load more").
 * - Opening a notification marks it read and goes to its page.
 *
 * Accessibility (disclosure pattern, like the account menu): the button's name says
 * how many are unread ("Notifications, 3 unread"); `aria-expanded` says whether
 * the panel is open; Esc closes it and puts focus back on the bell; clicking
 * outside or opening a page closes it. Unread ones have a dot **and** bold text
 * (not colour alone) and start with "Unread:" for screen readers. New ones are
 * announced politely, without moving focus (nudges aren't, because NudgeToasts
 * already announces them).
 */
export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(0)
  const [items, setItems] = useState<AppNotification[]>([])
  const [next, setNext] = useState<string | null>(null)
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [loadingMore, setLoadingMore] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const panelId = useId()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const location = useLocation()

  // Close when another page opens (e.g. after opening a notification).
  const [lastPath, setLastPath] = useState(location.pathname)
  if (location.pathname !== lastPath) {
    setLastPath(location.pathname)
    setOpen(false)
  }

  function refreshCount() {
    getUnreadCount()
      .then(setCount)
      .catch(() => {}) // the bell just keeps its number
  }

  // The number on the bell, once (live events keep it up to date).
  useEffect(refreshCount, [])

  // Close on a click outside.
  useEffect(() => {
    if (!open) return
    function handleClick(event: MouseEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  useLiveEvent('notification.created', (notification) => {
    setItems((list) => [notification, ...list.filter((item) => item.id !== notification.id)])
    if (!notification.read) setCount((current) => current + 1)
    if (notification.type !== 'nudge') setAnnouncement(`New notification: ${notification.text}`)
  })

  useLiveEvent('notification.deleted', ({ id, read }) => {
    setItems((list) => list.filter((item) => item.id !== id))
    if (!read) setCount((current) => Math.max(0, current - 1))
  })

  // Read here or in another tab: the server's number is the truth.
  useLiveEvent('notifications.read', ({ ids }) => {
    setItems((list) => list.map((item) => (ids.includes(item.id) ? asRead(item) : item)))
    refreshCount()
  })

  async function load() {
    setProblem(null)
    // Opening again keeps showing the list while it refreshes.
    setStatus((current) => (current === 'ready' ? current : 'loading'))
    try {
      const [page, unread] = await Promise.all([getNotifications(), getUnreadCount()])
      setItems(page.results)
      setNext(page.next)
      setCount(unread)
      setStatus('ready')
    } catch {
      setStatus((current) => (current === 'ready' ? current : 'error'))
    }
  }

  function toggle() {
    const opening = !open
    setOpen(opening)
    if (opening) void load()
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      event.stopPropagation()
      setOpen(false)
      buttonRef.current?.focus()
    }
  }

  function openItem(notification: AppNotification) {
    setOpen(false)
    if (notification.read) return
    setItems((list) => list.map((item) => (item.id === notification.id ? asRead(item) : item)))
    setCount((current) => Math.max(0, current - 1))
    markNotificationRead(notification.id).catch(() => {}) // stays unread on the server; harmless
  }

  async function readAll() {
    setProblem(null)
    try {
      await markAllNotificationsRead()
      setItems((list) => list.map(asRead))
      setCount(0)
    } catch {
      setProblem("Couldn't mark them as read. Please try again.")
    }
  }

  async function loadMore() {
    setProblem(null)
    setLoadingMore(true)
    try {
      const page = await getNotifications(cursorFrom(next))
      setItems((list) => [
        ...list,
        ...page.results.filter((item) => !list.some((shown) => shown.id === item.id)),
      ])
      setNext(page.next)
    } catch {
      setProblem("Couldn't load more notifications. Please try again.")
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <div ref={wrapperRef} className={styles.wrapper} onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.bell}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <Bell size={20} aria-hidden="true" />
        <span className="sr-only">Notifications{count > 0 ? `, ${count} unread` : ''}</span>
        {count > 0 && (
          <span className={styles.badge} aria-hidden="true">
            {badgeText(count)}
          </span>
        )}
      </button>

      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>

      <div id={panelId} className={styles.panel} hidden={!open}>
        <div className={styles.top}>
          <h2 className={styles.title}>Notifications</h2>
          {status === 'ready' && count > 0 && (
            <button type="button" className={styles.textButton} onClick={() => void readAll()}>
              Mark all as read
            </button>
          )}
        </div>

        {problem && <Alert>{problem}</Alert>}

        {status === 'loading' && <p className={styles.note}>Loading notifications…</p>}

        {status === 'error' && (
          <div className={styles.error}>
            <Alert>Couldn't load your notifications.</Alert>
            <Button variant="secondary" onClick={() => void load()}>
              Try again
            </Button>
          </div>
        )}

        {status === 'ready' && items.length === 0 && (
          <p className={styles.note}>No notifications yet</p>
        )}

        {status === 'ready' && items.length > 0 && (
          <ul className={styles.list} aria-label="Notifications">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  to={item.link}
                  className={`${styles.item} ${item.read ? '' : styles.unread}`}
                  onClick={() => openItem(item)}
                >
                  {item.actor ? (
                    <Avatar user={item.actor} size={36} />
                  ) : (
                    // From the app itself (e.g. a challenge result): the app's flame.
                    <span className={styles.appIcon} aria-hidden="true">
                      <Flame size={20} />
                    </span>
                  )}
                  <span className={styles.body}>
                    {!item.read && <span className="sr-only">Unread: </span>}
                    <span className={styles.text}>{item.text}</span>{' '}
                    <time
                      dateTime={item.created_at}
                      title={fullDateTime(item.created_at)}
                      className={styles.time}
                    >
                      {timeAgo(item.created_at)}
                    </time>
                  </span>
                  {!item.read && <span className={styles.dot} aria-hidden="true" />}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {status === 'ready' && next && (
          <Button
            variant="secondary"
            fullWidth
            loading={loadingMore}
            loadingText="Loading…"
            onClick={() => void loadMore()}
          >
            Load more
          </Button>
        )}
      </div>
    </div>
  )
}
