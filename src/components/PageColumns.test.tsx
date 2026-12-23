import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import KeepGoingCard from '../features/friends/KeepGoingCard'
import { expectNoAxeViolations } from '../test/axe'
import PageColumns from './PageColumns'

describe('PageColumns', () => {
  it('puts the main content first, then the side panel', () => {
    render(
      <PageColumns side={<p>Side</p>}>
        <p>Main</p>
      </PageColumns>,
    )

    const [main, side] = screen.getAllByText(/^(Main|Side)$/)
    expect(main).toHaveTextContent('Main')
    expect(side).toHaveTextContent('Side')
  })

  it('can put the side panel first (e.g. the profile card and menu)', () => {
    render(
      <PageColumns sideFirst side={<p>Side</p>}>
        <p>Main</p>
      </PageColumns>,
    )

    const [first] = screen.getAllByText(/^(Main|Side)$/)
    expect(first).toHaveTextContent('Side')
  })
})

describe('KeepGoingCard', () => {
  it('links to Friends and Squads', async () => {
    const { container } = render(<KeepGoingCard />, { wrapper: MemoryRouter })

    expect(screen.getByRole('region', { name: 'Keep each other going' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Find or invite friends' })).toHaveAttribute(
      'href',
      '/friends',
    )
    expect(screen.getByRole('link', { name: 'Your squads' })).toHaveAttribute('href', '/squads')
    await expectNoAxeViolations(container)
  })
})
