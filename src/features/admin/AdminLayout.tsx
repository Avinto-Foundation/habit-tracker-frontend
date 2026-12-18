import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../../hooks/useAuth'
import styles from './Admin.module.css'
import { hasRole } from './roles'

/**
 * The admin area's frame: the "Admin" heading and links to its pages (Stats only
 * for admins). Each page has its own `<h2>` and browser tab title.
 */
export default function AdminLayout() {
  const { user } = useAuth()
  return (
    <section className={styles.page}>
      <h1>Admin</h1>
      <nav aria-label="Admin" className={styles.tabs}>
        <NavLink to="/admin/reports" className={styles.tab}>
          Reports
        </NavLink>
        <NavLink to="/admin/users" className={styles.tab}>
          Users
        </NavLink>
        {hasRole(user, 'admin') && (
          <NavLink to="/admin/stats" className={styles.tab}>
            Stats
          </NavLink>
        )}
      </nav>
      <Outlet />
    </section>
  )
}
