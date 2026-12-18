import { http, HttpResponse } from 'msw'
import type {
  AdminReport,
  AdminStats,
  NumberedPage,
  ReportAction,
  StaffUser,
  User,
} from '../api/types'
import { AARAV, MAYA } from './friends'
import { apiUrl, server, testUser } from './server'

export const MODERATOR: User = { ...testUser, role: 'moderator' }
export const ADMIN: User = { ...testUser, role: 'admin' }

/** A report: by default Maya reported Aarav's "Run" check-in as spam. */
export function makeReport(id: number, overrides: Partial<AdminReport> = {}): AdminReport {
  return {
    id,
    reason: 'spam',
    reason_label: 'Spam',
    note: '',
    status: 'open',
    action: '',
    reporter: MAYA,
    reported_user: {
      id: 2,
      username: AARAV.username,
      full_name: AARAV.full_name,
      avatar: null,
      role: 'member',
      is_active: true,
    },
    feed_item: { id: 50, text: 'Check-in: Run (20 Nov)', exists: true },
    created_at: '2026-12-01T08:00:00Z',
    handled_by: null,
    handled_at: null,
    resolution_note: '',
    ...overrides,
  }
}

/** Someone in the admin user list: by default Aarav, an active member. */
export function makeStaffUser(id: number, overrides: Partial<StaffUser> = {}): StaffUser {
  return {
    id,
    username: AARAV.username,
    full_name: AARAV.full_name,
    avatar: null,
    role: 'member',
    is_active: true,
    email: 'aarav@example.com',
    date_joined: '2026-11-01T08:00:00Z',
    last_login: null,
    habit_count: 2,
    open_report_count: 0,
    ...overrides,
  }
}

function page<T>(results: T[], count = results.length): NumberedPage<T> {
  return { count, next: null, previous: null, results }
}

/**
 * Fake GET /admin/reports/ (the reports given, whatever the filter) and the resolve
 * endpoint (closes the report with that action, or answers 400 with `error`).
 * Returns what the app sent.
 */
export function fakeReports(reports: AdminReport[], options: { error?: string } = {}) {
  let current = reports
  const sent = { queries: [] as URLSearchParams[], resolved: [] as [number, ReportAction][] }
  server.use(
    http.get(apiUrl('/admin/reports/'), ({ request }) => {
      const params = new URL(request.url).searchParams
      sent.queries.push(params)
      const status = params.get('status')
      const shown = status === 'all' ? current : current.filter((r) => r.status === status)
      return HttpResponse.json(page(shown))
    }),
    http.post(apiUrl('/admin/reports/:id/resolve/'), async ({ params, request }) => {
      const id = Number(params.id)
      const { action } = (await request.json()) as { action: ReportAction }
      sent.resolved.push([id, action])
      if (options.error) return HttpResponse.json({ detail: options.error }, { status: 400 })
      current = current.map((r) =>
        r.id === id ? { ...r, status: action === 'dismiss' ? 'dismissed' : 'resolved', action } : r,
      )
      return HttpResponse.json(current.find((r) => r.id === id))
    }),
  )
  return sent
}

/** Fake GET and PATCH /admin/users/. Returns what the app sent. */
export function fakeStaffUsers(users: StaffUser[], options: { error?: string } = {}) {
  let current = users
  const sent = { queries: [] as URLSearchParams[], updates: [] as [number, unknown][] }
  server.use(
    http.get(apiUrl('/admin/users/'), ({ request }) => {
      sent.queries.push(new URL(request.url).searchParams)
      return HttpResponse.json(page(current))
    }),
    http.patch(apiUrl('/admin/users/:id/'), async ({ params, request }) => {
      const id = Number(params.id)
      const changes = (await request.json()) as Partial<StaffUser>
      sent.updates.push([id, changes])
      if (options.error) return HttpResponse.json({ detail: options.error }, { status: 400 })
      current = current.map((u) => (u.id === id ? { ...u, ...changes } : u))
      return HttpResponse.json(current.find((u) => u.id === id))
    }),
  )
  return sent
}

export const STATS: AdminStats = {
  users: { total: 120, active: 118, active_last_7_days: 64, new_last_7_days: 9, deactivated: 2 },
  checkins: { last_24_hours: 210, last_7_days: 1450, total: 12034 },
  squads: 14,
  challenges: { active: 3, total: 11 },
  open_reports: 4,
  pledges: {
    pending: { count: 1, amount: 100 },
    paid: { count: 5, amount: 2500 },
    failed: { count: 0, amount: 0 },
    refund_due: { count: 0, amount: 0 },
    refunded: { count: 2, amount: 600 },
    forfeited: { count: 1, amount: 500 },
  },
}

export function fakeStats(stats: AdminStats = STATS) {
  server.use(http.get(apiUrl('/admin/stats/'), () => HttpResponse.json(stats)))
}

/** Fake POST /reports/ (201, or 400 with `error`). Returns the bodies the app sent. */
export function fakeCreateReport(options: { error?: string } = {}) {
  const sent: unknown[] = []
  server.use(
    http.post(apiUrl('/reports/'), async ({ request }) => {
      sent.push(await request.json())
      if (options.error) return HttpResponse.json({ detail: options.error }, { status: 400 })
      return HttpResponse.json(
        { id: 1, reason: 'spam', status: 'open', created_at: '2026-12-01T08:00:00Z' },
        { status: 201 },
      )
    }),
  )
  return sent
}
