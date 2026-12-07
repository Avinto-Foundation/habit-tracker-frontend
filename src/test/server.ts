import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { API_BASE_URL } from '../api/client'
import type { InviteLink, Today, User } from '../api/types'

/** Full URL of a backend endpoint, e.g. `apiUrl('/auth/login/')`. */
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`
}

/** My invite link, as GET /invite-link/ returns it. */
export const sampleInviteLink: InviteLink = {
  code: 'k3J9xQ2mZr8T',
  url: 'http://localhost:5173/invite/k3J9xQ2mZr8T',
  created_at: '2026-12-05T08:00:00Z',
}

/** An empty Today page (no habits yet). */
export const emptyToday: Today = {
  date: '2026-11-20',
  summary: { done: 0, total: 0 },
  due: [],
  not_due: [],
}

/**
 * A fake backend for tests (Mock Service Worker). It catches requests the app
 * makes and answers with whatever each test sets up with `server.use(...)`.
 * Any request a test didn't set up makes the test fail, so nothing slips through.
 *
 * One answer is set up for every test: the home page's GET /habits/today/ (no
 * habits), because many tests end on the home page (e.g. after logging in).
 * Tests about the Today page replace it with `server.use(...)`.
 *
 * The same goes for my invite link (GET /invite-link/), shown on the Friends page,
 * and the feed (GET /feed/, empty), shown on the Feed and squad pages, and the
 * nudges I received (GET /nudges/, none), shown on the Today page.
 */
export const server = setupServer(
  http.get(apiUrl('/habits/today/'), () => HttpResponse.json(emptyToday)),
  http.get(apiUrl('/invite-link/'), () => HttpResponse.json(sampleInviteLink)),
  http.get(apiUrl('/feed/'), () => HttpResponse.json({ next: null, previous: null, results: [] })),
  http.get(apiUrl('/nudges/'), () => HttpResponse.json([])),
)

/** A sample user, as the backend would send it. */
export const testUser: User = {
  id: 1,
  full_name: 'Sam Adhikari',
  username: 'sam',
  email: 'sam@example.com',
  timezone: 'Asia/Kathmandu',
  bio: '',
  avatar: null,
  date_joined: '2026-11-18T08:00:00Z',
}
