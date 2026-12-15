import type { Badge, EarnedBadge } from '../../api/types'
import styles from './Badges.module.css'
import { earnedOn } from './levelText'

export interface BadgeGridProps {
  /** Earned badges have `earned_at`; ones not earned yet are shown as locked. */
  badges: (Badge | EarnedBadge)[]
  /** For the list, e.g. "Your badges". */
  label: string
}

/**
 * Badges as cards: the emoji, the name, how to earn it, and "Earned 20 Nov 2026"
 * or "Locked".
 *
 * Accessibility: a labelled list; "Locked" / "Earned …" is written out, so being
 * locked doesn't rely on the grey look alone; the emoji is hidden from screen
 * readers (the name says it).
 */
export default function BadgeGrid({ badges, label }: BadgeGridProps) {
  return (
    <ul className={styles.grid} aria-label={label}>
      {badges.map((badge) => {
        const earnedAt = badge.earned_at
        return (
          <li
            key={badge.key}
            className={earnedAt ? styles.badge : `${styles.badge} ${styles.locked}`}
          >
            <span className={styles.icon} aria-hidden="true">
              {badge.icon}
            </span>
            <p className={styles.badgeName}>{badge.name}</p>
            <p className={styles.badgeInfo}>{badge.description}</p>
            <p className={styles.state}>{earnedAt ? `Earned ${earnedOn(earnedAt)}` : 'Locked'}</p>
          </li>
        )
      })}
    </ul>
  )
}
