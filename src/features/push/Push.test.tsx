import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../../test/axe'
import { ENDPOINT, fakePushServer, installFakePush, PUBLIC_KEY } from '../../test/push'
import { renderApp } from '../../test/renderApp'
import { apiUrl, server, testUser } from '../../test/server'
import { HOME_HEADING, startLoggedIn } from '../../test/session'
import { keyBytes } from './browserPush'

const SWITCH = 'Show notifications on this device'

async function openSection() {
  startLoggedIn()
  renderApp('/profile')
  await screen.findByRole('heading', { level: 1, name: testUser.full_name })
  const region = within(screen.getByRole('region', { name: 'Notifications on this device' }))
  await waitFor(() => expect(region.queryByText('Checking notifications…')).not.toBeInTheDocument())
  return region
}

describe('keyBytes', () => {
  it('turns the base64url key into the 65 bytes browsers need', () => {
    const bytes = keyBytes(PUBLIC_KEY)
    expect(bytes).toHaveLength(65)
    expect(bytes[0]).toBe(4) // an uncompressed key starts with 0x04
    expect(Array.from(keyBytes('-_8'))).toEqual([251, 255])
  })
})

describe('Notifications on this device (Profile page)', () => {
  it("explains when the browser can't do push", async () => {
    const region = await openSection() // jsdom: no service workers

    expect(region.getByText(/This browser can't show notifications/)).toBeInTheDocument()
    expect(region.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('explains when push is off on the server', async () => {
    installFakePush()
    fakePushServer({ enabled: false })

    const region = await openSection()

    expect(
      region.getByText("Notifications aren't switched on for HabitSquad yet."),
    ).toBeInTheDocument()
  })

  it('is off until the person turns it on (we never ask on our own)', async () => {
    const { state } = installFakePush()
    fakePushServer()

    const region = await openSection()

    expect(region.getByRole('checkbox', { name: SWITCH })).not.toBeChecked()
    expect(region.getByRole('checkbox', { name: SWITCH })).toHaveAccessibleDescription(
      /Friend requests, squad invites, reactions, nudges and your daily reminder/,
    )
    expect(state.asked).toBe(0)
  })

  it('turns on: asks the browser, subscribes with the server key and saves this device', async () => {
    const { state, serviceWorker } = installFakePush()
    const { saved } = fakePushServer()
    const region = await openSection()

    await userEvent.click(region.getByRole('checkbox', { name: SWITCH }))

    expect(await region.findByRole('status')).toHaveTextContent(
      'Notifications are on for this device.',
    )
    expect(region.getByRole('checkbox', { name: SWITCH })).toBeChecked()
    expect(state.asked).toBe(1)
    expect(serviceWorker.register).toHaveBeenCalledWith('/sw.js')
    expect(state.subscribeOptions?.userVisibleOnly).toBe(true)
    expect(state.subscribeOptions?.applicationServerKey).toEqual(keyBytes(PUBLIC_KEY))
    expect(saved).toEqual([
      {
        endpoint: ENDPOINT,
        expirationTime: null,
        keys: { p256dh: 'BBrowserKey', auth: 'browser-auth' },
      },
    ])
  })

  it('shows on when this device already has it, and makes sure the server knows', async () => {
    installFakePush({ permission: 'granted', subscribed: true })
    const { saved } = fakePushServer()

    const region = await openSection()

    expect(region.getByRole('checkbox', { name: SWITCH })).toBeChecked()
    await waitFor(() => expect(saved.map((item) => item.endpoint)).toEqual([ENDPOINT]))
  })

  it('turns off: removes this device on the server and in the browser', async () => {
    const { state } = installFakePush({ permission: 'granted', subscribed: true })
    const { removed } = fakePushServer()
    const region = await openSection()

    await userEvent.click(region.getByRole('checkbox', { name: SWITCH }))

    expect(await region.findByRole('status')).toHaveTextContent(
      'Notifications are off for this device.',
    )
    expect(region.getByRole('checkbox', { name: SWITCH })).not.toBeChecked()
    expect(removed).toEqual([ENDPOINT])
    expect(state.unsubscribed).toBe(1)
  })

  it('explains how to unblock when the person says "Block"', async () => {
    const { state } = installFakePush({ answer: 'denied' })
    const { saved } = fakePushServer()
    const region = await openSection()

    await userEvent.click(region.getByRole('checkbox', { name: SWITCH }))

    expect(await region.findByRole('alert')).toHaveTextContent(
      /Notifications are blocked for HabitSquad in this browser\. To get them, allow notifications/,
    )
    expect(region.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(state.current).toBeNull()
    expect(saved).toEqual([])
  })

  it('says so when the prompt is closed without answering', async () => {
    installFakePush({ answer: 'default' })
    fakePushServer()
    const region = await openSection()

    await userEvent.click(region.getByRole('checkbox', { name: SWITCH }))

    expect(await region.findByRole('alert')).toHaveTextContent(
      "You didn't allow notifications, so they're still off.",
    )
    expect(region.getByRole('checkbox', { name: SWITCH })).not.toBeChecked()
  })

  it('shows the blocked message straight away if notifications were blocked before', async () => {
    installFakePush({ permission: 'denied' })
    fakePushServer()

    const region = await openSection()

    expect(region.getByRole('alert')).toHaveTextContent(/Notifications are blocked/)
  })

  it("undoes the browser subscription if the server can't save it", async () => {
    const { state } = installFakePush()
    fakePushServer({ saveStatus: 503 })
    const region = await openSection()

    await userEvent.click(region.getByRole('checkbox', { name: SWITCH }))

    expect(await region.findByRole('alert')).toHaveTextContent(
      "Push notifications aren't set up on this server.",
    )
    expect(region.getByRole('checkbox', { name: SWITCH })).not.toBeChecked()
    expect(state.current).toBeNull()
    expect(state.unsubscribed).toBe(1)
  })

  it("explains when the browser can't subscribe", async () => {
    installFakePush({ subscribeFails: true })
    const { saved } = fakePushServer()
    const region = await openSection()

    await userEvent.click(region.getByRole('checkbox', { name: SWITCH }))

    expect(await region.findByRole('alert')).toHaveTextContent(
      "This browser couldn't turn notifications on or off. Please try again.",
    )
    expect(saved).toEqual([])
  })

  it('says so if the server can’t be asked', async () => {
    installFakePush()
    server.use(http.get(apiUrl('/push/public-key/'), () => new HttpResponse(null, { status: 500 })))

    const region = await openSection()

    expect(region.getByRole('alert')).toHaveTextContent('Something went wrong on our side.')
  })

  it('has no accessibility problems', async () => {
    installFakePush({ permission: 'granted', subscribed: true })
    fakePushServer()
    await openSection()

    await expectNoAxeViolations(
      screen.getByRole('region', { name: 'Notifications on this device' }),
    )
  })
})

describe('Logging out', () => {
  it('stops this device getting my notifications (shared computers)', async () => {
    const user = userEvent.setup()
    server.use(http.post(apiUrl('/auth/logout/'), () => new HttpResponse(null, { status: 205 })))
    const { state } = installFakePush({ permission: 'granted', subscribed: true })
    const { removed } = fakePushServer()
    startLoggedIn()
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: HOME_HEADING })

    await user.click(screen.getByRole('button', { name: /account menu/ }))
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    await screen.findByRole('heading', { level: 1, name: 'Welcome back' })
    expect(removed).toEqual([ENDPOINT])
    expect(state.unsubscribed).toBe(1)
  })

  it('still logs out if that fails', async () => {
    const user = userEvent.setup()
    server.use(
      http.post(apiUrl('/auth/logout/'), () => new HttpResponse(null, { status: 205 })),
      http.delete(apiUrl('/push/subscriptions/'), () => HttpResponse.error()),
    )
    installFakePush({ permission: 'granted', subscribed: true })
    startLoggedIn()
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: HOME_HEADING })

    await user.click(screen.getByRole('button', { name: /account menu/ }))
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome back' }),
    ).toBeInTheDocument()
  })
})
