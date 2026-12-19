import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../../test/axe'
import { AARAV, fakeProfile, makeProfile } from '../../test/friends'
import { fakeHabitPage, makeHabit } from '../../test/habits'
import {
  fakePremium,
  fakeVerifyPremium,
  makePayment,
  makePremiumStatus,
  PREMIUM_STATUS,
} from '../../test/premium'
import { renderApp } from '../../test/renderApp'
import { apiUrl, server, testUser } from '../../test/server'
import { startLoggedIn } from '../../test/session'
import { endDate, lengthText, usageText } from './premiumText'

const LIMIT = {
  code: 'premium_required',
  detail:
    'The free plan has up to 5 active habits. Archive one, or go Premium for unlimited habits.',
}

async function openPremium() {
  startLoggedIn()
  const view = renderApp('/premium')
  await screen.findByRole('heading', { level: 1, name: 'Premium' })
  return view
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('premium text', () => {
  it('says dates, usage and lengths simply', () => {
    expect(endDate('2027-01-19T06:00:00Z')).toBe('19 Jan 2027')
    expect(usageText({ used: 3, limit: 5 }, 'habit', 'habits')).toBe('3 of 5 habits')
    expect(usageText({ used: 1, limit: null }, 'habit', 'habits')).toBe('1 habit')
    expect(lengthText(30)).toBe('30 days')
    expect(lengthText(365)).toBe('1 year')
  })
})

describe('Premium page', () => {
  it('shows my free plan, the comparison and the plans', async () => {
    fakePremium()
    await openPremium()

    expect(document.title).toBe('Premium | HabitSquad')
    expect(screen.getByText("You're on the free plan.")).toBeInTheDocument()
    expect(
      screen.getByText('You have 3 of 5 active habits and 1 of 2 squads you created.'),
    ).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Free and Premium compared' })
    const habitsRow = within(table).getByRole('row', { name: /Active habits/ })
    expect(habitsRow).toHaveTextContent('Up to 5')
    expect(habitsRow).toHaveTextContent('Unlimited')
    expect(screen.getByRole('heading', { level: 2, name: 'Choose a plan' })).toBeInTheDocument()
    const plans = within(screen.getByRole('list', { name: 'Plans' })).getAllByRole('listitem')
    expect(plans[0]).toHaveTextContent('MonthlyRs 150 / 30 days')
    expect(plans[1]).toHaveTextContent('YearlyRs 1,500 / 1 year')
    expect(plans[1]).toHaveTextContent('Save 18%')
    expect(screen.getByText(/no real money/)).toBeInTheDocument()
  })

  it('sends me to eSewa with the form for the plan I chose', async () => {
    const bought = fakePremium()
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {})
    await openPremium()

    await userEvent.click(
      screen.getByRole('button', { name: 'Pay Rs 1,500 with eSewa for the Yearly plan' }),
    )

    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1))
    expect(bought).toEqual(['yearly'])
    const form = submit.mock.contexts[0] as HTMLFormElement
    expect(form.action).toBe('https://rc-epay.esewa.com.np/api/epay/main/v2/form')
    expect(form.method).toBe('post')
    const amount = form.elements.namedItem('total_amount') as HTMLInputElement
    expect(amount.value).toBe('1500')
  })

  it('shows when it can’t start a payment', async () => {
    fakePremium()
    server.use(
      http.post(apiUrl('/premium/buy/'), () =>
        HttpResponse.json({ detail: 'Too many tries.' }, { status: 400 }),
      ),
    )
    await openPremium()

    await userEvent.click(screen.getByRole('button', { name: /for the Monthly plan$/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many tries.')
    expect(screen.getByRole('button', { name: /for the Monthly plan$/ })).toBeEnabled()
  })

  it('says until when I’m Premium and offers more time', async () => {
    fakePremium(PREMIUM_STATUS)
    await openPremium()

    expect(screen.getByText(/You're Premium/).closest('p')).toHaveTextContent(
      "You're Premium until 19 Jan 2027. Buying again adds the days to that date.",
    )
    expect(
      screen.getByText('You have 8 active habits and 3 squads you created.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Add more time' })).toBeInTheDocument()
  })

  it('has no accessibility problems', async () => {
    fakePremium()
    const { container } = await openPremium()

    await expectNoAxeViolations(container)
  })
})

describe('Coming back from eSewa', () => {
  it('a paid payment makes me Premium everywhere', async () => {
    const sent = fakeVerifyPremium({
      payment: makePayment({ status: 'paid', premium_until: '2027-01-19T06:00:00Z' }),
      is_premium: true,
      premium_until: '2027-01-19T06:00:00Z',
    })
    startLoggedIn()
    // GET /auth/me/: free when the app opens, Premium when it's loaded again.
    let meCalls = 0
    server.use(
      http.get(apiUrl('/auth/me/'), () => {
        meCalls += 1
        return HttpResponse.json(
          meCalls === 1
            ? testUser
            : { ...testUser, is_premium: true, premium_until: '2027-01-19T06:00:00Z' },
        )
      }),
    )
    renderApp('/premium/HSP-1/done?data=abc')

    expect(
      await screen.findByRole('heading', { level: 1, name: "You're Premium! ⭐" }),
    ).toBeInTheDocument()
    expect(screen.getByText(/lasts until 19 Jan 2027/)).toBeInTheDocument()
    expect(sent).toEqual([{ transaction_uuid: 'HSP-1', data: 'abc' }])
    await waitFor(() => expect(meCalls).toBe(2))

    // So the account menu now says "Premium".
    await userEvent.click(screen.getByRole('button', { name: /account menu$/ }))
    expect(screen.getByRole('link', { name: 'Premium' })).toHaveAttribute('href', '/premium')
  })

  it('a failed payment says nothing was taken', async () => {
    const sent = fakeVerifyPremium({
      payment: makePayment({ status: 'failed' }),
      is_premium: false,
      premium_until: null,
    })
    startLoggedIn()
    renderApp('/premium/HSP-1/failed')

    expect(
      await screen.findByRole('heading', { name: "The payment didn't go through" }),
    ).toBeInTheDocument()
    expect(sent).toEqual([{ transaction_uuid: 'HSP-1' }])
    expect(screen.getByRole('link', { name: 'Go to the Premium page' })).toHaveAttribute(
      'href',
      '/premium',
    )
  })

  it('eSewa being unreachable says it’s still being checked', async () => {
    fakeVerifyPremium({ status: 503, detail: "We couldn't reach eSewa to check the payment." })
    startLoggedIn()
    renderApp('/premium/HSP-1/done?data=abc')

    expect(
      await screen.findByRole('heading', { name: 'Payment still being checked' }),
    ).toBeInTheDocument()
    expect(screen.getByText("We couldn't reach eSewa to check the payment.")).toBeInTheDocument()
  })

  it('has no accessibility problems', async () => {
    fakeVerifyPremium({
      payment: makePayment({ status: 'paid' }),
      is_premium: true,
      premium_until: '2027-01-19T06:00:00Z',
    })
    startLoggedIn()
    const { container } = renderApp('/premium/HSP-1/done?data=abc')
    await screen.findByRole('heading', { level: 1 })

    await expectNoAxeViolations(container)
  })
})

describe('Premium around the app', () => {
  it('the account menu offers Premium', async () => {
    startLoggedIn()
    renderApp('/')

    await userEvent.click(await screen.findByRole('button', { name: /account menu$/ }))

    expect(screen.getByRole('link', { name: 'Go Premium' })).toHaveAttribute('href', '/premium')
  })

  it('my profile shows my plan', async () => {
    fakePremium(makePremiumStatus())
    startLoggedIn()
    renderApp('/profile')

    const section = await screen.findByRole('region', { name: 'Your plan' })
    expect(
      await within(section).findByText(/3 of 5 active habits, 1 of 2 squads you created/),
    ).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'See Premium' })).toHaveAttribute(
      'href',
      '/premium',
    )
  })

  it('my profile shows when Premium ends, and the ⭐', async () => {
    fakePremium(PREMIUM_STATUS)
    startLoggedIn({ ...testUser, is_premium: true, premium_until: '2027-01-19T06:00:00Z' })
    renderApp('/profile')

    const section = await screen.findByRole('region', { name: 'Your plan' })
    expect(await within(section).findByText(/until 19 Jan 2027/)).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'Extend Premium' })).toBeInTheDocument()
    expect(screen.getByText('@sam').closest('p')).toHaveTextContent('@sam ⭐ Premium')
  })

  it('a Premium friend has a ⭐ on their profile', async () => {
    fakeProfile(makeProfile(AARAV, { is_premium: true }))
    startLoggedIn()
    renderApp('/people/aarav')

    await screen.findByRole('heading', { level: 1, name: 'Aarav Shrestha' })
    expect(screen.getByText('@aarav').closest('p')).toHaveTextContent('@aarav ⭐ Premium')
  })
})

describe('Free limits', () => {
  it('a 6th habit explains the limit and links to Premium', async () => {
    server.use(http.post(apiUrl('/habits/'), () => HttpResponse.json(LIMIT, { status: 403 })))
    startLoggedIn()
    renderApp('/habits/new')
    await screen.findByRole('heading', { name: 'New habit' })

    await userEvent.type(screen.getByLabelText('Name'), 'Stretch')
    await userEvent.click(screen.getByRole('button', { name: 'Create habit' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The free plan has up to 5 active habits.')
    expect(within(alert).getByRole('link', { name: 'See Premium plans' })).toHaveAttribute(
      'href',
      '/premium',
    )
  })

  it('other errors don’t mention Premium', async () => {
    server.use(
      http.post(apiUrl('/habits/'), () =>
        HttpResponse.json({ detail: 'Something else.' }, { status: 400 }),
      ),
    )
    startLoggedIn()
    renderApp('/habits/new')
    await screen.findByRole('heading', { name: 'New habit' })

    await userEvent.type(screen.getByLabelText('Name'), 'Stretch')
    await userEvent.click(screen.getByRole('button', { name: 'Create habit' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Something else.')
    expect(within(alert).queryByRole('link')).not.toBeInTheDocument()
  })

  it('a 3rd squad explains the limit and links to Premium', async () => {
    server.use(
      http.get(apiUrl('/friends/'), () => HttpResponse.json([])),
      http.post(apiUrl('/squads/'), () =>
        HttpResponse.json(
          { code: 'premium_required', detail: 'The free plan lets you create up to 2 squads.' },
          { status: 403 },
        ),
      ),
    )
    startLoggedIn()
    renderApp('/squads/new')
    await screen.findByRole('heading', { level: 1, name: 'New squad' })

    await userEvent.type(screen.getByLabelText('Name'), 'Readers')
    await userEvent.click(screen.getByRole('button', { name: 'Create squad' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('up to 2 squads')
    expect(within(alert).getByRole('link', { name: 'See Premium plans' })).toBeInTheDocument()
  })

  it('unarchiving over the limit explains it and links to Premium', async () => {
    const habit = makeHabit({ id: 3, name: 'Read', archived: true })
    fakeHabitPage(habit)
    server.use(http.patch(apiUrl('/habits/3/'), () => HttpResponse.json(LIMIT, { status: 403 })))
    startLoggedIn()
    renderApp('/habits/3')
    await screen.findByRole('heading', { level: 1, name: 'Read' })

    await userEvent.click(screen.getByRole('button', { name: 'Unarchive' }))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('link', { name: 'See Premium plans' })).toBeInTheDocument()
  })
})
