import { API_BASE_URL, api } from './client'

interface WsTicket {
  ticket: string
  expires_at: string
}

/** POST /ws-ticket/: a one-time ticket (30 seconds) for opening the live WebSocket. */
export async function getWsTicket(): Promise<string> {
  const response = await api.post<WsTicket>('/ws-ticket/')
  return response.data.ticket
}

/**
 * The WebSocket address for a ticket, from the API address:
 * `http://localhost:8000/api` → `ws://localhost:8000/ws/?ticket=…` (https → wss).
 */
export function liveSocketUrl(ticket: string, base: string = API_BASE_URL): string {
  const url = new URL(base)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = `${url.pathname.replace(/\/api\/?$/, '')}/ws/`
  url.search = `?ticket=${encodeURIComponent(ticket)}`
  return url.toString()
}
