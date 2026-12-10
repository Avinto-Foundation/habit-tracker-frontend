import { act, waitFor } from '@testing-library/react'
import { expect } from 'vitest'
import type { LiveEvent } from '../api/types'
import { liveSocket, server } from './server'

/**
 * A pretend WebSocket for testing LiveConnection on its own (passed in as
 * `createSocket`). The test plays the server: `socket.open()`, `socket.push({...})`,
 * `socket.drop()`. Page tests use `waitForLive` / `pushLive` below instead.
 */
export class FakeWebSocket {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSING = 2
  static readonly CLOSED = 3

  /** Every socket the app opened, oldest first. */
  static instances: FakeWebSocket[] = []

  readonly url: string
  readyState = FakeWebSocket.CONNECTING
  /** What the app sent (parsed JSON). */
  sent: unknown[] = []
  /** The code the app closed it with, if it did. */
  closedWith: number | null = null
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null

  constructor(url: string) {
    this.url = url
    FakeWebSocket.instances.push(this)
  }

  send(data: string) {
    this.sent.push(JSON.parse(data))
  }

  close(code = 1000) {
    if (this.readyState === FakeWebSocket.CLOSED) return
    this.readyState = FakeWebSocket.CLOSED
    this.closedWith = code
    this.onclose?.({ code } as CloseEvent)
  }

  // --- The server's side ---

  open() {
    this.readyState = FakeWebSocket.OPEN
    this.onopen?.(new Event('open'))
  }

  push(message: LiveEvent | Record<string, unknown> | string) {
    const data = typeof message === 'string' ? message : JSON.stringify(message)
    this.onmessage?.({ data } as MessageEvent)
  }

  /** The connection drops (network, server restart…). */
  drop(code = 1006) {
    this.readyState = FakeWebSocket.CLOSED
    this.onclose?.({ code } as CloseEvent)
  }

  static reset() {
    FakeWebSocket.instances = []
  }

  static latest(): FakeWebSocket | undefined {
    return FakeWebSocket.instances.at(-1)
  }
}

/** What happened on the live WebSocket during one test (see `watchLive`). */
export interface LiveWatch {
  /** The address of each connection the app opened. */
  urls: string[]
  /** How many are open right now. */
  open: number
}

/**
 * Start watching the live WebSocket (MSW plays the server). Call before
 * rendering. Connections from earlier tests aren't counted.
 */
export function watchLive(): LiveWatch {
  const watch: LiveWatch = { urls: [], open: 0 }
  server.use(
    liveSocket.addEventListener('connection', ({ client }) => {
      watch.urls.push(client.url.toString())
      watch.open += 1
      client.addEventListener('close', () => {
        watch.open -= 1
      })
    }),
  )
  return watch
}

/** Wait until the app has its live connection open. */
export async function waitForLive(watch: LiveWatch) {
  await waitFor(() => expect(watch.open).toBeGreaterThan(0))
}

/** The "server" pushes a live event to the app. */
export async function pushLive(event: LiveEvent) {
  await act(async () => {
    liveSocket.broadcast(JSON.stringify(event))
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}
