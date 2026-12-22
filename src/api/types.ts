/** Shapes of the data the backend sends and receives (see Swagger at /api/docs/). */

/** A user's public details, as returned by the backend. */
export interface User {
  id: number
  full_name: string
  username: string
  email: string
  /** Time zone name, e.g. "Asia/Kathmandu". */
  timezone: string
  /** A short line about the user (max 160 characters). Empty string if none. */
  bio: string
  /** Full URL of the profile photo, or null (then initials are shown). */
  avatar: string | null
  /** When the account was created (ISO date-time). */
  date_joined: string
  /** Access to the admin area: moderators and admins (superusers are admins). */
  role: Role
  /** Premium right now (paid with eSewa, test mode). */
  is_premium: boolean
  /** When Premium ends (or ended); null if never bought. */
  premium_until: string | null
}

/** Each role can do everything the one before it can. */
export type Role = 'member' | 'moderator' | 'admin'

/** Body for POST /auth/register/. */
export interface RegisterData {
  full_name: string
  username: string
  email: string
  password: string
  password_confirm: string
  timezone?: string
  /** Code from a friend's invite link: the new user then gets a friend request from them. */
  invite_code?: string
}

/** Body for POST /auth/password-reset/confirm/. `uid` and `token` come from the email link. */
export interface ResetPasswordData {
  uid: string
  token: string
  new_password: string
  new_password_confirm: string
}

/** Body for PATCH /auth/me/: send only what changes. */
export type UpdateMeData = Partial<Pick<User, 'full_name' | 'username' | 'timezone' | 'bio'>>

/** Body for POST /auth/me/password/. */
export interface ChangePasswordData {
  current_password: string
  new_password: string
  new_password_confirm: string
}

/** A new access token and refresh token. */
export interface TokenPair {
  access: string
  refresh: string
}

/** Response of POST /auth/login/. */
export interface LoginResponse extends TokenPair {
  user: User
}

/** Response of POST /auth/google/. `created` is true on the first Google sign-in. */
export interface GoogleLoginResponse extends LoginResponse {
  created: boolean
}

/**
 * How often a habit is due:
 * - `daily`: every day
 * - `weekdays`: only on the days in `weekdays`
 * - `times_per_week`: any days, `times_per_week` times a week
 */
export type ScheduleType = 'daily' | 'weekdays' | 'times_per_week'

/** Who else can see a habit: `friends` (on your profile, the default) or `private` (only you). */
export type Visibility = 'friends' | 'private'

/** A habit, as returned by the backend (`/api/habits/`). */
export interface Habit {
  id: number
  name: string
  /** Optional goal shown with the habit, e.g. "20 pages". Empty string if none. */
  target: string
  /** Times a day it takes to be done, e.g. 8 (glasses of water). 1 = a single tick. */
  daily_goal: number
  /** What is counted, e.g. "glasses". Empty string if none. */
  unit: string
  /** A single emoji, e.g. "📚". */
  icon: string
  /** Colour as #RRGGBB (the backend stores it in capitals). */
  color: string
  schedule_type: ScheduleType
  /** For `weekdays`: 0 = Monday … 6 = Sunday, sorted. Empty otherwise. */
  weekdays: number[]
  /** For `times_per_week`: 1 to 7. Null otherwise. */
  times_per_week: number | null
  visibility: Visibility
  /** Archived habits are hidden but keep their history. */
  archived: boolean
  created_at: string
  updated_at: string
}

/** Body for creating a habit (POST /habits/). */
export type HabitInput = Pick<
  Habit,
  | 'name'
  | 'target'
  | 'daily_goal'
  | 'unit'
  | 'icon'
  | 'color'
  | 'schedule_type'
  | 'weekdays'
  | 'times_per_week'
  | 'visibility'
>

/** Body for editing a habit (PATCH /habits/<id>/): send only what changes. */
export type HabitUpdate = Partial<HabitInput & Pick<Habit, 'archived'>>

/** A check-in: the habit was done on `date` (YYYY-MM-DD, in the user's time zone). */
export interface CheckIn {
  id: number
  habit: number
  date: string
  /** Optional short note (max 280 characters). Empty string if none. */
  note: string
  /** `github`: made automatically by a push to GitHub. `manual`: ticked off by the user. */
  source: CheckInSource
  created_at: string
}

/** Where a check-in came from. */
export type CheckInSource = 'manual' | 'github'

/** This week's check-ins vs the goal, for "times per week" habits. */
export interface WeekProgress {
  done: number
  goal: number
}

/** One habit on the Today page. */
export interface TodayHabit {
  habit: Habit
  done_today: boolean
  /** Times done today; done once it reaches the habit's `daily_goal`. */
  count: number
  /** Today's check-in, or null if not done yet. */
  checkin: CheckIn | null
  current_streak: number
  /** `weeks` for "times per week" habits, `days` for the rest. */
  streak_unit: 'days' | 'weeks'
  /** Only for "times per week" habits. */
  week_progress: WeekProgress | null
}

/** A habit's progress on one day: POST /habits/<id>/count/ answers with it. */
export interface DayState {
  date: string
  count: number
  daily_goal: number
  unit: string
  /** The goal is reached, so the day is checked in. */
  done: boolean
  checkin: CheckIn | null
}

/** Response of GET /habits/today/. */
export interface Today {
  /** Today in the user's time zone, YYYY-MM-DD. */
  date: string
  /** Habits due today and how many of them are done. */
  summary: { done: number; total: number }
  due: TodayHabit[]
  /** Not due today, but can still be ticked off as a bonus. */
  not_due: TodayHabit[]
}

/**
 * A day in the stats calendar:
 * - `done`: scheduled and done · `bonus`: done on a day off
 * - `missed`: scheduled, not done · `pending`: today, not done yet
 * - `off`: not scheduled · `future`: not here yet · `before_start`: before the habit existed
 */
export type CalendarStatus =
  'done' | 'bonus' | 'missed' | 'pending' | 'off' | 'future' | 'before_start'

export interface CalendarDay {
  /** YYYY-MM-DD */
  date: string
  status: CalendarStatus
}

/** Response of GET /habits/<id>/stats/ (with `?month=` for the calendar). */
export interface HabitStats {
  habit: number
  /** Today in the user's time zone, YYYY-MM-DD. */
  today: string
  current_streak: number
  longest_streak: number
  streak_unit: 'days' | 'weeks'
  /** Percent of the plan done in the last 30 days; null if nothing was due yet. */
  completion_rate: number | null
  total_checkins: number
  done_today: boolean
  /** Times done today (at least `daily_goal` once it's done). */
  count_today: number
  /** Only for "times per week" habits. */
  week_progress: WeekProgress | null
  /** Only when `?month=` was sent. */
  calendar: { month: string; days: CalendarDay[] } | null
}

/** What anyone may see about another user. Never their email. */
export interface UserCard {
  username: string
  full_name: string
  bio: string
  /** Full URL of their photo, or null (initials are shown). */
  avatar: string | null
}

/** How the logged-in user relates to someone. */
export type FriendshipStatus = 'none' | 'request_sent' | 'request_received' | 'friends'

/** A search result: the person plus how you relate to them. */
export interface SearchResult extends UserCard {
  friendship_status: FriendshipStatus
  /** Id of the request or friendship (to accept, cancel or unfriend), or null. */
  friendship_id: number | null
}

/** A friend request or friendship, seen by the logged-in user. */
export interface Friendship {
  id: number
  /** Always the other person. */
  user: UserCard
  status: 'pending' | 'accepted'
  /** `incoming`: they asked me. `outgoing`: I asked them. */
  direction: 'incoming' | 'outgoing'
  created_at: string
  accepted_at: string | null
}

/** Response of GET /friends/requests/. */
export interface FriendRequests {
  /** Waiting for my answer. */
  incoming: Friendship[]
  /** Waiting for their answer. */
  outgoing: Friendship[]
}

/** The habit itself, as friends see it on a profile (no notes, nothing private). */
export type SharedHabitInfo = Pick<
  Habit,
  'id' | 'name' | 'target' | 'icon' | 'color' | 'schedule_type' | 'weekdays' | 'times_per_week'
>

/** One habit on someone's profile, with its streak. Days are in the owner's time zone. */
export interface SharedHabit {
  habit: SharedHabitInfo
  current_streak: number
  longest_streak: number
  streak_unit: 'days' | 'weeks'
  done_today: boolean
  /** Only for "times per week" habits. */
  week_progress: WeekProgress | null
}

/** Response of GET /users/<username>/: someone's profile page. */
export interface Profile extends UserCard {
  /** `self` when it's your own profile. */
  friendship_status: FriendshipStatus | 'self'
  /** Id of the request or friendship (to accept, cancel or unfriend), or null. */
  friendship_id: number | null
  date_joined: string
  /** Habits they share with friends; null when you aren't friends. */
  habits: SharedHabit[] | null
  /** I already nudged them today. */
  nudged_today: boolean
  /** Show the Nudge button (friend or squad mate, not nudged yet, something left to do today). */
  can_nudge: boolean
  /** Points, level and earned badges; null when you aren't friends or squad mates. */
  achievements: Achievements | null
  /** Shown as a ⭐ Premium badge. */
  is_premium: boolean
}

/** Your role in a squad. */
export type SquadRole = 'owner' | 'member'

/** A squad in my list (GET /squads/). */
export interface SquadSummary {
  id: number
  name: string
  /** One emoji, default "👥". */
  icon: string
  /** Empty string if none. */
  description: string
  owner: UserCard
  member_count: number
  my_role: SquadRole
  created_at: string
}

/** One member on the squad page, with the habits they share. */
export interface SquadMember {
  user: UserCard
  role: SquadRole
  joined_at: string
  habits: SharedHabit[]
  /** I already nudged them today. */
  nudged_today: boolean
  /** Show the Nudge button (not me, not nudged yet, something left to do today). */
  can_nudge: boolean
}

/** An invite waiting for an answer, as squad members see it. */
export interface PendingSquadInvite {
  id: number
  /** Who was invited. */
  user: UserCard
  invited_by: UserCard
  created_at: string
}

/** The squad page (GET /squads/<id>/). */
export interface SquadDetail extends SquadSummary {
  /** At most this many members + pending invites (10). */
  max_members: number
  /** Oldest first. */
  members: SquadMember[]
  invites: PendingSquadInvite[]
}

/** Body for creating or editing a squad. */
export interface SquadInput {
  name: string
  icon: string
  description: string
}

/** A squad invite sent to me (GET /squads/invites/). */
export interface MySquadInvite {
  id: number
  squad: Pick<SquadSummary, 'id' | 'name' | 'icon' | 'description' | 'member_count'>
  invited_by: UserCard
  created_at: string
}

/** My personal invite link (GET /invite-link/). */
export interface InviteLink {
  code: string
  /** The full link to share. */
  url: string
  created_at: string
}

/** What an invite link shows (GET /invites/<code>/). */
export interface Invite {
  inviter: UserCard
  /** How I relate to the inviter; null when not logged in. */
  friendship_status: FriendshipStatus | 'self' | null
  friendship_id: number | null
}

/** The habit in a feed item: what it is, nothing more. */
export interface FeedHabit {
  id: number
  name: string
  icon: string
  color: string
}

/** One item in the activity feed (a check-in). Notes are never included. */
export interface FeedItem {
  id: number
  type: 'checkin'
  user: UserCard
  habit: FeedHabit
  /** The day that was checked in (YYYY-MM-DD, the person's calendar). */
  date: string
  /** The check-in was made the day after, for yesterday. */
  for_yesterday: boolean
  /** Their current streak right after this check-in. */
  streak: number
  streak_unit: 'days' | 'weeks'
  /** Set when this check-in reached a milestone, e.g. 7 (days) or 4 (weeks). */
  milestone: number | null
  created_at: string
  /** How many people reacted with each emoji (all four, 0 when none). */
  reactions: ReactionCounts
  /** My reaction, or null. */
  my_reaction: ReactionEmoji | null
}

/** One page of the feed (GET /feed/). `next` is the link to the next page, or null. */
export interface FeedPage {
  next: string | null
  previous: string | null
  results: FeedItem[]
}

/** The four reactions: 🔥 fire, 👏 clap, 💪 strong, ❤️ heart. */
export type ReactionEmoji = 'fire' | 'clap' | 'strong' | 'heart'

/** How many people reacted with each emoji. */
export type ReactionCounts = Record<ReactionEmoji, number>

/** An item's reactions after I reacted (PUT /feed/<id>/reaction/). */
export interface ReactionSummary {
  reactions: ReactionCounts
  my_reaction: ReactionEmoji | null
}

/** Who reacted, and with what (GET /feed/<id>/reactions/). */
export interface Reaction {
  user: UserCard
  emoji: ReactionEmoji
  updated_at: string
}

/** The three nudge messages (no free text). */
export type NudgeMessage = 'keep_going' | 'you_got_this' | 'dont_break_streak'

/** A nudge (GET / POST /nudges/). */
export interface Nudge {
  id: number
  sender: UserCard
  receiver: UserCard
  message: NudgeMessage
  /** The message as text, e.g. "Keep going!". */
  message_text: string
  created_at: string
}

/** GET /push/public-key/: `enabled` is false when the server has no push keys. */
export interface PushPublicKey {
  enabled: boolean
  public_key: string | null
}

/** My daily reminder (GET / PATCH /auth/me/reminders/): by email, and pushed to devices with push on. */
export interface ReminderSettings {
  enabled: boolean
  /** "HH:MM" in my time zone, on the hour or at :15, :30 or :45. */
  time: string
}

/** What a notification is about. */
export type NotificationType =
  | 'friend_request'
  | 'friend_accepted'
  | 'squad_invite'
  | 'reaction'
  | 'nudge'
  | 'challenge_created'
  | 'challenge_ended'
  | 'badge_earned'
  | 'premium_started'

/**
 * Something that happened to me (GET /notifications/). Called `AppNotification`
 * so it isn't confused with the browser's own `Notification`.
 */
export interface AppNotification {
  id: number
  type: NotificationType
  /** Who did it; null when it comes from the app itself (a challenge result, a badge). */
  actor: UserCard | null
  /** Ready to show, e.g. "Aarav Shrestha reacted 🔥 to your check-in: Run". */
  text: string
  /** The page to open, e.g. "/friends" or "/people/aarav". */
  link: string
  read: boolean
  created_at: string
}

/** One page of notifications. `next` is the link to the next page, or null. */
export interface NotificationPage {
  next: string | null
  previous: string | null
  results: AppNotification[]
}

/**
 * A live update pushed by the server over the WebSocket (see features/live).
 * Sent only after the change is saved, and only to people allowed to see it.
 */
export type LiveEvent =
  | { type: 'feed.created'; data: FeedItem }
  | { type: 'feed.deleted'; data: { id: number } }
  | { type: 'reactions.updated'; data: { id: number; reactions: ReactionCounts } }
  | { type: 'nudge.received'; data: Nudge }
  | { type: 'notification.created'; data: AppNotification }
  | { type: 'notification.deleted'; data: { id: number; read: boolean } }
  | { type: 'notifications.read'; data: { ids: number[] } }
  | { type: 'challenge.progress'; data: ChallengeProgress }

/** The names of the live events. */
export type LiveEventType = LiveEvent['type']

/** What comes with a live event of type `T`. */
export type LiveEventData<T extends LiveEventType> = Extract<LiveEvent, { type: T }>['data']

// --- Challenges ---------------------------------------------------------------

/** For whoever is looking, in their own time zone. */
export type ChallengeStatus = 'upcoming' | 'active' | 'finished'

/** A habit as a challenge shows it. */
export interface HabitBrief {
  id: number
  name: string
  icon: string
}

/** My place in a challenge. */
export interface MyChallengeEntry {
  habit: HabitBrief | null
  /** Days with a check-in so far. */
  progress: number
  /** Null until the result is decided. */
  completed: boolean | null
}

/** Where forfeited pledges go, picked by whoever starts the challenge. */
export type ChallengeCause = 'education' | 'clean_water' | 'animals' | 'trees'

/** A challenge in a list (GET /squads/<id>/challenges/, GET /challenges/mine/). */
export interface Challenge {
  id: number
  name: string
  squad: { id: number; name: string; icon: string }
  created_by: UserCard | null
  /** "YYYY-MM-DD", both days included. */
  start_date: string
  end_date: string
  days: number
  /** Days with a check-in needed to complete it. */
  goal_days: number
  status: ChallengeStatus
  participant_count: number
  /** Null if I haven't joined. */
  me: MyChallengeEntry | null
  cause: ChallengeCause
  /** The cause as text, e.g. "Clean water". */
  cause_label: string
  /** Rupees at stake: paid pledges (also once paid back or forfeited). */
  total_pledged: number
}

/** One person on the leaderboard. */
export interface ChallengeEntry {
  user: UserCard
  /** Null if it's private (or was deleted); my own is always shown. */
  habit: HabitBrief | null
  progress: number
  completed: boolean | null
  /** Rupees they pledged (paid), or null. */
  pledged: number | null
}

/** GET /challenges/<id>/: with the leaderboard (most days first) and what I can do. */
export interface ChallengeDetail extends Challenge {
  participants: ChallengeEntry[]
  can_join: boolean
  can_leave: boolean
  can_cancel: boolean
  /** My latest pledge (any status), or null. */
  my_pledge: Pledge | null
  /** Joined, not started yet, and no paid pledge. */
  can_pledge: boolean
}

/** POST /squads/<id>/challenges/ */
export interface ChallengeInput {
  name: string
  start_date: string
  days: number
  goal_days?: number
  /** Join it myself with this habit. */
  habit?: number | null
  cause?: ChallengeCause
}

/** Live: someone's days done changed. */
export interface ChallengeProgress {
  challenge: number
  username: string
  progress: number
}

// --- Pledges (eSewa, test mode only) --------------------------------------------

/**
 * - `pending`: waiting for eSewa · `paid` · `failed`: not paid
 * - `refund_due`: to be paid back (completed it, left before the start, or cancelled)
 * - `refunded`: paid back · `forfeited`: went to the challenge's cause
 */
export type PledgeStatus = 'pending' | 'paid' | 'failed' | 'refund_due' | 'refunded' | 'forfeited'

/** My pledge on a challenge. */
export interface Pledge {
  /** Whole rupees (NPR). */
  amount: number
  status: PledgeStatus
  /** The status as text, e.g. "Refund due". */
  status_label: string
  transaction_uuid: string
  created_at: string
  paid_at: string | null
}

/** POST /challenges/<id>/pledge/: the pending pledge and the form to send to eSewa. */
export interface PledgeStart {
  pledge: Pledge
  esewa: { url: string; fields: Record<string, string> }
}

/** POST /pledges/esewa/verify/ */
export interface PledgeVerified {
  pledge: Pledge
  /** The challenge's id (null if it was deleted). */
  challenge: number | null
}

// --- GitHub (habits that check themselves in) --------------------------------------

/** A habit that is checked in from GitHub pushes. */
export interface GitHubLinkedHabit {
  habit: number
  name: string
  icon: string
  /** "owner/name", or empty: a push to any repository counts. */
  repo: string
}

/** GET /github/: my GitHub connection. */
export interface GitHubStatus {
  /** False when the server has no GitHub app set up (connecting is off). */
  available: boolean
  connected: boolean
  /** The GitHub username, or null. */
  login: string | null
  profile_url: string | null
  connected_at: string | null
  last_synced_at: string | null
  /** Why the last sync failed; empty when it worked. */
  last_sync_error: string
  habits: GitHubLinkedHabit[]
}

/** POST /github/sync/ */
export interface GitHubSyncResult {
  /** New check-ins made by this sync. */
  created: number
  status: GitHubStatus
}

/** PUT /habits/<id>/github/ */
export interface GitHubHabitLink {
  habit: number
  repo: string
}

// --- Points, levels and badges -------------------------------------------------------

export type BadgeKey =
  | 'first_step'
  | 'on_fire'
  | 'unstoppable'
  | 'century'
  | 'week_warrior'
  | 'habit_builder'
  | 'friendly'
  | 'squad_up'
  | 'cheerleader'
  | 'challenger'
  | 'coder'

/** Points and level: 10 points per check-in, 50 per completed challenge. */
export interface LevelProgress {
  points: number
  /** 1 to 10. */
  level: number
  /** Points where this level started. */
  level_points: number
  /** Points needed for the next level; null at the top level. */
  next_level_points: number | null
}

/** A badge someone earned. */
export interface EarnedBadge {
  key: BadgeKey
  name: string
  /** One emoji, e.g. "🔥". */
  icon: string
  /** How to earn it. */
  description: string
  earned_at: string
}

/** A badge in my list: earned or not yet. */
export interface Badge extends Omit<EarnedBadge, 'earned_at'> {
  earned: boolean
  earned_at: string | null
}

/** GET /badges/: my points, level and every badge, in a fixed order. */
export interface MyBadges extends LevelProgress {
  badges: Badge[]
}

/** On a profile: points, level and the earned badges (oldest first). */
export interface Achievements extends LevelProgress {
  badges: EarnedBadge[]
}

// --- Reports and the admin area ---------------------------------------------------

export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'other'
export type ReportStatus = 'open' | 'resolved' | 'dismissed'
export type ReportAction = 'dismiss' | 'remove_content' | 'deactivate_user'

/** Body for POST /reports/: a person (`username`) or a feed item (`feed_item`). */
export type NewReport = { reason: ReportReason; note?: string } & (
  { username: string } | { feed_item: number }
)

/** What POST /reports/ sends back. */
export interface MyReport {
  id: number
  reason: ReportReason
  status: ReportStatus
  created_at: string
}

/** A person as moderators see them. */
export interface StaffUserCard {
  id: number
  username: string
  full_name: string
  avatar: string | null
  role: Role
  /** False = deactivated. */
  is_active: boolean
}

/** A row in GET /admin/users/. */
export interface StaffUser extends StaffUserCard {
  email: string
  date_joined: string
  last_login: string | null
  habit_count: number
  /** Open reports about this person. */
  open_report_count: number
}

/** A report in GET /admin/reports/. */
export interface AdminReport {
  id: number
  reason: ReportReason
  /** e.g. "Harassment or bullying". */
  reason_label: string
  note: string
  status: ReportStatus
  /** Empty string while open. */
  action: ReportAction | ''
  reporter: UserCard
  reported_user: StaffUserCard
  /** The reported feed item, or null for a report about the person. */
  feed_item: { id: number | null; text: string; exists: boolean } | null
  created_at: string
  handled_by: UserCard | null
  handled_at: string | null
  resolution_note: string
}

/** A page of a numbered list (GET /admin/reports/, /admin/users/). */
export interface NumberedPage<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

/** GET /admin/stats/. */
export interface AdminStats {
  users: {
    total: number
    active: number
    active_last_7_days: number
    new_last_7_days: number
    deactivated: number
  }
  checkins: { last_24_hours: number; last_7_days: number; total: number }
  squads: number
  challenges: { active: number; total: number }
  open_reports: number
  /** Count and rupees (test mode) for each pledge status. */
  pledges: Record<PledgeStatus, { count: number; amount: number }>
}

// --- Premium ------------------------------------------------------------------------

export type PremiumPlanKey = 'monthly' | 'yearly'

export interface PremiumPlan {
  key: PremiumPlanKey
  name: string
  /** Whole rupees (eSewa test mode). */
  amount: number
  days: number
}

/** What I use; `limit` is null with Premium (no limit). */
export interface Usage {
  used: number
  limit: number | null
}

/** GET /premium/ */
export interface PremiumStatus {
  is_premium: boolean
  premium_until: string | null
  limits: { habits: Usage; squads: Usage }
  free_limits: { habits: number; squads: number }
  plans: PremiumPlan[]
}

export interface PremiumPayment {
  plan: PremiumPlanKey
  amount: number
  days: number
  status: 'pending' | 'paid' | 'failed'
  status_label: string
  transaction_uuid: string
  created_at: string
  paid_at: string | null
  /** The end date this payment gave (when paid). */
  premium_until: string | null
}

/** POST /premium/buy/: the pending payment and the form to send to eSewa. */
export interface PremiumStart {
  payment: PremiumPayment
  esewa: { url: string; fields: Record<string, string> }
}

/** POST /premium/esewa/verify/ */
export interface PremiumVerified {
  payment: PremiumPayment
  is_premium: boolean
  premium_until: string | null
}
