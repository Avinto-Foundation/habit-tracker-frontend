import { http, HttpResponse } from 'msw'
import type { GitHubLinkedHabit, GitHubStatus } from '../api/types'
import { apiUrl, githubOff, server } from './server'

export const AUTHORIZE_URL = 'https://github.com/login/oauth/authorize?client_id=abc&state=s1'

/** GitHub connected as @octo, synced at 08:00 on 20 Nov. Pass fields to change. */
export function makeGitHub(overrides: Partial<GitHubStatus> = {}): GitHubStatus {
  return {
    ...githubOff,
    available: true,
    connected: true,
    login: 'octo',
    profile_url: 'https://github.com/octo',
    connected_at: '2026-11-19T08:00:00Z',
    last_synced_at: '2026-11-20T08:00:00Z',
    ...overrides,
  }
}

/** GitHub can be connected, but isn't yet. */
export const githubNotConnected: GitHubStatus = { ...githubOff, available: true }

interface FakeGitHubOptions {
  /** New check-ins POST /github/sync/ reports. */
  created?: number
  /** POST /github/connect/ answers 503 (switched off). */
  connectFails?: boolean
  /** PUT /habits/<id>/github/ answers 400 with this `repo` error. */
  repoError?: string
  /** POST /github/connect/finish/ answers 400 with this body. */
  finishError?: Record<string, string[] | string>
}

/**
 * Fake every GitHub endpoint, starting from `initial`. Returns what the app sent,
 * to check in tests.
 */
export function fakeGitHub(initial: GitHubStatus, options: FakeGitHubOptions = {}) {
  let current = initial
  const sent = {
    connects: 0,
    finishes: [] as { code: string; state: string }[],
    syncs: 0,
    disconnects: 0,
    links: [] as { habit: number; repo: string }[],
    unlinks: [] as number[],
  }
  server.use(
    http.get(apiUrl('/github/'), () => HttpResponse.json(current)),
    http.post(apiUrl('/github/connect/'), () => {
      sent.connects += 1
      if (options.connectFails) {
        return HttpResponse.json(
          { detail: "Connecting GitHub isn't set up on this server." },
          { status: 503 },
        )
      }
      return HttpResponse.json({ authorize_url: AUTHORIZE_URL })
    }),
    http.post(apiUrl('/github/connect/finish/'), async ({ request }) => {
      sent.finishes.push((await request.json()) as { code: string; state: string })
      if (options.finishError) return HttpResponse.json(options.finishError, { status: 400 })
      current = makeGitHub({ last_synced_at: null })
      return HttpResponse.json(current)
    }),
    http.post(apiUrl('/github/sync/'), () => {
      sent.syncs += 1
      current = { ...current, last_synced_at: '2026-11-20T09:00:00Z' }
      return HttpResponse.json({ created: options.created ?? 0, status: current })
    }),
    http.delete(apiUrl('/github/'), () => {
      sent.disconnects += 1
      current = { ...githubNotConnected }
      return new HttpResponse(null, { status: 204 })
    }),
    http.put(apiUrl('/habits/:id/github/'), async ({ params, request }) => {
      const { repo } = (await request.json()) as { repo: string }
      const habit = Number(params.id)
      sent.links.push({ habit, repo })
      if (options.repoError) {
        return HttpResponse.json({ repo: [options.repoError] }, { status: 400 })
      }
      const linked: GitHubLinkedHabit = { habit, name: 'Habit', icon: '✅', repo }
      current = {
        ...current,
        habits: [...current.habits.filter((h) => h.habit !== habit), linked],
      }
      return HttpResponse.json({ habit, repo })
    }),
    http.delete(apiUrl('/habits/:id/github/'), ({ params }) => {
      const habit = Number(params.id)
      sent.unlinks.push(habit)
      current = { ...current, habits: current.habits.filter((h) => h.habit !== habit) }
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return sent
}
