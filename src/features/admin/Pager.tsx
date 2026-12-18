import Button from '../../components/Button'
import styles from './Admin.module.css'

export const PAGE_SIZE = 20

export interface PagerProps {
  page: number
  count: number
  onPage: (page: number) => void
  disabled?: boolean
}

/** "Page 2 of 5" with Previous / Next (hidden when everything fits on one page). */
export default function Pager({ page, count, onPage, disabled }: PagerProps) {
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE))
  if (pages === 1) return null
  return (
    <nav aria-label="Pages" className={styles.pager}>
      <Button variant="secondary" onClick={() => onPage(page - 1)} disabled={disabled || page <= 1}>
        Previous
      </Button>
      <span>
        Page {page} of {pages}
      </span>
      <Button
        variant="secondary"
        onClick={() => onPage(page + 1)}
        disabled={disabled || page >= pages}
      >
        Next
      </Button>
    </nav>
  )
}
