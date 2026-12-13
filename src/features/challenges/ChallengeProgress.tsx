import styles from './Challenges.module.css'

interface ChallengeProgressProps {
  /** Days done so far. */
  progress: number
  /** Days needed. */
  goal: number
  /** What the bar is, for screen readers, e.g. "Your progress" or "Aarav's progress". */
  label: string
}

/**
 * "5 of 12 days" with a bar that fills up towards the goal.
 *
 * Accessibility: a labelled progressbar; its value is read as "5 of 12 days"
 * (aria-valuetext) rather than a percentage.
 */
export default function ChallengeProgress({ progress, goal, label }: ChallengeProgressProps) {
  const shown = Math.min(progress, goal)
  const percent = goal === 0 ? 0 : Math.round((shown / goal) * 100)
  const text = `${progress} of ${goal} days`
  return (
    <div className={styles.progress}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={shown}
        aria-valuetext={text}
        className={styles.bar}
      >
        <div className={styles.barFill} style={{ width: `${percent}%` }} />
      </div>
      <span className={styles.progressText} aria-hidden="true">
        {text}
      </span>
    </div>
  )
}
