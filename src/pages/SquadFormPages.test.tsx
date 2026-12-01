import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { expectNoAxeViolations } from '../test/axe'
import { AARAV, makeFriendship } from '../test/friends'
import { renderApp } from '../test/renderApp'
import { apiUrl, server } from '../test/server'
import { startLoggedIn } from '../test/session'
import { fakeSquad, makeMember, makeSquad, ME } from '../test/squads'

function fakeNoFriends() {
  server.use(http.get(apiUrl('/friends/'), () => HttpResponse.json([])))
}

async function openNew() {
  startLoggedIn()
  const view = renderApp('/squads/new')
  await screen.findByRole('heading', { level: 1, name: 'New squad' })
  return view
}

describe('NewSquadPage', () => {
  it('shows the form with the people icon chosen', async () => {
    await openNew()

    expect(document.title).toBe('New squad | HabitSquad')
    expect(screen.getByLabelText('Name')).toHaveValue('')
    expect(screen.getByRole('group', { name: 'Icon' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'People' })).toBeChecked()
    expect(screen.getByLabelText('Description (optional)')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/squads')
  })

  it('needs a name', async () => {
    let sent = false
    server.use(
      http.post(apiUrl('/squads/'), () => {
        sent = true
        return HttpResponse.json(makeSquad(), { status: 201 })
      }),
    )
    await openNew()

    await userEvent.click(screen.getByRole('button', { name: 'Create squad' }))

    expect(await screen.findByText('Give your squad a name.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(sent).toBe(false)
  })

  it('creates the squad and opens it', async () => {
    let body: unknown
    server.use(
      http.post(apiUrl('/squads/'), async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(makeSquad({ name: 'Runners' }), { status: 201 })
      }),
    )
    fakeSquad(makeSquad({ name: 'Runners' }))
    fakeNoFriends()
    await openNew()

    await userEvent.type(screen.getByLabelText('Name'), '  Runners ')
    await userEvent.click(screen.getByRole('radio', { name: 'Running' }))
    await userEvent.type(screen.getByLabelText('Description (optional)'), '5 km')
    await userEvent.click(screen.getByRole('button', { name: 'Create squad' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Runners' })).toBeInTheDocument()
    expect(body).toEqual({ name: 'Runners', icon: '🏃', description: '5 km' })
  })

  it("shows the backend's error under the field", async () => {
    server.use(
      http.post(apiUrl('/squads/'), () =>
        HttpResponse.json(
          { name: ['Ensure this field has no more than 40 characters.'] },
          { status: 400 },
        ),
      ),
    )
    await openNew()

    await userEvent.type(screen.getByLabelText('Name'), 'Runners')
    await userEvent.click(screen.getByRole('button', { name: 'Create squad' }))

    expect(
      await screen.findByText('Ensure this field has no more than 40 characters.'),
    ).toBeInTheDocument()
  })

  it('has no accessibility problems', async () => {
    const { container } = await openNew()

    await expectNoAxeViolations(container)
  })
})

describe('EditSquadPage', () => {
  it('fills the form and saves the changes', async () => {
    let squad = makeSquad()
    let body: unknown
    server.use(
      http.patch(apiUrl('/squads/5/'), async ({ request }) => {
        body = await request.json()
        squad = makeSquad({ name: 'Early birds' })
        return HttpResponse.json(squad)
      }),
      http.get(apiUrl('/friends/'), () =>
        HttpResponse.json([makeFriendship(1, AARAV, 'outgoing', 'accepted')]),
      ),
    )
    fakeSquad(() => squad)
    startLoggedIn()
    renderApp('/squads/5/edit')

    const name = await screen.findByLabelText('Name')
    expect(name).toHaveValue('Morning runners')
    expect(screen.getByRole('radio', { name: 'Running' })).toBeChecked()
    await userEvent.clear(name)
    await userEvent.type(name, 'Early birds')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Early birds' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Changes saved.')).toBeInTheDocument()
    expect(body).toEqual({ name: 'Early birds', icon: '🏃', description: '5 km before 8' })
  })

  it('tells a member that only the owner can edit', async () => {
    fakeSquad(
      makeSquad({
        my_role: 'member',
        owner: AARAV,
        members: [makeMember(AARAV, 'owner'), makeMember(ME)],
      }),
    )
    startLoggedIn()
    renderApp('/squads/5/edit')

    expect(
      await screen.findByText('Only the squad owner, Aarav Shrestha, can edit “Morning runners”.'),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
  })
})
