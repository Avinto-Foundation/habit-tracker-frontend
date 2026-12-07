import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MESSAGES } from '../api/errors'
import { http, HttpResponse } from 'msw'
import { expectNoAxeViolations } from '../test/axe'
import { AARAV, fakeProfile, makeProfile, MAYA } from '../test/friends'
import { fakeReceivedNudges, fakeSendNudge, makeNudge } from '../test/nudges'
import { renderApp } from '../test/renderApp'
import { apiUrl, server } from '../test/server'
import { HOME_HEADING, startLoggedIn } from '../test/session'
import { fakeSquad, makeMember, makeSquad, ME } from '../test/squads'

const FRIEND = makeProfile(AARAV, { friendship_status: 'friends', friendship_id: 7, habits: [] })

async function openPerson(profile = FRIEND) {
  fakeProfile(profile)
  startLoggedIn()
  const view = renderApp('/people/aarav')
  await screen.findByRole('heading', { level: 1, name: 'Aarav Shrestha' })
  return view
}

const nudgeButton = () => screen.getByRole('button', { name: 'Nudge Aarav Shrestha' })

describe('Nudge button on a profile', () => {
  it('is shown when they can be nudged', async () => {
    await openPerson({ ...FRIEND, can_nudge: true })

    expect(nudgeButton()).toHaveAttribute('aria-expanded', 'false')
  })

  it('is not shown when there is nothing to nudge about', async () => {
    await openPerson()

    expect(screen.queryByRole('button', { name: /Nudge/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Nudged today')).not.toBeInTheDocument()
  })

  it('says when I already nudged them today', async () => {
    await openPerson({ ...FRIEND, nudged_today: true })

    expect(screen.getByText(/Nudged today/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Nudge/ })).not.toBeInTheDocument()
  })

  it('opens the messages, sends one and shows "Nudged today"', async () => {
    const user = userEvent.setup()
    const sent = fakeSendNudge()
    await openPerson({ ...FRIEND, can_nudge: true })

    await user.click(nudgeButton())
    expect(nudgeButton()).toHaveAttribute('aria-expanded', 'true')
    const group = within(screen.getByRole('group', { name: 'Send Aarav a nudge' }))
    await waitFor(() => expect(group.getByRole('button', { name: 'Keep going!' })).toHaveFocus())

    await user.click(group.getByRole('button', { name: "You've got this!" }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      "Nudge sent to Aarav: “You've got this!”",
    )
    expect(sent).toEqual([{ username: 'aarav', message: 'you_got_this' }])
    await waitFor(() => expect(screen.getByText(/Nudged today/)).toHaveFocus())
    expect(screen.queryByRole('button', { name: /Nudge/ })).not.toBeInTheDocument()
  })

  it('closes with Cancel or Escape and gives focus back', async () => {
    const user = userEvent.setup()
    await openPerson({ ...FRIEND, can_nudge: true })

    await user.click(nudgeButton())
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('group', { name: /nudge/ })).not.toBeInTheDocument()
    await waitFor(() => expect(nudgeButton()).toHaveFocus())

    await user.click(nudgeButton())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Keep going!' })).toHaveFocus())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('group', { name: /nudge/ })).not.toBeInTheDocument()
    await waitFor(() => expect(nudgeButton()).toHaveFocus())
  })

  it("shows the server's reason when it can't be sent", async () => {
    const user = userEvent.setup()
    fakeSendNudge('Aarav has done everything for today 🎉')
    await openPerson({ ...FRIEND, can_nudge: true })

    await user.click(nudgeButton())
    await user.click(screen.getByRole('button', { name: 'Keep going!' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Aarav has done everything for today 🎉',
    )
  })

  it('explains the hourly limit', async () => {
    const user = userEvent.setup()
    server.use(
      http.post(apiUrl('/nudges/'), () => HttpResponse.json({ detail: 'x' }, { status: 429 })),
    )
    await openPerson({ ...FRIEND, can_nudge: true })

    await user.click(nudgeButton())
    await user.click(screen.getByRole('button', { name: 'Keep going!' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.tooMany)
  })

  it('is not shown on my own profile', async () => {
    fakeProfile(makeProfile(ME, { friendship_status: 'self', habits: [] }))
    startLoggedIn()
    renderApp('/people/sam')
    await screen.findByRole('heading', { level: 1, name: ME.full_name })

    expect(screen.queryByRole('button', { name: /Nudge/ })).not.toBeInTheDocument()
  })

  it('has no accessibility problems while choosing', async () => {
    const user = userEvent.setup()
    const view = await openPerson({ ...FRIEND, can_nudge: true })

    await user.click(nudgeButton())

    await expectNoAxeViolations(view.container)
  })
})

describe('Nudge buttons on the squad page', () => {
  it('shows Nudge or "Nudged today" per member, never for me', async () => {
    const user = userEvent.setup()
    const sent = fakeSendNudge()
    fakeSquad(
      makeSquad({
        members: [
          makeMember(ME, 'owner', [], { can_nudge: false }),
          makeMember(AARAV, 'member', undefined, { can_nudge: true }),
          makeMember(MAYA, 'member', undefined, { nudged_today: true }),
        ],
      }),
    )
    startLoggedIn()
    renderApp('/squads/5')
    await screen.findByRole('heading', { level: 1, name: 'Morning runners' })

    expect(screen.getAllByRole('button', { name: /^Nudge/ })).toHaveLength(1)
    expect(screen.getByText(/Nudged today/)).toHaveTextContent('Nudged today (Maya Gurung)')

    await user.click(nudgeButton())
    await user.click(screen.getByRole('button', { name: "Don't break your streak!" }))

    await waitFor(() => expect(sent).toEqual([{ username: 'aarav', message: 'dont_break_streak' }]))
    await waitFor(() => expect(screen.getAllByText(/Nudged today/)).toHaveLength(2))
    expect(screen.getAllByText(/Nudged today/)[0]).toHaveTextContent(
      'Nudged today (Aarav Shrestha)',
    )
    expect(screen.queryByRole('button', { name: /^Nudge/ })).not.toBeInTheDocument()
  })
})

describe('Nudges on the Today page', () => {
  it('shows who nudged me, newest first', async () => {
    fakeReceivedNudges([makeNudge(2, MAYA, 'dont_break_streak', 5), makeNudge(1, AARAV)])
    startLoggedIn()
    const view = renderApp('/')
    await screen.findByRole('heading', { level: 1, name: HOME_HEADING })

    const section = await screen.findByRole('region', { name: 'Nudges for you' })
    const rows = within(section).getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent("Maya Gurung: “Don't break your streak!” · 5 min ago")
    expect(within(rows[1]).getByRole('link', { name: 'Aarav Shrestha' })).toHaveAttribute(
      'href',
      '/people/aarav',
    )
    await expectNoAxeViolations(view.container)
  })

  it('shows nothing when nobody nudged me', async () => {
    startLoggedIn()
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: HOME_HEADING })

    expect(screen.queryByRole('region', { name: 'Nudges for you' })).not.toBeInTheDocument()
  })
})
