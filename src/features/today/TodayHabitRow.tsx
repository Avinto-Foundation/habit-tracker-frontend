import { Check, Flame, Minus, Plus } from 'lucide-react'
import { Link } from 'react-router'
import type { TodayHabit } from '../../api/types'
import { isCounted, progressText } from '../habits/dailyGoal'
import { streakText } from './greeting'
import styles from './TodayHabitRow.module.css'

export interface TodayHabitRowProps {
  entry: TodayHabit
  /** Called when the check button is tapped (check in, or undo if already done). */
  onToggle: (entry: TodayHabit) => void
  /** For habits done several times a day: one more (1) or one less (-1). */
  onCount: (entry: TodayHabit, change: 1 | -1) => void
  /** True while this habit's check-in is being saved (button disabled). */
  saving: boolean
}

/**
 * One habit on the Today page: icon, name, target, streak, weekly progress and a
 * big round check button (one tap = done, tap again = undo).
 *
 * Habits done several times a day (e.g. 8 glasses of water) show "3 of 8 glasses"
 * with a bar instead, a big + button (one more) and a small − (one less). They're
 * done when the bar is full.
 *
 * Accessibility: the check button is a toggle (`aria-pressed`) named after the
 * habit, e.g. "Mark Read as done, pressed", so screen readers say what it does and
 * whether it's done. The + and − buttons say what they do ("Add one to Drink
 * water"), the bar is a labelled progressbar, and the "3 of 8 glasses" text is
 * read out when it changes. Done is shown by a filled circle and strike-through
 * text, not by colour alone.
 */
export default function TodayHabitRow({ entry, onToggle, onCount, saving }: TodayHabitRowProps) {
  const { habit, done_today: done, count, current_streak, streak_unit, week_progress } = entry
  const counted = isCounted(habit)

  return (
    <li className={done ? `${styles.row} ${styles.done}` : styles.row}>
      <span
        className={styles.icon}
        style={{ borderColor: habit.color, backgroundColor: `${habit.color}1A` }}
        aria-hidden="true"
      >
        {habit.icon}
      </span>

      <div className={styles.details}>
        <Link to={`/habits/${habit.id}`} className={styles.name}>
          {habit.name}
        </Link>
        <span className={styles.meta}>
          {habit.target && <span>{habit.target}</span>}
          {current_streak > 0 && (
            <span className={styles.streak}>
              <Flame size={16} aria-hidden="true" />
              {streakText(current_streak, streak_unit)}
              <span className="sr-only"> streak</span>
            </span>
          )}
          {week_progress && (
            <span>
              {week_progress.done} of {week_progress.goal} this week
            </span>
          )}
        </span>
        {counted && (
          <div className={styles.counter}>
            <div
              className={styles.bar}
              role="progressbar"
              aria-label={`${habit.name} today`}
              aria-valuemin={0}
              aria-valuemax={habit.daily_goal}
              aria-valuenow={Math.min(count, habit.daily_goal)}
              aria-valuetext={progressText(habit, count)}
            >
              <span
                className={styles.fill}
                style={{
                  width: `${Math.min(count / habit.daily_goal, 1) * 100}%`,
                  backgroundColor: habit.color,
                }}
              />
            </div>
            <span className={styles.count} aria-live="polite">
              {progressText(habit, count)}
            </span>
          </div>
        )}
      </div>

      {counted ? (
        <div className={styles.countButtons}>
          <button
            type="button"
            className={styles.less}
            aria-label={`Take one off ${habit.name}`}
            disabled={saving || count === 0}
            onClick={() => onCount(entry, -1)}
          >
            <Minus size={18} strokeWidth={3} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.check}
            style={done ? { backgroundColor: habit.color, borderColor: habit.color } : undefined}
            data-done={done || undefined}
            aria-label={`Add one to ${habit.name}`}
            disabled={saving}
            aria-busy={saving || undefined}
            onClick={() => onCount(entry, 1)}
          >
            {done ? (
              <Check size={24} strokeWidth={3} aria-hidden="true" />
            ) : (
              <Plus size={24} strokeWidth={3} aria-hidden="true" />
            )}
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={styles.check}
          style={done ? { backgroundColor: habit.color, borderColor: habit.color } : undefined}
          aria-pressed={done}
          aria-label={`Mark ${habit.name} as done`}
          disabled={saving}
          aria-busy={saving || undefined}
          onClick={() => onToggle(entry)}
        >
          <Check size={24} strokeWidth={3} aria-hidden="true" />
        </button>
      )}
    </li>
  )
}
