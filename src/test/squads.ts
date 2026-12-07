import { http, HttpResponse } from 'msw'
import type {
  MySquadInvite,
  PendingSquadInvite,
  SquadDetail,
  SquadMember,
  SquadSummary,
  UserCard,
} from '../api/types'
import { AARAV, makeCard, makeSharedHabit } from './friends'
import { apiUrl, server, testUser } from './server'

/** The logged-in test user as a card. */
export const ME: UserCard = makeCard(testUser.username, testUser.full_name)

/** A squad in a list. */
export function makeSquadSummary(overrides: Partial<SquadSummary> = {}): SquadSummary {
  return {
    id: 5,
    name: 'Morning runners',
    icon: '🏃',
    description: '5 km before 8',
    owner: ME,
    member_count: 2,
    my_role: 'owner',
    created_at: '2026-12-01T08:00:00Z',
    ...overrides,
  }
}

/** A member on the squad page. */
export function makeMember(
  user: UserCard,
  role: SquadMember['role'] = 'member',
  habits = [makeSharedHabit()],
  nudge: Partial<Pick<SquadMember, 'nudged_today' | 'can_nudge'>> = {},
): SquadMember {
  return {
    user,
    role,
    joined_at: '2026-12-01T08:00:00Z',
    habits,
    nudged_today: false,
    can_nudge: false,
    ...nudge,
  }
}

/** An invite waiting for an answer, as members see it. */
export function makePendingInvite(
  id: number,
  user: UserCard,
  by: UserCard = ME,
): PendingSquadInvite {
  return { id, user, invited_by: by, created_at: '2026-12-01T09:00:00Z' }
}

/**
 * The squad page. By default: I own it, Aarav is a member (sharing "Run"),
 * no pending invites.
 */
export function makeSquad(overrides: Partial<SquadDetail> = {}): SquadDetail {
  const members = overrides.members ?? [makeMember(ME, 'owner', []), makeMember(AARAV, 'member')]
  return {
    ...makeSquadSummary(),
    max_members: 10,
    invites: [],
    ...overrides,
    members,
    member_count: members.length,
  }
}

/** A squad invite sent to me. */
export function makeMyInvite(id: number, overrides: Partial<MySquadInvite> = {}): MySquadInvite {
  return {
    id,
    squad: { id: 9, name: 'Bookworms', icon: '📚', description: '20 pages a day', member_count: 3 },
    invited_by: AARAV,
    created_at: '2026-12-01T09:00:00Z',
    ...overrides,
  }
}

/** Fake GET /squads/ and GET /squads/invites/ (functions are called on every request). */
export function fakeSquadLists(
  squads: SquadSummary[] | (() => SquadSummary[]) = [],
  invites: MySquadInvite[] | (() => MySquadInvite[]) = [],
) {
  server.use(
    http.get(apiUrl('/squads/'), () =>
      HttpResponse.json(typeof squads === 'function' ? squads() : squads),
    ),
    http.get(apiUrl('/squads/invites/'), () =>
      HttpResponse.json(typeof invites === 'function' ? invites() : invites),
    ),
  )
}

/** Fake GET /squads/<id>/ (a function is called on every request). */
export function fakeSquad(squad: SquadDetail | (() => SquadDetail)) {
  server.use(
    // "/squads/invites/" also matches ":id": let that one go to its own handler.
    http.get(apiUrl('/squads/:id/'), ({ params }) =>
      params.id === 'invites'
        ? undefined
        : HttpResponse.json(typeof squad === 'function' ? squad() : squad),
    ),
  )
}
