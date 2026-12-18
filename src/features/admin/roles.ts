import type { Role, User } from '../../api/types'

const ORDER: Role[] = ['member', 'moderator', 'admin']

export const ROLE_LABELS: Record<Role, string> = {
  member: 'Member',
  moderator: 'Moderator',
  admin: 'Admin',
}

/** At least `role`: e.g. admins count as moderators too. */
export function hasRole(user: Pick<User, 'role'> | null | undefined, role: Role): boolean {
  if (!user) return false
  return ORDER.indexOf(user.role) >= ORDER.indexOf(role)
}
