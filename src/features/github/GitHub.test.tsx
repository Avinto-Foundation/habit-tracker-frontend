import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import type { CheckIn } from '../../api/types'
import { expectNoAxeViolations } from '../../test/axe'
import { AUTHORIZE_URL, fakeGitHub, githubNotConnected, makeGitHub } from '../../test/github'
import { fakeHabitPage, makeCheckIn, makeHabit } from '../../test/habits'
import { renderApp } from '../../test/renderApp'
import { apiUrl, githubOff, server, testUser } from '../../test/server'
import { startLoggedIn } from '../../test/session'
import { browser } from './browser'
import { repoText, syncText } from './githubText'

/** Open Profile and return the GitHub section, once it has loaded. */
async function openProfile() {
  startLoggedIn()
  const view = renderApp('/profile')
  await screen.findByRole('heading', { level: 1, name: testUser.full_name })
  const region = within(screen.getByRole('region', { name: 'GitHub' }))
  await waitFor(() => expect(region.queryByText('Checking GitHub…')).not.toBeInTheDocument())
  return { region, view }
}

// Created on 10 Nov, so yesterday (19 Nov) can still be ticked off.
const CODE = makeHabit({ id: 7, name: 'Code', icon: '💻', created_at: '2026-11-10T08:00:00Z' })

/** Open the "Code" habit's page; returns how often its check-ins were loaded. */
async function openHabit(recent: CheckIn[] = []) {
  startLoggedIn()
  fakeHabitPage(CODE, undefined, recent)
  let checkinLoads = 0
  server.use(
    http.get(apiUrl(`/habits/${CODE.id}/checkins/`), () => {
      checkinLoads += 1
      return HttpResponse.json(recent)
    }),
  )
  const view = renderApp(`/habits/${CODE.id}`)
  await screen.findByRole('heading', { level: 1, name: 'Code' })
  return { view, checkinLoads: () => checkinLoads }
}

const linkedCode = (repo = '') =>
  makeGitHub({ habits: [{ habit: 7, name: 'Code', icon: '💻', repo }] })

describe('GitHub text', () => {
  it('names the repository, or any', () => {
    expect(repoText('octo/app')).toBe('octo/app')
    expect(repoText('')).toBe('any repository')
  })

  it('says what a sync found', () => {
    const status = makeGitHub()
    expect(syncText({ created: 0, status })).toBe('Synced. No new pushes to check in.')
    expect(syncText({ created: 1, status })).toBe('Synced. 1 new check-in from GitHub.')
    expect(syncText({ created: 3, status })).toBe('Synced. 3 new check-ins from GitHub.')
    expect(syncText({ created: 0, status: { ...status, last_sync_error: 'x' } })).toBe('')
  })
})

describe('GitHub on the Profile page', () => {
  it('says so when the server has GitHub switched off', async () => {
    const { region } = await openProfile() // the test server's default

    expect(region.getByText(/isn't switched on for HabitSquad yet/)).toBeInTheDocument()
    expect(region.queryByRole('button')).not.toBeInTheDocument()
  })

  it('Connect GitHub sends the browser to GitHub', async () => {
    const sent = fakeGitHub(githubNotConnected)
    const goTo = vi.spyOn(browser, 'goTo').mockImplementation(() => {})
    const { region } = await openProfile()
    expect(region.getByText(/pushes to private repositories don’t count/)).toBeInTheDocument()

    await userEvent.click(region.getByRole('button', { name: 'Connect GitHub' }))

    await waitFor(() => expect(goTo).toHaveBeenCalledWith(AUTHORIZE_URL))
    expect(sent.connects).toBe(1)
  })

  it('shows the problem when connecting is refused', async () => {
    fakeGitHub(githubNotConnected, { connectFails: true })
    const goTo = vi.spyOn(browser, 'goTo').mockImplementation(() => {})
    const { region } = await openProfile()

    await userEvent.click(region.getByRole('button', { name: 'Connect GitHub' }))

    expect(await region.findByRole('alert')).toHaveTextContent("isn't set up on this server")
    expect(goTo).not.toHaveBeenCalled()
  })

  it('shows the connected account and the linked habits', async () => {
    fakeGitHub(
      makeGitHub({
        habits: [
          { habit: 7, name: 'Code', icon: '💻', repo: 'octo/app' },
          { habit: 8, name: 'Docs', icon: '📝', repo: '' },
        ],
      }),
    )
    const { region } = await openProfile()

    const account = region.getByRole('link', { name: /@octo/ })
    expect(account).toHaveAttribute('href', 'https://github.com/octo')
    expect(account).toHaveAttribute('target', '_blank')
    expect(region.getByText(/Last synced/)).toBeInTheDocument()
    const items = region.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Code')
    expect(items[0]).toHaveTextContent('octo/app')
    expect(within(items[0]).getByRole('link')).toHaveAttribute('href', '/habits/7')
    expect(items[1]).toHaveTextContent('any repository')
  })

  it('says when no habit is linked yet, and when a sync failed', async () => {
    fakeGitHub(makeGitHub({ last_synced_at: null, last_sync_error: "Couldn't reach GitHub." }))
    const { region } = await openProfile()

    expect(region.getByText(/No habits are linked yet/)).toBeInTheDocument()
    expect(region.getByText(/Not synced yet/)).toBeInTheDocument()
    expect(region.getByRole('alert')).toHaveTextContent(
      "Last sync didn't work: Couldn't reach GitHub.",
    )
  })

  it('Sync now says what it found', async () => {
    const sent = fakeGitHub(linkedCode(), { created: 2 })
    const { region } = await openProfile()

    await userEvent.click(region.getByRole('button', { name: 'Sync now' }))

    expect(await region.findByText('Synced. 2 new check-ins from GitHub.')).toHaveAttribute(
      'role',
      'status',
    )
    expect(sent.syncs).toBe(1)
  })

  it('Disconnect asks first, then disconnects', async () => {
    const sent = fakeGitHub(linkedCode())
    const { region } = await openProfile()

    await userEvent.click(region.getByRole('button', { name: 'Disconnect GitHub' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Disconnect GitHub?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(sent.disconnects).toBe(0)

    await userEvent.click(region.getByRole('button', { name: 'Disconnect GitHub' }))
    await userEvent.click(screen.getByRole('button', { name: 'Disconnect' }))

    expect(await region.findByText('GitHub is disconnected.')).toBeInTheDocument()
    expect(region.getByRole('button', { name: 'Connect GitHub' })).toBeInTheDocument()
    expect(sent.disconnects).toBe(1)
  })

  it('has no accessibility problems', async () => {
    fakeGitHub(linkedCode('octo/app'))
    const { view } = await openProfile()

    await expectNoAxeViolations(view.container)
  })
})

describe('GitHubCallbackPage (/github/callback)', () => {
  it('finishes connecting with the code and state', async () => {
    const sent = fakeGitHub(githubNotConnected)
    startLoggedIn()
    renderApp('/github/callback?code=code-1&state=state-1')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'GitHub connected' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Connected as @octo/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to your habits' })).toHaveAttribute(
      'href',
      '/habits',
    )
    expect(document.title).toBe('GitHub connected | HabitSquad')
    expect(sent.finishes).toEqual([{ code: 'code-1', state: 'state-1' }])
  })

  it('says why when the backend refuses', async () => {
    fakeGitHub(githubNotConnected, {
      finishError: {
        state: ["This GitHub link has expired or isn't yours. Try connecting again."],
      },
    })
    startLoggedIn()
    renderApp('/github/callback?code=code-2&state=old')

    expect(
      await screen.findByRole('heading', { level: 1, name: "GitHub wasn't connected" }),
    ).toBeInTheDocument()
    expect(screen.getByText(/has expired or isn't yours/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to your profile' })).toHaveAttribute(
      'href',
      '/profile',
    )
  })

  it('says so when the person said no on GitHub (nothing is sent)', async () => {
    const sent = fakeGitHub(githubNotConnected)
    startLoggedIn()
    renderApp('/github/callback?error=access_denied&state=s1')

    expect(
      await screen.findByRole('heading', { level: 1, name: "GitHub wasn't connected" }),
    ).toBeInTheDocument()
    expect(
      screen.getByText("You didn't allow access, so GitHub wasn't connected."),
    ).toBeInTheDocument()
    expect(sent.finishes).toEqual([])
  })

  it('handles an incomplete link', async () => {
    const sent = fakeGitHub(githubNotConnected)
    startLoggedIn()
    renderApp('/github/callback?code=only-code')

    expect(await screen.findByText("This link isn't complete.")).toBeInTheDocument()
    expect(sent.finishes).toEqual([])
  })
})

/** Open the habit's GitHub form with "Set up" / "Change". */
async function openForm() {
  const region = within(await screen.findByRole('region', { name: 'GitHub' }))
  await userEvent.click(region.getByRole('button', { name: /^(Set up|Change) GitHub for / }))
  return region
}

describe('GitHub on a habit page', () => {
  it('is hidden when the server has GitHub switched off', async () => {
    let asked = 0
    server.use(
      http.get(apiUrl('/github/'), () => {
        asked += 1
        return HttpResponse.json(githubOff)
      }),
    )
    await openHabit()

    await waitFor(() => expect(asked).toBe(1))
    await new Promise((resolve) => setTimeout(resolve, 0)) // let the answer be shown
    expect(screen.queryByRole('heading', { name: 'GitHub' })).not.toBeInTheDocument()
  })

  it('is hidden when GitHub isn’t connected (most habits have nothing to do with it)', async () => {
    let asked = 0
    server.use(
      http.get(apiUrl('/github/'), () => {
        asked += 1
        return HttpResponse.json(githubNotConnected)
      }),
    )
    await openHabit()

    await waitFor(() => expect(asked).toBe(1))
    await new Promise((resolve) => setTimeout(resolve, 0)) // let the answer be shown
    expect(screen.queryByRole('heading', { name: 'GitHub' })).not.toBeInTheDocument()
  })

  it('is one line, "Off", until "Set up" opens the form', async () => {
    fakeGitHub(makeGitHub())
    await openHabit()
    const region = within(await screen.findByRole('region', { name: 'GitHub' }))

    expect(region.getByText('Off')).toBeInTheDocument()
    expect(region.queryByLabelText('Repository (optional)')).not.toBeInTheDocument()
    const setUp = region.getByRole('button', { name: 'Set up GitHub for Code' })
    expect(setUp).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(setUp)

    expect(setUp).toHaveAttribute('aria-expanded', 'true')
    expect(region.getByLabelText('Repository (optional)')).toBeInTheDocument()

    await userEvent.click(setUp)
    expect(region.queryByLabelText('Repository (optional)')).not.toBeInTheDocument()
  })

  it('links the habit to one repository and syncs straight away', async () => {
    const sent = fakeGitHub(makeGitHub())
    const { checkinLoads } = await openHabit()
    const region = await openForm()

    await userEvent.type(region.getByLabelText('Repository (optional)'), ' octo/app ')
    await userEvent.click(region.getByRole('button', { name: 'Check in from GitHub' }))

    expect(
      await region.findByText('“Code” now ticks itself off when you push to octo/app.'),
    ).toBeInTheDocument()
    expect(sent.links).toEqual([{ habit: 7, repo: 'octo/app' }])
    expect(sent.syncs).toBe(1)
    expect(checkinLoads()).toBe(1) // nothing new, so nothing reloaded
    // The form closes and the line says it's on.
    expect(region.queryByLabelText('Repository (optional)')).not.toBeInTheDocument()
    expect(region.getByText('On')).toBeInTheDocument()
    expect(region.getByText(/octo\/app$/)).toBeInTheDocument()
    expect(region.getByRole('button', { name: 'Change GitHub for Code' })).toBeInTheDocument()
  })

  it('reloads the page when linking checked the habit in', async () => {
    fakeGitHub(makeGitHub(), { created: 1 })
    const { checkinLoads } = await openHabit()
    const region = await openForm()

    await userEvent.click(region.getByRole('button', { name: 'Check in from GitHub' }))

    expect(
      await region.findByText(
        /any repository\. A push from today or yesterday already checked it in\./,
      ),
    ).toBeInTheDocument()
    expect(checkinLoads()).toBe(2)
  })

  it('shows a repository problem next to the field', async () => {
    fakeGitHub(makeGitHub(), {
      repoError: 'Use the repository’s full name, like "octocat/hello-world".',
    })
    await openHabit()
    const region = await openForm()

    await userEvent.type(region.getByLabelText('Repository (optional)'), 'nope')
    await userEvent.click(region.getByRole('button', { name: 'Check in from GitHub' }))

    const field = region.getByLabelText('Repository (optional)')
    await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'))
    expect(field).toHaveAccessibleDescription(/full name, like "octocat\/hello-world"/)
  })

  it('a linked habit shows its repository and can be unlinked', async () => {
    const sent = fakeGitHub(linkedCode('octo/app'))
    await openHabit()
    const region = within(await screen.findByRole('region', { name: 'GitHub' }))
    expect(region.getByText('On')).toBeInTheDocument()
    expect(region.getByText(/octo\/app$/)).toBeInTheDocument()

    await userEvent.click(region.getByRole('button', { name: 'Change GitHub for Code' }))

    expect(
      region.getByText('Ticks itself off when you push to octo/app on GitHub (@octo).'),
    ).toBeInTheDocument()
    expect(region.getByLabelText('Repository (optional)')).toHaveValue('octo/app')

    await userEvent.click(region.getByRole('button', { name: 'Stop checking in from GitHub' }))

    expect(
      await region.findByText('“Code” no longer ticks itself off from GitHub. Its check-ins stay.'),
    ).toBeInTheDocument()
    expect(sent.unlinks).toEqual([7])
    expect(region.getByText('Off')).toBeInTheDocument()
    expect(region.getByRole('button', { name: 'Set up GitHub for Code' })).toBeInTheDocument()
  })

  it('marks check-ins that came from GitHub', async () => {
    fakeGitHub(linkedCode())
    await openHabit([
      makeCheckIn(7, '2026-11-20', 'Pushed to octo/app', 'github'),
      makeCheckIn(7, '2026-11-19'),
    ])

    const days = screen
      .getAllByRole('listitem')
      .filter((item) => /Today|Yesterday/.test(item.textContent ?? ''))
    expect(days[0]).toHaveTextContent('Done from GitHub')
    expect(days[1]).toHaveTextContent('Done')
    expect(days[1]).not.toHaveTextContent('from GitHub')
  })

  it('has no accessibility problems', async () => {
    fakeGitHub(linkedCode('octo/app'))
    const { view } = await openHabit([makeCheckIn(7, '2026-11-20', '', 'github')])
    await screen.findByRole('region', { name: 'GitHub' })

    await expectNoAxeViolations(view.container)
  })
})
