import { UserPlus, Users } from 'lucide-react'
import { Link } from 'react-router'
import styles from './KeepGoingCard.module.css'

/**
 * A small card for side panels (Today, Feed): habits stick better with friends,
 * so point to Friends and Squads. Always shown, so a side panel is never empty.
 *
 * Accessibility: a labelled section with an `<h2>` and a list of two links.
 */
export default function KeepGoingCard() {
  return (
    <section aria-labelledby="keep-going-heading" className={styles.card}>
      <h2 id="keep-going-heading" className={styles.title}>
        Keep each other going
      </h2>
      <p className={styles.text}>Habits stick better with friends cheering you on.</p>
      <ul className={styles.links}>
        <li>
          <Link to="/friends">
            <UserPlus size={16} aria-hidden="true" /> Find or invite friends
          </Link>
        </li>
        <li>
          <Link to="/squads">
            <Users size={16} aria-hidden="true" /> Your squads
          </Link>
        </li>
      </ul>
    </section>
  )
}
