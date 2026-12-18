import { Link, Outlet } from 'react-router'
import type { Role } from '../api/types'
import { hasRole } from '../features/admin/roles'
import { useAuth } from '../hooks/useAuth'
import { APP_NAME } from '../utils/constants'

/**
 * Wraps admin pages (inside `ProtectedRoute`, so the user is logged in): shows the
 * page only to people with at least `role`, and a "not allowed" message to others.
 * The server checks too; this just avoids showing pages that would only fail.
 */
export default function AdminRoute({ role }: { role: Role }) {
  const { user } = useAuth()
  if (hasRole(user, role)) return <Outlet />
  return (
    <section>
      <title>{`Not allowed | ${APP_NAME}`}</title>
      <h1>You can't open this page</h1>
      <p>It's only for {role === 'admin' ? 'admins' : 'moderators and admins'}.</p>
      <Link to="/">Go back home</Link>
    </section>
  )
}
