import type { ReactNode } from 'react'
import styles from './PageColumns.module.css'

export interface PageColumnsProps {
  /** The page's main content: the wide column. */
  children: ReactNode
  /** The narrow column: a side panel (e.g. friend requests, your challenges). */
  side: ReactNode
  /**
   * Put the narrow column on the left (e.g. the profile card and its menu).
   * It also comes first for screen readers and on phones.
   */
  sideFirst?: boolean
}

/**
 * Two columns on laptops and wider screens (from 1024px): the main content and a
 * narrower side panel, so pages use the whole width. On phones and tablets the
 * columns stack, in the order they're written.
 *
 * Only the layout changes: the order on screen matches the order in the page, so
 * keyboard and screen reader users meet things in the order they see them. Pages
 * wrap complementary side content in an `<aside>` with a label themselves.
 */
export default function PageColumns({ children, side, sideFirst = false }: PageColumnsProps) {
  const sideColumn = <div className={styles.side}>{side}</div>
  const mainColumn = <div className={styles.main}>{children}</div>
  return (
    <div className={`${styles.columns} ${sideFirst ? styles.sideFirst : ''}`}>
      {sideFirst ? sideColumn : mainColumn}
      {sideFirst ? mainColumn : sideColumn}
    </div>
  )
}
