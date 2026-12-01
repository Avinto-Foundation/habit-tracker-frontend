/** "1 member" / "4 members". */
export function membersText(count: number): string {
  return `${count} ${count === 1 ? 'member' : 'members'}`
}

/** "Aarav" from "Aarav Shrestha" (or the username if there's no name). */
export function firstName(person: { full_name: string; username: string }): string {
  return person.full_name.trim().split(/\s+/)[0] || person.username
}
