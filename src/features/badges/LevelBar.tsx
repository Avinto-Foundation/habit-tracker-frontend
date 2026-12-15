import { useId } from 'react'
import type { LevelProgress } from '../../api/types'
import styles from './Badges.module.css'
import { levelPercent, nextLevelText, pointsText } from './levelText'

/**
 * "Level 3 · 320 points" with a bar showing how far it is to the next level.
 *
 * Accessibility: a labelled progressbar whose value is also said in words
 * (`aria-valuetext`), and the same words are shown under it.
 */
export default function LevelBar({ progress }: { progress: LevelProgress }) {
  const labelId = useId()
  const percent = levelPercent(progress)
  const next = nextLevelText(progress)

  return (
    <div className={styles.level}>
      <div className={styles.levelTop}>
        <p id={labelId} className={styles.levelName}>
          Level {progress.level}
        </p>
        <p className={styles.levelPoints}>{pointsText(progress.points)}</p>
      </div>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={next}
        className={styles.bar}
      >
        <div className={styles.barFill} style={{ width: `${percent}%` }} />
      </div>
      <p className={styles.next}>{next}</p>
    </div>
  )
}
