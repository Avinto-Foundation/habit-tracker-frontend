import type { NudgeMessage } from '../../api/types'

/** The three nudges, as the backend has them. */
export const NUDGE_MESSAGES: readonly { message: NudgeMessage; text: string }[] = [
  { message: 'keep_going', text: 'Keep going!' },
  { message: 'you_got_this', text: "You've got this!" },
  { message: 'dont_break_streak', text: "Don't break your streak!" },
]

/** "Aarav" from "Aarav Shrestha" (or the username if there's no name). */
export function firstNameOf(person: { full_name: string; username: string }): string {
  return person.full_name.trim().split(/\s+/)[0] || person.username
}
