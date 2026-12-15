import { Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getMyBadges } from '../../api/badges'
import type { LevelProgress } from '../../api/types'
import styles from './Badges.module.css'
import { pointsText } from './levelText'

/**
 * "Level 3 · 320 points" on the Today page, linking to the badges on Profile.
 * Loaded again whenever `version` changes (after each check-in). Nothing is shown
 * if it can't be loaded: it's a nice extra, not the page's job.
 */
export default function LevelChip({ version }: { version: number }) {
  const [progress, setProgress] = useState<LevelProgress | null>(null)

  useEffect(() => {
    let ignore = false
    getMyBadges()
      .then((data) => !ignore && setProgress(data))
      .catch(() => undefined)
    return () => {
      ignore = true
    }
  }, [version])

  if (!progress) return null
  return (
    <Link to="/profile" className={styles.chip}>
      <Trophy size={16} aria-hidden="true" />
      Level {progress.level} · {pointsText(progress.points)}
      <span className="sr-only"> (see your badges)</span>
    </Link>
  )
}
