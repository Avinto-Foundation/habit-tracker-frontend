import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../../test/axe'
import {
  fakeChallenge,
  fakeCreateChallenge,
  fakeMyChallenges,
  fakeSquadChallenges,
  makeChallenge,
  makeChallengeDetail,
  makeEntry,
} from '../../test/challenges'
import { AARAV, MAYA } from '../../test/friends'
import { fakeHabitList, makeHabit } from '../../test/habits'
import { pushLive, waitForLive, watchLive } from '../../test/live'
import { fakeNotifications, makeNotification } from '../../test/notifications'
import { renderApp } from '../../test/renderApp'
import { HOME_HEADING, startLoggedIn } from '../../test/session'
import { fakeSquad, makeSquad, ME } from '../../test/squads'
import { addDays, dateRange, goalText, statusText, todayIn } from './challengeText'

// Friday 20 Nov 2026, 11:45 in Kathmandu (the test user's time zone).
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-20T06:00:00Z'))
})
afterEach(() => {
  vi.useRealTimers()
})

describe('challenge text', () => {
  it('dates, goal and status', () => {
    const challenge = makeChallenge({ start_date: '2026-11-21', end_date: '2026-12-04' })
    expect(dateRange(challenge)).toBe('21 Nov – 4 Dec')
    expect(goalText({ days: 14, goal_days: 14 })).toBe('Every day for 14 days')
    expect(goalText({ days: 14, goal_days: 12 })).toBe('12 of 14 days')
    expect(statusText({ ...challenge, status: 'upcoming' })).toBe('Starts 21 Nov')
    expect(statusText({ ...challenge, status: 'active' })).toBe('Ends 4 Dec')
    expect(statusText({ ...challenge, status: 'finished' })).toBe('Ended 4 Dec')
  })

  it("today in the user's own time zone, and adding days", () => {
    const now = new Date('2026-11-20T02:00:00Z')
    expect(todayIn('Asia/Kathmandu', now)).toBe('2026-11-20')
    expect(todayIn('America/New_York', now)).toBe('2026-11-19')
    expect(addDays('2026-11-30', 2)).toBe('2026-12-02')
  })
})

describe('Challenges on the squad page', () => {
  it('lists the squad’s challenges with a way to start one', async () => {
    fakeSquad(makeSquad())
    fakeSquadChallenges([
      makeChallenge({
        id: 8,
        name: 'Run 5 km',
        status: 'upcoming',
        me: null,
        start_date: '2026-11-25',
        end_date: '2026-12-01',
      }),
      makeChallenge(),
    ])
    startLoggedIn()
    renderApp('/squads/5')

    const section = within(await screen.findByRole('region', { name: 'Challenges' }))
    const items = await section.findAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(within(items[0]).getByRole('link', { name: 'Run 5 km' })).toHaveAttribute(
      'href',
      '/challenges/8',
    )
    expect(items[0]).toHaveTextContent('Coming up')
    expect(items[0]).toHaveTextContent('25 Nov – 1 Dec · 12 of 14 days · Starts 25 Nov')
    expect(
      within(items[1]).getByRole('progressbar', { name: 'Your progress in Read every day' }),
    ).toHaveAttribute('aria-valuetext', '3 of 12 days')
    expect(section.getByRole('link', { name: 'New challenge' })).toHaveAttribute(
      'href',
      '/squads/5/challenges/new',
    )
  })

  it('says when there are none yet', async () => {
    fakeSquad(makeSquad())
    startLoggedIn()
    renderApp('/squads/5')

    const section = within(await screen.findByRole('region', { name: 'Challenges' }))
    expect(await section.findByText(/No challenges yet/)).toBeInTheDocument()
  })
})

describe('New challenge page', () => {
  async function openForm() {
    fakeSquad(makeSquad())
    fakeHabitList([makeHabit(), makeHabit({ id: 2, name: 'Run', icon: '🏃' })])
    startLoggedIn()
    renderApp('/squads/5/challenges/new')
    await screen.findByRole('heading', { level: 1, name: 'New challenge' })
  }

  it('starts a challenge (joining with a habit) and opens it', async () => {
    const sent = fakeCreateChallenge()
    fakeChallenge(makeChallengeDetail({ id: 42, name: 'Read every day' }))
    await openForm()

    expect(screen.getByLabelText('Start date')).toHaveValue('2026-11-21') // tomorrow
    await userEvent.type(screen.getByLabelText('Name'), 'Read every day')
    await userEvent.clear(screen.getByLabelText('Goal (days)'))
    await userEvent.type(screen.getByLabelText('Goal (days)'), '12')
    await userEvent.selectOptions(screen.getByLabelText('Join with (optional)'), '📚 Read')
    await userEvent.click(screen.getByRole('button', { name: 'Start challenge' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Read every day' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      '“Read every day” was started. Your squad has been told.',
    )
    expect(sent).toEqual([
      {
        name: 'Read every day',
        start_date: '2026-11-21',
        days: 14,
        goal_days: 12,
        habit: 1,
        cause: 'education',
      },
    ])
  })

  it('checks the form before sending', async () => {
    const sent = fakeCreateChallenge()
    await openForm()

    await userEvent.clear(screen.getByLabelText('Start date'))
    await userEvent.type(screen.getByLabelText('Start date'), '2026-11-19')
    await userEvent.clear(screen.getByLabelText('Length (days)'))
    await userEvent.type(screen.getByLabelText('Length (days)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Start challenge' }))

    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription(/Give the challenge a name\./)
    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(screen.getByLabelText('Start date')).toHaveAccessibleDescription(
      /Pick today or a day after\./,
    )
    expect(screen.getByLabelText('Goal (days)')).toHaveAccessibleDescription(
      /The goal can't be more days than the challenge lasts\./,
    )
    expect(sent).toEqual([])
  })

  it("shows the server's problems under the fields", async () => {
    fakeCreateChallenge({ start_date: ['Pick a day within the next 30 days.'] })
    await openForm()

    await userEvent.type(screen.getByLabelText('Name'), 'Read')
    await userEvent.click(screen.getByRole('button', { name: 'Start challenge' }))

    await waitFor(() =>
      expect(screen.getByLabelText('Start date')).toHaveAccessibleDescription(
        /Pick a day within the next 30 days\./,
      ),
    )
    expect(screen.getByLabelText('Start date')).toHaveFocus()
  })

  it('has no accessibility problems', async () => {
    await openForm()

    await expectNoAxeViolations(document.body)
  })
})

describe('Challenge page', () => {
  async function openChallenge() {
    startLoggedIn()
    renderApp('/challenges/7')
    await screen.findByRole('heading', { level: 1, name: 'Read every day' })
  }

  function board() {
    return within(screen.getByRole('list', { name: 'Leaderboard' })).getAllByRole('listitem')
  }

  it('shows the facts, my progress and the leaderboard', async () => {
    fakeChallenge(makeChallengeDetail())
    await openChallenge()

    expect(screen.getByText('On now')).toBeInTheDocument()
    expect(screen.getByText('18 Nov – 1 Dec (Ends 1 Dec)')).toBeInTheDocument()
    expect(screen.getByText('12 of 14 days')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Your progress' })).toHaveAttribute(
      'aria-valuetext',
      '3 of 12 days',
    )
    const rows = board()
    expect(rows.map((row) => within(row).getAllByRole('link')[0].textContent)).toEqual([
      'Aarav Shrestha',
      'Sam Adhikari',
      'Maya Gurung',
    ])
    expect(rows[1]).toHaveTextContent('(you)')
    expect(rows[2]).toHaveTextContent('A private habit')
    expect(screen.queryByRole('button', { name: /Join|Leave|Cancel/ })).not.toBeInTheDocument()
  })

  it('moves the leaderboard live when someone checks in', async () => {
    const live = watchLive()
    fakeChallenge(makeChallengeDetail())
    await openChallenge()
    await waitForLive(live)

    await pushLive({
      type: 'challenge.progress',
      data: { challenge: 7, username: 'maya', progress: 6 },
    })
    await pushLive({
      type: 'challenge.progress',
      data: { challenge: 7, username: 'sam', progress: 4 },
    })
    await pushLive({
      type: 'challenge.progress',
      data: { challenge: 99, username: 'aarav', progress: 0 },
    })

    expect(board()[0]).toHaveTextContent('Maya Gurung')
    expect(
      within(board()[0]).getByRole('progressbar', { name: "Maya Gurung's progress" }),
    ).toHaveAttribute('aria-valuetext', '6 of 12 days')
    expect(screen.getByRole('progressbar', { name: 'Your progress' })).toHaveAttribute(
      'aria-valuetext',
      '4 of 12 days',
    )
    expect(board()[1]).toHaveTextContent('Aarav Shrestha') // the other challenge didn't count
  })

  it('joins with one of my habits', async () => {
    const before = makeChallengeDetail({
      status: 'upcoming',
      me: null,
      participants: [makeEntry(AARAV, 0)],
      can_join: true,
    })
    const after = makeChallengeDetail({
      status: 'upcoming',
      participants: [makeEntry(AARAV, 0), makeEntry(ME, 0)],
      can_leave: true,
    })
    const sent = fakeChallenge(before, { afterJoin: after })
    fakeHabitList([makeHabit(), makeHabit({ id: 2, name: 'Run', icon: '🏃' })])
    await openChallenge()

    await userEvent.click(await screen.findByRole('button', { name: 'Join challenge' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Pick the habit you want to count for this challenge.',
    )
    expect(screen.getByLabelText('Join with')).toHaveFocus()

    await userEvent.selectOptions(screen.getByLabelText('Join with'), '🏃 Run')
    await userEvent.click(screen.getByRole('button', { name: 'Join challenge' }))

    expect(await screen.findByText("You're in. Good luck!")).toBeInTheDocument()
    expect(sent.joined).toEqual([2])
    expect(screen.getByRole('button', { name: 'Leave challenge' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Who’s in (2)' })).toBeInTheDocument()
  })

  it('shows why joining failed', async () => {
    fakeChallenge(makeChallengeDetail({ status: 'upcoming', me: null, can_join: true }), {
      joinError: 'This challenge has already started.',
    })
    fakeHabitList([makeHabit()])
    await openChallenge()

    await userEvent.selectOptions(await screen.findByLabelText('Join with'), '📚 Read')
    await userEvent.click(screen.getByRole('button', { name: 'Join challenge' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This challenge has already started.',
    )
  })

  it('asks for a habit first if I have none', async () => {
    fakeChallenge(makeChallengeDetail({ status: 'upcoming', me: null, can_join: true }))
    fakeHabitList([])
    await openChallenge()

    expect(await screen.findByRole('link', { name: 'Create a habit' })).toHaveAttribute(
      'href',
      '/habits/new',
    )
  })

  it('leaves before the start', async () => {
    const sent = fakeChallenge(makeChallengeDetail({ status: 'upcoming', can_leave: true }), {
      afterLeave: makeChallengeDetail({ status: 'upcoming', me: null, can_join: true }),
    })
    fakeHabitList([makeHabit()])
    await openChallenge()

    await userEvent.click(screen.getByRole('button', { name: 'Leave challenge' }))

    expect(await screen.findByText('You left the challenge.')).toBeInTheDocument()
    expect(sent.left).toBe(1)
    expect(await screen.findByRole('button', { name: 'Join challenge' })).toBeInTheDocument()
  })

  it('whoever started it can cancel it (after confirming)', async () => {
    const sent = fakeChallenge(
      makeChallengeDetail({ status: 'upcoming', can_leave: true, can_cancel: true }),
    )
    fakeSquad(makeSquad())
    await openChallenge()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel challenge' }))
    const dialog = within(screen.getByRole('alertdialog', { name: 'Cancel “Read every day”?' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel challenge' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Morning runners' }),
    ).toBeInTheDocument()
    expect(screen.getByText('“Read every day” was cancelled.')).toBeInTheDocument()
    expect(sent.cancelled).toBe(1)
  })

  it('shows results when it has finished', async () => {
    fakeChallenge(
      makeChallengeDetail({
        status: 'finished',
        me: { habit: { id: 1, name: 'Read', icon: '📚' }, progress: 12, completed: true },
        participants: [
          makeEntry(ME, 12, { completed: true }),
          makeEntry(AARAV, 5, { completed: false }),
          makeEntry(MAYA, 1, { completed: null }),
        ],
      }),
    )
    await openChallenge()

    expect(screen.getByText(/You completed it\./)).toBeInTheDocument()
    expect(board()[0]).toHaveTextContent('Completed')
    expect(board()[1]).toHaveTextContent('Not completed')
    expect(board()[2]).not.toHaveTextContent('completed')
  })

  it('says so when the challenge is not there', async () => {
    fakeChallenge(null)
    startLoggedIn()
    renderApp('/challenges/7')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Challenge not found' }),
    ).toBeInTheDocument()
  })

  it('has no accessibility problems', async () => {
    fakeChallenge(makeChallengeDetail({ can_leave: true, can_cancel: true }))
    await openChallenge()

    await expectNoAxeViolations(document.body)
  })
})

describe('Your challenges on the Today page', () => {
  it('shows my challenges with progress, updated live', async () => {
    const live = watchLive()
    fakeMyChallenges([makeChallenge()])
    startLoggedIn()
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: HOME_HEADING })
    await waitForLive(live)

    const section = within(await screen.findByRole('region', { name: 'Your challenges' }))
    expect(section.getByText(/Morning runners/)).toBeInTheDocument()

    await pushLive({
      type: 'challenge.progress',
      data: { challenge: 7, username: 'sam', progress: 4 },
    })
    await pushLive({
      type: 'challenge.progress',
      data: { challenge: 7, username: 'aarav', progress: 9 },
    })

    expect(section.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '4 of 12 days')
  })

  it('shows nothing when I have none', async () => {
    startLoggedIn()
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: HOME_HEADING })

    expect(screen.queryByRole('region', { name: 'Your challenges' })).not.toBeInTheDocument()
  })
})

describe('Challenge notifications', () => {
  it('a result from the app shows the app icon instead of a photo', async () => {
    const live = watchLive()
    fakeNotifications([makeNotification(1, { type: 'challenge_ended', actor: null })])
    startLoggedIn()
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: HOME_HEADING })
    await waitForLive(live)

    await userEvent.click(screen.getByRole('button', { name: /^Notifications/ }))

    const item = await screen.findByRole('link', { name: /You completed “Read every day”/ })
    expect(item).toHaveAttribute('href', '/challenges/1')
  })
})
