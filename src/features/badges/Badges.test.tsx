import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { Badge, EarnedBadge, MyBadges } from '../../api/types'
import { expectNoAxeViolations } from '../../test/axe'
import { AARAV, fakeProfile, makeProfile } from '../../test/friends'
import { fakeToday, makeToday, makeTodayHabit } from '../../test/habits'
import { renderApp } from '../../test/renderApp'
import { apiUrl, server, testUser } from '../../test/server'
import { startLoggedIn } from '../../test/session'
import { earnedOn, levelPercent, nextLevelText, pointsText } from './levelText'

const ON_FIRE: EarnedBadge = {
  key: 'on_fire',
  name: 'On fire',
  icon: '🔥',
  description: 'Reach a 7-day streak on a habit.',
  earned_at: '2026-11-20T08:00:00Z',
}

function badge(overrides: Partial<Badge> = {}): Badge {
  return {
    key: 'first_step',
    name: 'First step',
    icon: '🌱',
    description: 'Check in for the first time.',
    earned: true,
    earned_at: '2026-11-18T08:00:00Z',
    ...overrides,
  }
}

const MINE: MyBadges = {
  points: 320,
  level: 3,
  level_points: 250,
  next_level_points: 500,
  badges: [
    badge(),
    { ...ON_FIRE, earned: true },
    badge({
      key: 'century',
      name: 'Century',
      icon: '💯',
      description: 'Reach a 100-day streak.',
      earned: false,
      earned_at: null,
    }),
  ],
}

/** Fake GET /badges/; returns how often it was asked. */
function fakeBadges(data: MyBadges | 'error' = MINE) {
  const calls = { count: 0 }
  server.use(
    http.get(apiUrl('/badges/'), () => {
      calls.count += 1
      return data === 'error'
        ? HttpResponse.json({ detail: 'Something broke.' }, { status: 500 })
        : HttpResponse.json(data)
    }),
  )
  return calls
}

describe('level text', () => {
  it('says points, how far through the level and what is next', () => {
    expect(pointsText(1)).toBe('1 point')
    expect(pointsText(1500)).toBe('1,500 points')
    expect(levelPercent(MINE)).toBe(28) // 70 of 250
    expect(nextLevelText(MINE)).toBe('180 points to level 4')
    const top = { points: 12000, level: 10, level_points: 10000, next_level_points: null }
    expect(levelPercent(top)).toBe(100)
    expect(nextLevelText(top)).toBe('Top level reached')
    expect(earnedOn('2026-11-20T08:00:00Z')).toBe('20 Nov 2026')
  })
})

describe('Points & badges on my Profile', () => {
  async function openProfile() {
    startLoggedIn()
    const view = renderApp('/profile')
    await screen.findByRole('heading', { level: 1, name: testUser.full_name })
    const region = within(screen.getByRole('region', { name: 'Points & badges' }))
    await region.findByText('Level 3')
    return { region, view }
  }

  it('shows my level, points and how far to the next level', async () => {
    fakeBadges()
    const { region } = await openProfile()

    expect(region.getByText('320 points')).toBeInTheDocument()
    const bar = region.getByRole('progressbar', { name: 'Level 3' })
    expect(bar).toHaveAttribute('aria-valuenow', '28')
    expect(bar).toHaveAttribute('aria-valuetext', '180 points to level 4')
    expect(region.getByText('180 points to level 4')).toBeInTheDocument()
  })

  it('shows every badge: earned ones with the date, the rest locked', async () => {
    fakeBadges()
    const { region } = await openProfile()

    expect(region.getByText('(2 of 3 earned)')).toBeInTheDocument()
    const cards = within(region.getByRole('list', { name: 'Your badges' })).getAllByRole('listitem')
    expect(cards).toHaveLength(3)
    expect(cards[1]).toHaveTextContent('On fire')
    expect(cards[1]).toHaveTextContent('Earned 20 Nov 2026')
    expect(cards[2]).toHaveTextContent('Century')
    expect(cards[2]).toHaveTextContent('Reach a 100-day streak.')
    expect(cards[2]).toHaveTextContent('Locked')
  })

  it('shows a problem loading them', async () => {
    fakeBadges('error')
    startLoggedIn()
    renderApp('/profile')

    const region = within(await screen.findByRole('region', { name: 'Points & badges' }))
    expect(await region.findByRole('alert')).toHaveTextContent('Something broke.')
  })

  it('has no accessibility problems', async () => {
    fakeBadges()
    const { view } = await openProfile()

    await expectNoAxeViolations(view.container)
  })
})

describe('Level on the Today page', () => {
  const READ = makeTodayHabit({ id: 1, name: 'Read' })

  it('links to the badges and updates after a check-in', async () => {
    const calls = fakeBadges()
    startLoggedIn()
    fakeToday(makeToday([READ]))
    server.use(
      http.post(apiUrl('/habits/1/checkins/'), () => {
        fakeToday(makeToday([{ ...READ, done_today: true }]))
        return HttpResponse.json(
          { id: 9, habit: 1, date: '2026-11-20', note: '', source: 'manual', created_at: '' },
          { status: 201 },
        )
      }),
    )
    renderApp('/')

    const chip = await screen.findByRole('link', { name: 'Level 3 · 320 points (see your badges)' })
    expect(chip).toHaveAttribute('href', '/profile')
    expect(calls.count).toBe(1)

    await userEvent.click(screen.getByRole('button', { name: 'Mark Read as done' }))

    await waitFor(() => expect(calls.count).toBe(2))
  })

  it('stays hidden if the level can’t be loaded', async () => {
    const calls = fakeBadges('error')
    startLoggedIn()
    fakeToday(makeToday([READ]))
    renderApp('/')
    await screen.findByRole('heading', { name: 'Due today' })

    await waitFor(() => expect(calls.count).toBe(1))
    expect(screen.queryByRole('link', { name: /^Level/ })).not.toBeInTheDocument()
  })
})

describe('Points & badges on a friend’s profile', () => {
  const achievements = {
    points: 120,
    level: 2,
    level_points: 100,
    next_level_points: 250,
    badges: [ON_FIRE],
  }

  it('shows their level and earned badges', async () => {
    fakeProfile(makeProfile(AARAV, { friendship_status: 'friends', habits: [], achievements }))
    startLoggedIn()
    const view = renderApp('/people/aarav')

    const region = within(await screen.findByRole('region', { name: 'Points & badges' }))
    expect(region.getByRole('progressbar', { name: 'Level 2' })).toHaveAttribute(
      'aria-valuetext',
      '130 points to level 3',
    )
    const list = region.getByRole('list', { name: `${AARAV.full_name}'s badges` })
    expect(within(list).getByRole('listitem')).toHaveTextContent('On fire')
    await expectNoAxeViolations(view.container)
  })

  it('says so when they have no badges yet', async () => {
    fakeProfile(
      makeProfile(AARAV, {
        friendship_status: 'friends',
        habits: [],
        achievements: { ...achievements, badges: [] },
      }),
    )
    startLoggedIn()
    renderApp('/people/aarav')

    const region = within(await screen.findByRole('region', { name: 'Points & badges' }))
    expect(region.getByText('No badges yet.')).toBeInTheDocument()
  })

  it('is left out for people who aren’t friends', async () => {
    fakeProfile(makeProfile(AARAV))
    startLoggedIn()
    renderApp('/people/aarav')

    await screen.findByRole('heading', { level: 1, name: AARAV.full_name })
    expect(screen.queryByRole('region', { name: 'Points & badges' })).not.toBeInTheDocument()
  })
})
