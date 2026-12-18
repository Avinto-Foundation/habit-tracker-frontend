import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { User } from '../../api/types'
import {
  ADMIN,
  fakeCreateReport,
  fakeReports,
  fakeStaffUsers,
  fakeStats,
  makeReport,
  makeStaffUser,
  MODERATOR,
} from '../../test/admin'
import { expectNoAxeViolations } from '../../test/axe'
import { fakeFeed, makeFeedItem } from '../../test/feed'
import { AARAV, fakeProfile, makeProfile } from '../../test/friends'
import { renderApp } from '../../test/renderApp'
import { testUser } from '../../test/server'
import { startLoggedIn } from '../../test/session'
import { hasRole } from './roles'

async function open(url: string, user: User, heading: string) {
  startLoggedIn(user)
  const view = renderApp(url)
  await screen.findByRole('heading', { level: 2, name: heading })
  return view
}

function reportCard(text: RegExp | string) {
  const item = screen.getAllByRole('listitem').find((li) => within(li).queryByText(text) !== null)
  if (!item) throw new Error(`No report with ${String(text)}`)
  return within(item)
}

describe('roles', () => {
  it('each role includes the ones below it', () => {
    expect(hasRole(testUser, 'member')).toBe(true)
    expect(hasRole(testUser, 'moderator')).toBe(false)
    expect(hasRole(MODERATOR, 'moderator')).toBe(true)
    expect(hasRole(MODERATOR, 'admin')).toBe(false)
    expect(hasRole(ADMIN, 'moderator')).toBe(true)
    expect(hasRole(null, 'member')).toBe(false)
  })
})

describe('Admin area access', () => {
  it('members see "not allowed" and no Admin link in the menu', async () => {
    startLoggedIn()
    renderApp('/admin/reports')

    expect(
      await screen.findByRole('heading', { name: "You can't open this page" }),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /account menu$/ }))
    expect(screen.queryByRole('link', { name: 'Admin area' })).not.toBeInTheDocument()
  })

  it('moderators get the Admin link, reports and users, but not stats', async () => {
    fakeReports([])
    startLoggedIn(MODERATOR)
    renderApp('/')
    await userEvent.click(await screen.findByRole('button', { name: /account menu$/ }))

    await userEvent.click(screen.getByRole('link', { name: 'Admin area' }))

    expect(await screen.findByRole('heading', { level: 2, name: 'Reports' })).toBeInTheDocument()
    const nav = within(screen.getByRole('navigation', { name: 'Admin' }))
    expect(nav.getByRole('link', { name: 'Reports' })).toHaveAttribute('aria-current', 'page')
    expect(nav.getByRole('link', { name: 'Users' })).toBeInTheDocument()
    expect(nav.queryByRole('link', { name: 'Stats' })).not.toBeInTheDocument()
  })

  it('moderators opening /admin/stats are told it is for admins', async () => {
    startLoggedIn(MODERATOR)
    renderApp('/admin/stats')

    expect(
      await screen.findByRole('heading', { name: "You can't open this page" }),
    ).toBeInTheDocument()
    expect(screen.getByText("It's only for admins.")).toBeInTheDocument()
  })
})

describe('Reports page', () => {
  it('lists open reports with what was reported and who reported it', async () => {
    const sent = fakeReports([
      makeReport(1, { note: 'Posting ads' }),
      makeReport(2, {
        reason: 'harassment',
        reason_label: 'Harassment or bullying',
        feed_item: null,
      }),
    ])
    await open('/admin/reports', MODERATOR, 'Reports')

    const list = await screen.findByRole('list', { name: 'Reports' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('2 reports')).toBeInTheDocument()
    const first = reportCard('Check-in: Run (20 Nov)')
    expect(first.getByRole('heading', { level: 3 })).toHaveTextContent(
      'Spam: a check-in by Aarav Shrestha @aarav',
    )
    expect(first.getByText('“Posting ads”')).toBeInTheDocument()
    expect(first.getByText(/Reported by @maya/)).toBeInTheDocument()
    // A report about the person can't remove a check-in.
    const second = reportCard(/Harassment or bullying/)
    expect(second.queryByRole('button', { name: 'Remove check-in' })).not.toBeInTheDocument()
    expect(sent.queries[0].get('status')).toBe('open')
  })

  it('dismisses a report straight away and says so', async () => {
    const sent = fakeReports([makeReport(1)])
    await open('/admin/reports', MODERATOR, 'Reports')
    await screen.findByRole('list', { name: 'Reports' })

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(await screen.findByText('Dismissed: report about @aarav.')).toBeInTheDocument()
    expect(sent.resolved).toEqual([[1, 'dismiss']])
    expect(screen.getByText('No open reports. All clear!')).toBeInTheDocument()
  })

  it('asks before removing a check-in', async () => {
    const sent = fakeReports([makeReport(1)])
    await open('/admin/reports', MODERATOR, 'Reports')
    await screen.findByRole('list', { name: 'Reports' })

    await userEvent.click(screen.getByRole('button', { name: 'Remove check-in' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Remove this check-in from the feed?' })
    expect(dialog).toHaveTextContent('The check-in itself (and their streak) stays.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove check-in' }))

    expect(await screen.findByText('Check-in removed: report about @aarav.')).toBeInTheDocument()
    expect(sent.resolved).toEqual([[1, 'remove_content']])
  })

  it('asks before deactivating, and Cancel does nothing', async () => {
    const sent = fakeReports([makeReport(1)])
    await open('/admin/reports', MODERATOR, 'Reports')
    await screen.findByRole('list', { name: 'Reports' })

    await userEvent.click(screen.getByRole('button', { name: 'Deactivate account' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Deactivate account' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Deactivate @aarav?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deactivate account' }))

    expect(await screen.findByText('Account deactivated: report about @aarav.')).toBeInTheDocument()
    expect(sent.resolved).toEqual([[1, 'deactivate_user']])
  })

  it('moderators get no Deactivate button for a moderator, admins do', async () => {
    const aboutModerator = makeReport(1, {
      reported_user: { ...makeReport(1).reported_user, role: 'moderator' },
    })
    fakeReports([aboutModerator])
    const view = await open('/admin/reports', MODERATOR, 'Reports')
    await screen.findByRole('list', { name: 'Reports' })
    expect(screen.queryByRole('button', { name: 'Deactivate account' })).not.toBeInTheDocument()
    view.unmount()

    await open('/admin/reports', ADMIN, 'Reports')
    expect(await screen.findByRole('button', { name: 'Deactivate account' })).toBeInTheDocument()
  })

  it('shows the server explaining why an action failed', async () => {
    fakeReports([makeReport(1)], { error: 'This report has already been handled.' })
    await open('/admin/reports', MODERATOR, 'Reports')
    await screen.findByRole('list', { name: 'Reports' })

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This report has already been handled.',
    )
  })

  it('filters by status and shows who handled closed reports', async () => {
    const sent = fakeReports([
      makeReport(1, {
        status: 'resolved',
        action: 'remove_content',
        handled_by: { username: 'mod', full_name: 'Mo D', bio: '', avatar: null },
        handled_at: '2026-12-02T08:00:00Z',
        feed_item: { id: null, text: 'Check-in: Run (20 Nov)', exists: false },
      }),
    ])
    await open('/admin/reports', MODERATOR, 'Reports')
    expect(await screen.findByText('No open reports. All clear!')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Resolved' }))

    expect(screen.getByRole('button', { name: 'Resolved' })).toHaveAttribute('aria-pressed', 'true')
    const card = reportCard('Check-in: Run (20 Nov)')
    expect(await card.findByText('Check-in removed')).toBeInTheDocument()
    expect(card.getByText(/by @mod/)).toBeInTheDocument()
    expect(card.getByText('Removed')).toBeInTheDocument()
    expect(card.queryByRole('button')).not.toBeInTheDocument()
    expect(sent.queries.at(-1)?.get('status')).toBe('resolved')
  })

  it('has no accessibility problems', async () => {
    fakeReports([makeReport(1), makeReport(2, { feed_item: null })])
    const { container } = await open('/admin/reports', ADMIN, 'Reports')
    await screen.findByRole('list', { name: 'Reports' })

    await expectNoAxeViolations(container)
  })
})

describe('Users page', () => {
  const me = makeStaffUser(1, { username: 'sam', full_name: 'Sam Adhikari', role: 'admin' })

  it('lists people with their role, status and open reports', async () => {
    fakeStaffUsers([
      makeStaffUser(2, { open_report_count: 3 }),
      makeStaffUser(3, {
        username: 'maya',
        full_name: 'Maya Gurung',
        role: 'moderator',
        is_active: false,
      }),
    ])
    await open('/admin/users', MODERATOR, 'Users')

    const list = await screen.findByRole('list', { name: 'Users' })
    const rows = within(list).getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText(/3 open reports/)).toBeInTheDocument()
    expect(within(rows[1]).getByText('Moderator')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Deactivated')).toBeInTheDocument()
    // Moderators can't change moderators.
    expect(within(rows[1]).queryByRole('button')).not.toBeInTheDocument()
  })

  it('searches and filters', async () => {
    const sent = fakeStaffUsers([makeStaffUser(2)])
    await open('/admin/users', MODERATOR, 'Users')
    await screen.findByRole('list', { name: 'Users' })

    await userEvent.type(screen.getByLabelText('Name, username or email'), 'aar')
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    await userEvent.selectOptions(screen.getByLabelText('Account status'), 'false')

    await waitFor(() => expect(sent.queries.at(-1)?.get('active')).toBe('false'))
    const last = sent.queries.at(-1)
    expect(last?.get('search')).toBe('aar')
    expect(last?.has('role')).toBe(false) // empty filters aren't sent
  })

  it('deactivates after asking, and reactivates', async () => {
    const sent = fakeStaffUsers([makeStaffUser(2)])
    await open('/admin/users', MODERATOR, 'Users')
    await screen.findByRole('list', { name: 'Users' })

    await userEvent.click(screen.getByRole('button', { name: 'Deactivate @aarav' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Deactivate @aarav?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deactivate account' }))

    expect(await screen.findByText('@aarav was deactivated.')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Users' })
    expect(within(list).getByText('Deactivated')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reactivate @aarav' }))

    expect(await screen.findByText('@aarav was reactivated.')).toBeInTheDocument()
    expect(sent.updates).toEqual([
      [2, { is_active: false }],
      [2, { is_active: true }],
    ])
  })

  it('only admins change roles, with a button (never yourself)', async () => {
    fakeStaffUsers([makeStaffUser(2)])
    const view = await open('/admin/users', MODERATOR, 'Users')
    await screen.findByRole('list', { name: 'Users' })
    expect(screen.queryByLabelText('Role for @aarav')).not.toBeInTheDocument()
    view.unmount()

    const sent = fakeStaffUsers([me, makeStaffUser(2)])
    await open('/admin/users', ADMIN, 'Users')
    await screen.findByRole('list', { name: 'Users' })
    expect(screen.queryByLabelText('Role for @sam')).not.toBeInTheDocument()
    const save = screen.getByRole('button', { name: 'Change role for @aarav' })
    expect(save).toBeDisabled()

    await userEvent.selectOptions(screen.getByLabelText('Role for @aarav'), 'moderator')
    expect(sent.updates).toEqual([]) // nothing happens until the button is pressed
    await userEvent.click(save)

    expect(await screen.findByText('@aarav is now moderator.')).toBeInTheDocument()
    expect(sent.updates).toEqual([[2, { role: 'moderator' }]])
  })

  it('shows why a change was refused', async () => {
    fakeStaffUsers([makeStaffUser(2)], { error: 'Only admins can change moderators.' })
    await open('/admin/users', ADMIN, 'Users')
    await screen.findByRole('list', { name: 'Users' })

    await userEvent.click(screen.getByRole('button', { name: 'Deactivate @aarav' }))
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Only admins can change moderators.')
  })

  it('has no accessibility problems', async () => {
    fakeStaffUsers([me, makeStaffUser(2, { open_report_count: 1 })])
    const { container } = await open('/admin/users', ADMIN, 'Users')
    await screen.findByRole('list', { name: 'Users' })

    await expectNoAxeViolations(container)
  })
})

describe('Stats page', () => {
  it('shows the numbers to admins', async () => {
    fakeStats()
    const { container } = await open('/admin/stats', ADMIN, 'Stats')

    const people = await screen.findByRole('region', { name: 'People' })
    expect(within(people).getByText('Accounts').nextSibling).toHaveTextContent('120')
    const checkins = screen.getByRole('region', { name: 'Check-ins' })
    expect(within(checkins).getByText('All time').nextSibling).toHaveTextContent('12,034')
    const pledges = screen.getByRole('region', { name: 'Pledges (test mode)' })
    expect(within(pledges).getByText('Paid').nextSibling).toHaveTextContent('5 · Rs 2,500')
    await expectNoAxeViolations(container)
  })
})

describe('Reporting', () => {
  it('reports someone else’s check-in from the feed', async () => {
    fakeFeed([makeFeedItem(42)])
    const sent = fakeCreateReport()
    startLoggedIn()
    renderApp('/feed')

    await userEvent.click(
      await screen.findByRole('button', { name: "Report Aarav Shrestha's check-in: Run" }),
    )
    const dialog = screen.getByRole('dialog', { name: 'Report this check-in?' })
    expect(within(dialog).getByRole('radio', { name: 'Spam' })).toHaveFocus()
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Inappropriate content' }))
    await userEvent.type(within(dialog).getByLabelText('More details (optional)'), ' Rude name ')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }))

    const thanks = await screen.findByText('Thanks for telling us. A moderator will look at it.')
    expect(thanks).toHaveFocus()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sent).toEqual([{ feed_item: 42, reason: 'inappropriate', note: 'Rude name' }])
  })

  it('has no Report button on my own check-ins', async () => {
    fakeFeed([makeFeedItem(42, { user: { ...AARAV, username: 'sam', full_name: 'Sam' } })])
    startLoggedIn()
    renderApp('/feed')

    await screen.findByRole('list')
    await screen.findByText('Run')
    expect(screen.queryByRole('button', { name: /^Report/ })).not.toBeInTheDocument()
  })

  it('reports a person from their profile; errors stay in the box', async () => {
    fakeProfile(makeProfile(AARAV))
    const sent = fakeCreateReport({
      error: "You've already reported this. A moderator will look at it.",
    })
    startLoggedIn()
    renderApp('/people/aarav')

    await userEvent.click(await screen.findByRole('button', { name: 'Report Aarav Shrestha' }))
    const dialog = screen.getByRole('dialog', { name: 'Report Aarav Shrestha?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send report' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('already reported')
    expect(sent).toEqual([{ username: 'aarav', reason: 'spam', note: '' }])
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Report Aarav Shrestha' })).toHaveFocus()
  })

  it('the report box has no accessibility problems', async () => {
    fakeProfile(makeProfile(AARAV))
    startLoggedIn()
    const { container } = renderApp('/people/aarav')
    await userEvent.click(await screen.findByRole('button', { name: 'Report Aarav Shrestha' }))

    await expectNoAxeViolations(container)
  })
})
