import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { apiUrl, server } from '../test/server'
import { getWsTicket, liveSocketUrl } from './live'

describe('live API calls', () => {
  it('getWsTicket() asks for a ticket', async () => {
    server.use(
      http.post(apiUrl('/ws-ticket/'), () =>
        HttpResponse.json({ ticket: 'abc123', expires_at: '2026-12-10T08:00:30Z' }),
      ),
    )

    expect(await getWsTicket()).toBe('abc123')
  })

  it('liveSocketUrl() turns the API address into the WebSocket address', () => {
    expect(liveSocketUrl('abc', 'http://localhost:8000/api')).toBe(
      'ws://localhost:8000/ws/?ticket=abc',
    )
    expect(liveSocketUrl('abc', 'https://api.habitsquad.app/api/')).toBe(
      'wss://api.habitsquad.app/ws/?ticket=abc',
    )
    expect(liveSocketUrl('a+b/c', 'http://localhost:8000/api')).toBe(
      'ws://localhost:8000/ws/?ticket=a%2Bb%2Fc',
    )
  })
})
