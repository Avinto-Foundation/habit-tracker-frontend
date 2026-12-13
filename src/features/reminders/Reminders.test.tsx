import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  getReminderSettings,
  unsubscribeFromReminders,
  updateReminderSettings,
} from '../../api/reminders'
import { expectNoAxeViolations } from '../../test/axe'
import { fakeInviteByEmail, fakeReminders, fakeUnsubscribe } from '../../test/reminders'
import { renderApp } from '../../test/renderApp'
import { startLoggedIn } from '../../test/session'
import { testUser } from '../../test/server'
import InviteByEmailForm from '../invites/InviteByEmailForm'
import { REMINDER_TIMES, timeLabel } from './reminderTimes'

async function openReminders() {
  startLoggedIn()
  renderApp('/profile')
  await screen.findByRole('heading', { level: 1, name: testUser.full_name })
  const region = within(screen.getByRole('region', { name: 'Reminders' }))
  await region.findByLabelText('Remind me every day')
  return region
}

describe('reminder times', () => {
  it('every quarter hour, shown as am / pm', () => {
    expect(REMINDER_TIMES).toHaveLength(96)
    expect(REMINDER_TIMES.slice(0, 2)).toEqual(['00:00', '00:15'])
    expect(REMINDER_TIMES.at(-1)).toBe('23:45')
    expect(timeLabel('00:15')).toBe('12:15 am')
    expect(timeLabel('12:00')).toBe('12:00 pm')
    expect(timeLabel('20:00')).toBe('8:00 pm')
  })
})

describe('Reminders on the Profile page', () => {
  it('shows the saved settings', async () => {
    fakeReminders({ enabled: true, time: '07:30' })

    const region = await openReminders()

    expect(region.getByLabelText('Remind me every day')).toBeChecked()
    const time = region.getByLabelText('Time')
    expect(time).toHaveValue('07:30')
    expect(time).toHaveAccessibleDescription(
      'In your time zone (Asia / Kathmandu). By email, and as a notification on devices where you turned them on. Only sent if you still have habits to do that day.',
    )
  })

  it('changes the time', async () => {
    const sent = fakeReminders()
    const region = await openReminders()

    await userEvent.selectOptions(region.getByLabelText('Time'), '7:00 am')
    await userEvent.click(region.getByRole('button', { name: 'Save reminders' }))

    expect(await region.findByRole('alert')).toHaveTextContent(
      "Saved. We'll remind you at 7:00 am if you still have habits to do.",
    )
    expect(sent).toEqual([{ enabled: true, time: '07:00' }])
  })

  it('turns them off (the time is disabled while off)', async () => {
    const sent = fakeReminders()
    const region = await openReminders()

    await userEvent.click(region.getByLabelText('Remind me every day'))
    expect(region.getByLabelText('Time')).toBeDisabled()
    await userEvent.click(region.getByRole('button', { name: 'Save reminders' }))

    expect(await region.findByRole('alert')).toHaveTextContent(
      "Saved. You won't get daily reminders.",
    )
    expect(sent).toEqual([{ enabled: false, time: '20:00' }])
  })

  it("shows the server's message if saving fails", async () => {
    fakeReminders(undefined, { error: 'Pick a time on the hour or at :15, :30 or :45.' })
    const region = await openReminders()

    await userEvent.click(region.getByRole('button', { name: 'Save reminders' }))

    expect(await region.findByRole('alert')).toHaveTextContent(
      'Pick a time on the hour or at :15, :30 or :45.',
    )
  })

  it('says so if the settings can’t be loaded', async () => {
    fakeReminders(undefined, { loadFails: true })
    startLoggedIn()
    renderApp('/profile')

    const region = within(await screen.findByRole('region', { name: 'Reminders' }))
    expect(await region.findByRole('alert')).toHaveTextContent('Something went wrong on our side.')
  })

  it('has no accessibility problems', async () => {
    fakeReminders()
    await openReminders()

    await expectNoAxeViolations(screen.getByRole('region', { name: 'Reminders' }))
  })
})

describe('Unsubscribe page', () => {
  it('turns reminders off from the email link, without logging in', async () => {
    const tokens = fakeUnsubscribe('good-token')

    renderApp('/unsubscribe/good-token')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reminders turned off' }),
    ).toBeInTheDocument()
    expect(screen.getByText("You won't get daily reminders any more.")).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Changed your mind? Turn them back on in your profile' }),
    ).toHaveAttribute('href', '/profile')
    expect(tokens.at(-1)).toBe('good-token')
  })

  it('works when logged in too', async () => {
    fakeUnsubscribe('good-token')
    startLoggedIn()

    renderApp('/unsubscribe/good-token')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reminders turned off' }),
    ).toBeInTheDocument()
  })

  it('explains a broken link', async () => {
    fakeUnsubscribe('good-token')

    const { container } = renderApp('/unsubscribe/old-token')

    expect(
      await screen.findByRole('heading', { level: 1, name: "This link doesn't work" }),
    ).toBeInTheDocument()
    expect(screen.getByText(/turn reminders off on your profile page/)).toBeInTheDocument()
    await expectNoAxeViolations(container)
  })
})

describe('Invite by email', () => {
  function emailField() {
    return screen.getByRole('textbox', { name: 'Invite by email' })
  }

  it('sends the invite and clears the field', async () => {
    const sent = fakeInviteByEmail()
    render(<InviteByEmailForm />)

    await userEvent.type(emailField(), '  nisha@example.com ')
    await userEvent.click(screen.getByRole('button', { name: 'Send invite' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Invite sent to nisha@example.com.')
    expect(sent).toEqual(['nisha@example.com'])
    expect(emailField()).toHaveValue('')
  })

  it('checks the address before sending', async () => {
    const sent = fakeInviteByEmail()
    render(<InviteByEmailForm />)

    await userEvent.click(screen.getByRole('button', { name: 'Send invite' }))
    expect(emailField()).toHaveAccessibleDescription(/Enter an email address\./)
    expect(emailField()).toHaveFocus()

    await userEvent.type(emailField(), 'nisha@')
    await userEvent.click(screen.getByRole('button', { name: 'Send invite' }))
    expect(emailField()).toHaveAccessibleDescription(/Enter a valid email address/)
    expect(sent).toEqual([])
  })

  it("shows the server's problem with the address under the field", async () => {
    fakeInviteByEmail(400, "That's your own email.")
    render(<InviteByEmailForm />)

    await userEvent.type(emailField(), 'sam@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Send invite' }))

    await waitFor(() => expect(emailField()).toHaveAccessibleDescription(/That's your own email\./))
    expect(emailField()).toHaveFocus()
  })

  it.each([
    [429, "You've done that too many times."],
    [503, "We couldn't send the email. Please try again later."],
  ])('explains a %i', async (status, message) => {
    fakeInviteByEmail(status)
    render(<InviteByEmailForm />)

    await userEvent.type(emailField(), 'nisha@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Send invite' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(emailField()).toHaveValue('nisha@example.com') // kept, to try again
  })

  it('is on the Friends page, inside the invite card', async () => {
    const { fakeFriendLists } = await import('../../test/friends')
    fakeFriendLists()
    startLoggedIn()
    renderApp('/friends')

    const card = within(await screen.findByRole('region', { name: /Invite friends/ }))
    expect(card.getByRole('textbox', { name: 'Invite by email' })).toBeInTheDocument()
    await expectNoAxeViolations(screen.getByRole('region', { name: /Invite friends/ }))
  })
})

describe('reminder API calls', () => {
  it('get, change and unsubscribe', async () => {
    const sent = fakeReminders()
    const tokens = fakeUnsubscribe('t 1')

    expect(await getReminderSettings()).toEqual({ enabled: true, time: '20:00' })
    expect(await updateReminderSettings({ time: '06:45' })).toEqual({
      enabled: true,
      time: '06:45',
    })
    await unsubscribeFromReminders('t 1')

    expect(sent).toEqual([{ time: '06:45' }])
    expect(tokens).toEqual(['t 1'])
  })
})
