import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeWebSocket } from '../../test/live'
import { LiveConnection, PING_EVERY } from './liveConnection'

/** Let pending promises (getting a ticket) finish. */
const settle = () => vi.advanceTimersByTimeAsync(0)

function setup(getTicket = vi.fn(() => Promise.resolve('t1'))) {
  const onEvent = vi.fn()
  const connection = new LiveConnection({
    getTicket,
    makeUrl: (ticket) => `ws://test/ws/?ticket=${ticket}`,
    onEvent,
    createSocket: (url) => new FakeWebSocket(url) as unknown as WebSocket,
  })
  return { connection, onEvent, getTicket }
}

const sockets = () => FakeWebSocket.instances

describe('LiveConnection', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    FakeWebSocket.reset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('connects with a fresh ticket and passes events on', async () => {
    const { connection, onEvent } = setup()
    connection.start()
    await settle()

    expect(sockets()).toHaveLength(1)
    expect(sockets()[0].url).toBe('ws://test/ws/?ticket=t1')
    sockets()[0].open()
    sockets()[0].push({ type: 'feed.deleted', data: { id: 4 } })

    expect(onEvent).toHaveBeenCalledWith({ type: 'feed.deleted', data: { id: 4 } })
    connection.stop()
  })

  it('ignores pongs, unknown events and broken messages', async () => {
    const { connection, onEvent } = setup()
    connection.start()
    await settle()
    sockets()[0].open()

    sockets()[0].push({ type: 'pong' })
    sockets()[0].push({ type: 'something.else', data: {} })
    sockets()[0].push('not json')

    expect(onEvent).not.toHaveBeenCalled()
    connection.stop()
  })

  it('pings every 30 seconds while open', async () => {
    const { connection } = setup()
    connection.start()
    await settle()
    sockets()[0].open()

    await vi.advanceTimersByTimeAsync(PING_EVERY * 2)

    expect(sockets()[0].sent).toEqual([{ type: 'ping' }, { type: 'ping' }])
    connection.stop()
  })

  it('reconnects after a drop, waiting longer each time, with a new ticket', async () => {
    const getTicket = vi.fn().mockResolvedValueOnce('t1').mockResolvedValueOnce('t2')
    getTicket.mockResolvedValue('t3')
    const { connection } = setup(getTicket)
    connection.start()
    await settle()

    sockets()[0].drop()
    await vi.advanceTimersByTimeAsync(999)
    expect(sockets()).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(sockets()).toHaveLength(2)
    expect(sockets()[1].url).toBe('ws://test/ws/?ticket=t2')

    // Dropped again without ever opening: the next wait is longer (2s).
    sockets()[1].drop()
    await vi.advanceTimersByTimeAsync(1_999)
    expect(sockets()).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(sockets()).toHaveLength(3)
    connection.stop()
  })

  it('starts the waits again after a connection worked', async () => {
    const { connection } = setup()
    connection.start()
    await settle()
    sockets()[0].drop()
    await vi.advanceTimersByTimeAsync(1_000)
    sockets()[1].open()

    sockets()[1].drop()
    await vi.advanceTimersByTimeAsync(1_000)

    expect(sockets()).toHaveLength(3)
    connection.stop()
  })

  it('tries again later when the ticket can’t be fetched', async () => {
    const getTicket = vi.fn().mockRejectedValueOnce(new Error('offline'))
    getTicket.mockResolvedValue('t2')
    const { connection } = setup(getTicket)
    connection.start()
    await settle()
    expect(sockets()).toHaveLength(0)

    await vi.advanceTimersByTimeAsync(1_000)

    expect(sockets()).toHaveLength(1)
    connection.stop()
  })

  it('reconnects at once when the network comes back', async () => {
    const { connection } = setup()
    connection.start()
    await settle()
    sockets()[0].drop()

    window.dispatchEvent(new Event('online'))
    await settle()

    expect(sockets()).toHaveLength(2)
    connection.stop()
  })

  it('stop() closes the socket and never reconnects', async () => {
    const { connection } = setup()
    connection.start()
    await settle()
    sockets()[0].open()

    connection.stop()
    await vi.advanceTimersByTimeAsync(60_000)

    expect(sockets()[0].closedWith).toBe(1000)
    expect(sockets()).toHaveLength(1)
  })
})
