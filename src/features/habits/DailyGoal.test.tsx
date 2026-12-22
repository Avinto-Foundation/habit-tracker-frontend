import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { DayState, Today } from '../../api/types'
import { expectNoAxeViolations } from '../../test/axe'
import {
  fakeHabitPage,
  fakeToday,
  makeHabit,
  makeStats,
  makeToday,
  makeTodayHabit,
} from '../../test/habits'
import { renderApp } from '../../test/renderApp'
import { apiUrl, server } from '../../test/server'
import { startLoggedIn } from '../../test/session'
import { withCount } from '../today/todayState'
import { goalText, isCounted, progressText } from './dailyGoal'

const WATER_HABIT = {
  id: 4,
  name: 'Drink water',
  target: '',
  icon: '💧',
  daily_goal: 8,
  unit: 'glasses',
}
const water = (count: number) => makeTodayHabit(WATER_HABIT, { count, done_today: count >= 8 })

/** Fake POST /habits/4/count/: answers like the backend, then Today shows `after`. */
function fakeCount(start: number) {
  const sent: unknown[] = []
  let count = start
  server.use(
    http.post(apiUrl('/habits/4/count/'), async ({ request }) => {
      const body = (await request.json()) as { change: 1 | -1 }
      sent.push(body)
      count = Math.max(count + body.change, 0)
      fakeToday(makeToday([water(count)]))
      const answer: DayState = {
        date: '2026-11-20',
        count,
        daily_goal: 8,
        unit: 'glasses',
        done: count >= 8,
        checkin: null,
      }
      return HttpResponse.json(answer)
    }),
  )
  return sent
}

async function openToday(today: Today) {
  startLoggedIn()
  fakeToday(today)
  const view = renderApp('/')
  await screen.findByRole('heading', { name: 'Due today' })
  return view
}

describe('daily goal text', () => {
  it('says the goal and progress simply', () => {
    const habit = makeHabit({ daily_goal: 8, unit: 'glasses' })
    expect(isCounted(habit)).toBe(true)
    expect(isCounted(makeHabit())).toBe(false)
    expect(goalText(habit)).toBe('8 glasses a day')
    expect(progressText(habit, 3)).toBe('3 of 8 glasses')
    expect(progressText(makeHabit({ daily_goal: 3 }), 1)).toBe('1 of 3 times')
  })

  it('counts up to done and back, never below 0', () => {
    let today = makeToday([water(7)])
    today = withCount(today, 4, 1)
    expect(today.due[0]).toMatchObject({ count: 8, done_today: true })
    expect(today.summary.done).toBe(1)
    today = withCount(today, 4, -1)
    expect(today.due[0]).toMatchObject({ count: 7, done_today: false })
    expect(withCount(makeToday([water(0)]), 4, -1).due[0].count).toBe(0)
  })
})

describe('Today page: habits counted through the day', () => {
  it('shows the progress with + and − instead of a tick', async () => {
    await openToday(makeToday([water(3)]))

    const row = screen.getByRole('link', { name: 'Drink water' }).closest('li')!
    expect(within(row).getByText('3 of 8 glasses')).toBeInTheDocument()
    const bar = within(row).getByRole('progressbar', { name: 'Drink water today' })
    expect(bar).toHaveAttribute('aria-valuenow', '3')
    expect(bar).toHaveAttribute('aria-valuemax', '8')
    expect(within(row).getByRole('button', { name: 'Add one to Drink water' })).toBeEnabled()
    expect(within(row).getByRole('button', { name: 'Take one off Drink water' })).toBeEnabled()
    expect(within(row).queryByRole('button', { name: /^Mark/ })).not.toBeInTheDocument()
  })

  it('each tap adds one, and the eighth glass makes it done', async () => {
    const sent = fakeCount(6)
    await openToday(makeToday([water(6)]))

    await userEvent.click(screen.getByRole('button', { name: 'Add one to Drink water' }))
    expect(await screen.findByText('7 of 8 glasses')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('0 of 1 done')

    await userEvent.click(screen.getByRole('button', { name: 'Add one to Drink water' }))
    expect(await screen.findByText('8 of 8 glasses')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('1 of 1 done'))
    expect(sent).toEqual([{ change: 1 }, { change: 1 }])
  })

  it('takes one off', async () => {
    const sent = fakeCount(3)
    await openToday(makeToday([water(3)]))

    await userEvent.click(screen.getByRole('button', { name: 'Take one off Drink water' }))

    expect(await screen.findByText('2 of 8 glasses')).toBeInTheDocument()
    expect(sent).toEqual([{ change: -1 }])
  })

  it('can’t go below nothing', async () => {
    await openToday(makeToday([water(0)]))

    expect(screen.getByRole('button', { name: 'Take one off Drink water' })).toBeDisabled()
  })

  it('goes back and explains when saving fails', async () => {
    server.use(http.post(apiUrl('/habits/4/count/'), () => HttpResponse.error()))
    await openToday(makeToday([water(3)]))

    await userEvent.click(screen.getByRole('button', { name: 'Add one to Drink water' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save “Drink water”")
    expect(screen.getByText('3 of 8 glasses')).toBeInTheDocument()
  })

  it('has no accessibility problems', async () => {
    const { container } = await openToday(makeToday([water(3)]))

    await expectNoAxeViolations(container)
  })
})

describe('Habit form: times a day', () => {
  it('creates a habit counted 8 glasses a day', async () => {
    let body: unknown
    server.use(
      http.post(apiUrl('/habits/'), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(makeHabit({ ...WATER_HABIT }), { status: 201 })
      }),
      http.get(apiUrl('/habits/'), () => HttpResponse.json([])),
    )
    startLoggedIn()
    renderApp('/habits/new')
    await screen.findByRole('heading', { name: 'New habit' })

    expect(screen.getByLabelText('Times a day')).toHaveValue(1)
    expect(screen.queryByLabelText('Counted in (optional)')).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Name'), 'Drink water')
    await userEvent.clear(screen.getByLabelText('Times a day'))
    await userEvent.type(screen.getByLabelText('Times a day'), '8')
    await userEvent.type(screen.getByLabelText('Counted in (optional)'), 'glasses')
    await userEvent.click(screen.getByRole('button', { name: 'Create habit' }))

    await waitFor(() => expect(body).toMatchObject({ daily_goal: 8, unit: 'glasses' }))
  })

  it('needs 1 to 50', async () => {
    startLoggedIn()
    renderApp('/habits/new')
    await screen.findByRole('heading', { name: 'New habit' })

    await userEvent.type(screen.getByLabelText('Name'), 'Water')
    await userEvent.clear(screen.getByLabelText('Times a day'))
    await userEvent.type(screen.getByLabelText('Times a day'), '0')
    await userEvent.click(screen.getByRole('button', { name: 'Create habit' }))

    expect(await screen.findByText('Choose 1 to 50.')).toBeInTheDocument()
  })
})

describe('Habit page: today’s count', () => {
  it('shows the goal and adds one for today', async () => {
    const habit = makeHabit({ ...WATER_HABIT, created_at: '2026-11-10T08:00:00Z' })
    fakeHabitPage(habit, makeStats({ habit: 4, count_today: 2 }))
    const sent: unknown[] = []
    server.use(
      http.post(apiUrl('/habits/4/count/'), async ({ request }) => {
        sent.push(await request.json())
        fakeHabitPage(habit, makeStats({ habit: 4, count_today: 3 }))
        return HttpResponse.json({})
      }),
    )
    startLoggedIn()
    renderApp('/habits/4')
    await screen.findByRole('heading', { level: 1, name: 'Drink water' })

    expect(screen.getByText(/8 glasses a day/)).toBeInTheDocument()
    expect(screen.getByText(/2 of 8 glasses/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Add one to Drink water for today' }))

    expect(await screen.findByText(/3 of 8 glasses/)).toBeInTheDocument()
    expect(sent).toEqual([{ change: 1 }])
    // Yesterday is still ticked off in one go.
    expect(screen.getByRole('button', { name: 'Mark yesterday as done' })).toBeInTheDocument()
  })
})
