import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { expectNoAxeViolations } from '../../test/axe'
import { fakeFriendLists } from '../../test/friends'
import { renderApp } from '../../test/renderApp'
import { apiUrl, sampleInviteLink, server } from '../../test/server'
import { startLoggedIn } from '../../test/session'

/** Replace a `navigator` property for one test (restored in afterEach). */
const originals: [string, PropertyDescriptor | undefined][] = []
function setNavigator(name: 'clipboard' | 'share', value: unknown) {
  originals.push([name, Object.getOwnPropertyDescriptor(navigator, name)])
  Object.defineProperty(navigator, name, { value, configurable: true, writable: true })
}

afterEach(() => {
  for (const [name, descriptor] of originals.reverse()) {
    if (descriptor) Object.defineProperty(navigator, name, descriptor)
    else delete (navigator as unknown as Record<string, unknown>)[name]
  }
  originals.length = 0
})

async function openFriends() {
  fakeFriendLists()
  startLoggedIn()
  renderApp('/friends')
  await screen.findByLabelText('Your invite link')
  return within(screen.getByRole('region', { name: 'Invite friends to HabitSquad' }))
}

describe('InviteLinkBox (Friends page)', () => {
  it('shows my invite link and explains it', async () => {
    const box = await openFriends()

    expect(box.getByLabelText('Your invite link')).toHaveValue(sampleInviteLink.url)
    expect(box.getByLabelText('Your invite link')).toHaveAttribute('readonly')
    expect(
      box.getByText(/Anyone who signs up with it gets a friend request from you/),
    ).toBeVisible()
  })

  it('"Copy link" copies it and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    setNavigator('clipboard', { writeText })
    const box = await openFriends()

    await userEvent.click(box.getByRole('button', { name: 'Copy link' }))

    expect(writeText).toHaveBeenCalledWith(sampleInviteLink.url)
    expect(box.getAllByRole('status')[0]).toHaveTextContent('Link copied.')
  })

  it('selects the link when copying is not allowed', async () => {
    setNavigator('clipboard', { writeText: vi.fn().mockRejectedValue(new Error('denied')) })
    const box = await openFriends()

    await userEvent.click(box.getByRole('button', { name: 'Copy link' }))

    expect(box.getAllByRole('status')[0]).toHaveTextContent("Couldn't copy the link")
    expect(box.getByLabelText('Your invite link')).toHaveFocus()
  })

  it('"Share" opens the share sheet when the browser has one', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    setNavigator('share', share)
    const box = await openFriends()

    await userEvent.click(box.getByRole('button', { name: 'Share' }))

    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: sampleInviteLink.url }))
  })

  it('has no "Share" button when the browser has no share sheet', async () => {
    setNavigator('share', undefined)
    const box = await openFriends()

    expect(box.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument()
  })

  it('"Make a new link" asks first, then shows the new link', async () => {
    const fresh = { ...sampleInviteLink, url: 'http://localhost:5173/invite/new-code' }
    let reset = false
    server.use(
      http.post(apiUrl('/invite-link/reset/'), () => {
        reset = true
        return HttpResponse.json(fresh)
      }),
    )
    const box = await openFriends()

    await userEvent.click(box.getByRole('button', { name: 'Make a new link' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Make a new invite link?' })
    expect(dialog).toHaveTextContent('Your old link will stop working')
    expect(reset).toBe(false)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Make a new link' }))

    await waitFor(() => expect(box.getByLabelText('Your invite link')).toHaveValue(fresh.url))
    expect(reset).toBe(true)
    expect(box.getAllByRole('status')[0]).toHaveTextContent(
      'New link made. Your old link no longer works.',
    )
  })

  it('shows an error if the link cannot be loaded', async () => {
    server.use(
      http.get(apiUrl('/invite-link/'), () =>
        HttpResponse.json({ detail: 'Something went wrong.' }, { status: 500 }),
      ),
    )
    fakeFriendLists()
    startLoggedIn()
    renderApp('/friends')

    const box = within(await screen.findByRole('region', { name: 'Invite friends to HabitSquad' }))
    expect(await box.findByRole('alert')).toBeInTheDocument()
  })

  it('has no accessibility problems', async () => {
    await openFriends()

    await expectNoAxeViolations(document.body)
  })
})
