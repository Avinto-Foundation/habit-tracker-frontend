import type { LevelProgress } from '../../api/types'

/** "1 point" / "320 points". */
export function pointsText(points: number): string {
  return `${points.toLocaleString('en-US')} point${points === 1 ? '' : 's'}`
}

/** How far through this level, 0–100 (100 at the top level). */
export function levelPercent({ points, level_points, next_level_points }: LevelProgress): number {
  if (next_level_points === null) return 100
  const span = next_level_points - level_points
  return Math.min(100, Math.max(0, Math.round(((points - level_points) / span) * 100)))
}

/** "180 points to level 4" or "Top level reached". */
export function nextLevelText({ points, level, next_level_points }: LevelProgress): string {
  if (next_level_points === null) return 'Top level reached'
  return `${pointsText(next_level_points - points)} to level ${level + 1}`
}

/** "20 Nov 2026" */
export function earnedOn(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
