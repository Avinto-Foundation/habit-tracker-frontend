import { Link } from 'react-router'
import styles from '../features/feed/Feed.module.css'
import FeedList from '../features/feed/FeedList'
import { APP_NAME } from '../utils/constants'

/**
 * Feed (`/feed`): recent check-ins from me, my friends and my squad mates, with
 * streaks and milestones. Newest first, "Load more" for older ones.
 *
 * Accessibility: one `<h1>`; the feed is a labelled list (see FeedList).
 */
export default function FeedPage() {
  return (
    <section className={styles.page}>
      <title>{`Feed | ${APP_NAME}`}</title>
      <h1>Feed</h1>
      <p className={styles.intro}>
        See how your friends and squads are doing, and keep each other going.
      </p>
      <FeedList
        label="Activity from you, your friends and squads"
        empty={
          <>
            <p className={styles.emptyTitle}>Nothing here yet</p>
            <p>
              Check in a habit, or add <Link to="/friends">friends</Link> and join a{' '}
              <Link to="/squads">squad</Link> to see their progress.
            </p>
          </>
        }
      />
    </section>
  )
}
