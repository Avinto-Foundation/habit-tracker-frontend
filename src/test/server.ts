import { http, HttpResponse, ws } from 'msw'
import { setupServer } from 'msw/node'
import { API_BASE_URL } from '../api/client'
import type { GitHubStatus, InviteLink, MyBadges, PremiumStatus, Today, User } from '../api/types'

/** Full URL of a backend endpoint, e.g. `apiUrl('/auth/login/')`. */
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`
}

/**
 * The live updates WebSocket. Tests play the server with it (see test/live.ts).
 * The address is the one the app builds from the API address; the ticket in the
 * query string doesn't matter for matching.
 */
export const liveSocket = ws.link('ws://localhost:8000/ws/')

/** My invite link, as GET /invite-link/ returns it. */
export const sampleInviteLink: InviteLink = {
  code: 'k3J9xQ2mZr8T',
  url: 'http://localhost:5173/invite/k3J9xQ2mZr8T',
  created_at: '2026-12-05T08:00:00Z',
}

/** GitHub when the server can't connect it (no GitHub app set up). */
export const githubOff: GitHubStatus = {
  available: false,
  connected: false,
  login: null,
  profile_url: null,
  connected_at: null,
  last_synced_at: null,
  last_sync_error: '',
  habits: [],
}

/** GET /premium/ by default: the free plan, nothing used yet. */
export const freePlan: PremiumStatus = {
  is_premium: false,
  premium_until: null,
  limits: { habits: { used: 0, limit: 5 }, squads: { used: 0, limit: 2 } },
  free_limits: { habits: 5, squads: 2 },
  plans: [
    { key: 'monthly', name: 'Monthly', amount: 150, days: 30 },
    { key: 'yearly', name: 'Yearly', amount: 1500, days: 365 },
  ],
}

/** A new user's points and badges (GET /badges/): nothing earned yet. */
export const noBadges: MyBadges = {
  points: 0,
  level: 1,
  level_points: 0,
  next_level_points: 100,
  badges: [],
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
 * nudges I received (GET /nudges/, none), shown on the Today page, and a ticket
 * for the live updates WebSocket (POST /ws-ticket/), asked for on every page
 * while logged in, and the WebSocket itself (accepted; nothing is sent), and the
 * number on the notifications bell (GET /notifications/unread-count/, 0), and my
 * reminder settings (GET /auth/me/reminders/, on at 20:00), shown on the Profile page,
 * and challenges (none: GET /challenges/mine/ on the Today page and
 * GET /squads/<id>/challenges/ on squad pages), and GitHub (GET /github/, switched
 * off), shown on the Profile page and habit pages, and my points and badges
 * (GET /badges/, level 1, none listed), shown on the Today and Profile pages.
 */
export const server = setupServer(
  http.get(apiUrl('/habits/today/'), () => HttpResponse.json(emptyToday)),
  http.get(apiUrl('/invite-link/'), () => HttpResponse.json(sampleInviteLink)),
  http.get(apiUrl('/feed/'), () => HttpResponse.json({ next: null, previous: null, results: [] })),
  http.get(apiUrl('/nudges/'), () => HttpResponse.json([])),
  http.get(apiUrl('/notifications/unread-count/'), () => HttpResponse.json({ count: 0 })),
  http.get(apiUrl('/challenges/mine/'), () => HttpResponse.json([])),
  http.get(apiUrl('/squads/:id/challenges/'), () => HttpResponse.json([])),
  http.get(apiUrl('/auth/me/reminders/'), () =>
    HttpResponse.json({ enabled: true, time: '20:00' }),
  ),
  http.get(apiUrl('/github/'), () => HttpResponse.json(githubOff)),
  http.get(apiUrl('/badges/'), () => HttpResponse.json(noBadges)),
  // The Profile page shows my plan: free by default.
  http.get(apiUrl('/premium/'), () => HttpResponse.json(freePlan)),
  http.post(apiUrl('/ws-ticket/'), () =>
    HttpResponse.json({ ticket: 'test-ticket', expires_at: '2026-12-10T08:00:30Z' }),
  ),
  liveSocket.addEventListener('connection', () => {}),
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
  role: 'member',
  is_premium: false,
  premium_until: null,
}
