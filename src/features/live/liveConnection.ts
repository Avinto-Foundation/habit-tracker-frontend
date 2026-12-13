import type { LiveEvent, LiveEventType } from '../../api/types'

/** How long to wait before reconnecting: 1s, 2s, 5s, 10s, then every 30s. */
export const RETRY_DELAYS = [1_000, 2_000, 5_000, 10_000, 30_000] as const

/** A ping this often keeps the connection from being closed for being idle. */
export const PING_EVERY = 30_000

/** WebSocket.OPEN */
const OPEN = 1

export interface LiveConnectionOptions {
  /** A fresh one-time ticket (one per connection). */
  getTicket: () => Promise<string>
  /** The WebSocket address for a ticket. */
  makeUrl: (ticket: string) => string
  /** Called for every event the server sends. */
  onEvent: (event: LiveEvent) => void
  delays?: readonly number[]
  /** Opens the socket (tests pass a pretend one). */
  createSocket?: (url: string) => WebSocket
}

/**
 * One live connection to the server, kept open while it runs.
 *
 * - Every (re)connection gets a new ticket first (tickets work only once).
 * - If the connection drops, it tries again after 1s, 2s, 5s, 10s, then every
 *   30s, so a server that's down isn't flooded. When the tab is shown again or
 *   the network comes back, it tries straight away.
 * - A ping every 30 seconds keeps it open.
 *
 * No React here, so it can be tested on its own; LiveProvider runs it.
 */
export class LiveConnection {
  private readonly options: LiveConnectionOptions
  private socket: WebSocket | null = null
  private running = false
  private connecting = false
  private attempt = 0
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private pingTimer: ReturnType<typeof setInterval> | undefined

  constructor(options: LiveConnectionOptions) {
    this.options = options
  }

  start() {
    if (this.running) return
    this.running = true
    window.addEventListener('online', this.wake)
    document.addEventListener('visibilitychange', this.wake)
    void this.connect()
  }

  stop() {
    this.running = false
    window.removeEventListener('online', this.wake)
    document.removeEventListener('visibilitychange', this.wake)
    clearTimeout(this.retryTimer)
    clearInterval(this.pingTimer)
    const socket = this.socket
    this.socket = null
    if (socket) {
      socket.onopen = null
      socket.onmessage = null
      socket.onclose = null
      socket.close(1000)
    }
  }

  /** Back on the tab or online again: don't wait for the next try. */
  private readonly wake = () => {
    if (!this.running || this.socket || this.connecting) return
    if (document.visibilityState === 'hidden') return
    clearTimeout(this.retryTimer)
    this.retryTimer = undefined
    void this.connect()
  }

  private async connect() {
    if (!this.running || this.socket || this.connecting) return
    this.connecting = true
    let ticket: string
    try {
      ticket = await this.options.getTicket()
    } catch {
      // Offline, or the server is down. (If the login has expired, the app logs
      // out, which stops this connection.)
      this.connecting = false
      this.retry()
      return
    }
    this.connecting = false
    if (!this.running) return

    const url = this.options.makeUrl(ticket)
    const socket = this.options.createSocket ? this.options.createSocket(url) : new WebSocket(url)
    this.socket = socket
    socket.onopen = () => {
      this.attempt = 0
      clearInterval(this.pingTimer)
      this.pingTimer = setInterval(() => {
        if (socket.readyState === OPEN) socket.send(JSON.stringify({ type: 'ping' }))
      }, PING_EVERY)
    }
    socket.onmessage = (message: MessageEvent) => {
      let event: unknown
      try {
        event = JSON.parse(String(message.data))
      } catch {
        return
      }
      if (isEvent(event)) this.options.onEvent(event)
    }
    socket.onclose = () => {
      clearInterval(this.pingTimer)
      if (this.socket === socket) this.socket = null
      this.retry()
    }
  }

  private retry() {
    if (!this.running) return
    const delays = this.options.delays ?? RETRY_DELAYS
    const delay = delays[Math.min(this.attempt, delays.length - 1)]
    this.attempt += 1
    clearTimeout(this.retryTimer)
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined
      void this.connect()
    }, delay)
  }
}

/** Every event the app knows. Typed, so a new event type can't be forgotten here. */
const EVENT_TYPES: Record<LiveEventType, true> = {
  'feed.created': true,
  'feed.deleted': true,
  'reactions.updated': true,
  'nudge.received': true,
  'notification.created': true,
  'notification.deleted': true,
  'notifications.read': true,
  'challenge.progress': true,
}

/** Only the events we know (not "pong", and nothing unexpected). */
function isEvent(value: unknown): value is LiveEvent {
  if (typeof value !== 'object' || value === null) return false
  const { type, data } = value as { type?: unknown; data?: unknown }
  return (
    typeof type === 'string' &&
    Object.hasOwn(EVENT_TYPES, type) &&
    typeof data === 'object' &&
    data !== null
  )
}
