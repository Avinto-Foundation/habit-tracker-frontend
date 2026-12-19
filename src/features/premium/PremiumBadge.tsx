import styles from './Premium.module.css'

/** "⭐ Premium" next to someone's name. */
export default function PremiumBadge() {
  return (
    <span className={styles.badge}>
      <span aria-hidden="true">⭐ </span>Premium
    </span>
  )
}
