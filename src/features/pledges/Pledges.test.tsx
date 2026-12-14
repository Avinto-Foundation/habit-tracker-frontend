import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../../test/axe'
import {
  fakeChallenge,
  fakeCreateChallenge,
  makeChallengeDetail,
  makeEntry,
} from '../../test/challenges'
import { AARAV, MAYA } from '../../test/friends'
import { fakeHabitList, makeHabit } from '../../test/habits'
import { UUID, fakeStartPledge, fakeVerifyPledge, makePledge } from '../../test/pledges'
import { renderApp } from '../../test/renderApp'
import { startLoggedIn } from '../../test/session'
import { fakeSquad, makeSquad, ME } from '../../test/squads'
import { checkAmount, pledgeSentence, rupees } from './pledgeText'

// Friday 20 Nov 2026 in Kathmandu.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-20T06:00:00Z'))
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.querySelectorAll('form[hidden]').forEach((form) => form.remove())
})

/** Coming up, I've joined, nobody has pledged. */
function upcoming(overrides: Parameters<typeof makeChallengeDetail>[0] = {}) {
  return makeChallengeDetail({
    status: 'upcoming',
    start_date: '2026-11-21',
    end_date: '2026-12-04',
    cause: 'clean_water',
    cause_label: 'Clean water',
    can_leave: true,
    can_pledge: true,
    ...overrides,
  })
}

async function openChallenge() {
  startLoggedIn()
  renderApp('/challenges/7')
  await screen.findByRole('heading', { level: 1, name: 'Read every day' })
}

const pledgeBox = () => screen.getByRole('region', { name: /Pledge money/ })

describe('pledge text', () => {
  it('amounts and what each status means', () => {
    expect(rupees(1000)).toBe('Rs 1,000')
    expect(checkAmount(' 500 ')).toEqual({ amount: 500 })
    expect(checkAmount('99')).toEqual({ error: 'Pledge at least Rs 100.' })
    expect(checkAmount('5001')).toEqual({ error: 'Pledge at most Rs 5,000.' })
    expect(checkAmount('12.5')).toEqual({ error: 'Enter a whole number of rupees.' })
    expect(pledgeSentence(makePledge('paid'), 'Clean water')).toBe(
      'You pledged Rs 500. Complete the challenge to get it back; otherwise it goes to Clean water.',
    )
    expect(pledgeSentence(makePledge('refund_due'), 'x')).toBe(
      'Your Rs 500 will be paid back to you.',
    )
    expect(pledgeSentence(makePledge('forfeited', { amount: 1000 }), 'Planting trees')).toBe(
      'Your Rs 1,000 went to Planting trees.',
    )
  })
})

describe('Pledging on the challenge page', () => {
  it('shows the cause, the total at stake and who pledged', async () => {
    fakeChallenge(
      upcoming({
        total_pledged: 800,
        can_pledge: false,
        my_pledge: makePledge('paid', { amount: 300 }),
        participants: [
          makeEntry(AARAV, 0, { pledged: 500 }),
          makeEntry(ME, 0, { pledged: 300 }),
          makeEntry(MAYA, 0),
        ],
      }),
    )
    await openChallenge()

    expect(screen.getByText('Clean water')).toBeInTheDocument()
    expect(screen.getByText('Rs 800 at stake (test mode)')).toBeInTheDocument()
    const rows = within(screen.getByRole('list', { name: 'Leaderboard' })).getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent('Pledged Rs 500')
    expect(rows[2]).not.toHaveTextContent('Pledged')
    expect(pledgeBox()).toHaveTextContent(
      'Paid: You pledged Rs 300. Complete the challenge to get it back; otherwise it goes to Clean water.',
    )
    expect(within(pledgeBox()).queryByRole('button')).not.toBeInTheDocument()
    await expectNoAxeViolations(document.body)
  })

  it('sends me to eSewa with the signed form', async () => {
    fakeChallenge(upcoming())
    const sent = fakeStartPledge()
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {})
    await openChallenge()

    expect(pledgeBox()).toHaveTextContent('Test mode')
    expect(pledgeBox()).toHaveTextContent('no real money')
    const amount = within(pledgeBox()).getByLabelText('Amount (Rs)')
    await userEvent.clear(amount)
    await userEvent.type(amount, '800')
    await userEvent.click(within(pledgeBox()).getByRole('button', { name: 'Pledge with eSewa' }))

    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1))
    expect(sent).toEqual([{ amount: 800 }])
    const form = submit.mock.contexts[0] as HTMLFormElement
    expect(form.method).toBe('post')
    expect(form.action).toBe('https://rc-epay.esewa.com.np/api/epay/main/v2/form')
    const inputs = [...form.querySelectorAll('input')]
    expect(inputs.every((input) => input.type === 'hidden')).toBe(true)
    expect(Object.fromEntries(inputs.map((input) => [input.name, input.value]))).toEqual({
      amount: '800',
      transaction_uuid: UUID,
      signature: 'sig==',
    })
    await expectNoAxeViolations(document.body)
  })

  it('checks the amount before going anywhere', async () => {
    fakeChallenge(upcoming())
    const sent = fakeStartPledge()
    await openChallenge()

    const amount = within(pledgeBox()).getByLabelText('Amount (Rs)')
    await userEvent.clear(amount)
    await userEvent.type(amount, '50')
    await userEvent.click(within(pledgeBox()).getByRole('button', { name: 'Pledge with eSewa' }))

    expect(await within(pledgeBox()).findByText('Pledge at least Rs 100.')).toBeInTheDocument()
    expect(amount).toHaveAttribute('aria-invalid', 'true')
    expect(sent).toEqual([])
  })

  it("shows the server's reason when it says no", async () => {
    fakeChallenge(upcoming())
    fakeStartPledge({
      status: 400,
      body: { detail: "It has started, so it's too late to pledge." },
    })
    await openChallenge()

    await userEvent.click(within(pledgeBox()).getByRole('button', { name: 'Pledge with eSewa' }))

    expect(await within(pledgeBox()).findByRole('alert')).toHaveTextContent(
      "It has started, so it's too late to pledge.",
    )
    expect(within(pledgeBox()).getByRole('button', { name: 'Pledge with eSewa' })).toBeEnabled()
  })

  it('checks a payment that is still waiting', async () => {
    fakeChallenge(upcoming({ my_pledge: makePledge('pending') }))
    const sent = fakeVerifyPledge(makePledge('paid'))
    await openChallenge()

    expect(pledgeBox()).toHaveTextContent('Waiting for eSewa: Your Rs 500 payment is waiting')
    expect(
      within(pledgeBox()).getByRole('button', { name: 'Pledge again with eSewa' }),
    ).toBeInTheDocument()
    await userEvent.click(within(pledgeBox()).getByRole('button', { name: 'Check payment' }))

    await waitFor(() => expect(pledgeBox()).toHaveTextContent('Paid: You pledged Rs 500.'))
    expect(sent).toEqual([{ transaction_uuid: UUID }])
  })

  it("isn't shown when I'm not in it and never pledged", async () => {
    fakeChallenge(upcoming({ me: null, can_join: true, can_leave: false, can_pledge: false }))
    fakeHabitList([makeHabit()])
    await openChallenge()

    expect(screen.queryByRole('region', { name: /Pledge money/ })).not.toBeInTheDocument()
  })
})

describe('New challenge: the cause', () => {
  it('sends the cause picked', async () => {
    fakeSquad(makeSquad())
    fakeHabitList([makeHabit()])
    const sent = fakeCreateChallenge()
    fakeChallenge(makeChallengeDetail({ id: 42 }))
    startLoggedIn()
    renderApp('/squads/5/challenges/new')
    await screen.findByRole('heading', { level: 1, name: 'New challenge' })

    expect(screen.getByLabelText('Cause')).toHaveValue('education')
    await userEvent.type(screen.getByLabelText('Name'), 'Run')
    await userEvent.selectOptions(screen.getByLabelText('Cause'), 'Planting trees')
    await userEvent.click(screen.getByRole('button', { name: 'Start challenge' }))

    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0].cause).toBe('trees')
  })
})

describe('Coming back from eSewa', () => {
  it('a paid pledge (eSewa’s data is passed on)', async () => {
    const sent = fakeVerifyPledge(makePledge('paid'))
    startLoggedIn()
    renderApp(`/pledges/${UUID}/done?data=eyJhIjoxfQ==`)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pledge paid' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Your Rs 500 is on the challenge/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to the challenge' })).toHaveAttribute(
      'href',
      '/challenges/7',
    )
    expect(sent.at(-1)).toEqual({ transaction_uuid: UUID, data: 'eyJhIjoxfQ==' })
    await expectNoAxeViolations(document.body)
  })

  it('a failed payment', async () => {
    const sent = fakeVerifyPledge(makePledge('failed'))
    startLoggedIn()
    renderApp(`/pledges/${UUID}/failed`)

    expect(
      await screen.findByRole('heading', { level: 1, name: "The payment didn't go through" }),
    ).toBeInTheDocument()
    expect(sent.at(-1)).toEqual({ transaction_uuid: UUID })
  })

  it('when eSewa can’t be reached', async () => {
    fakeVerifyPledge({ status: 503, detail: "We couldn't reach eSewa to check the payment." })
    startLoggedIn()
    renderApp(`/pledges/${UUID}/done?data=x`)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Payment still being checked' }),
    ).toBeInTheDocument()
    expect(screen.getByText("We couldn't reach eSewa to check the payment.")).toBeInTheDocument()
  })

  it('a forged or someone else’s link', async () => {
    fakeVerifyPledge({ status: 400, detail: "That payment answer isn't from eSewa." })
    startLoggedIn()
    renderApp(`/pledges/${UUID}/done?data=x`)

    expect(
      await screen.findByRole('heading', { level: 1, name: "This payment link doesn't work" }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to your squads' })).toBeInTheDocument()
  })
})
