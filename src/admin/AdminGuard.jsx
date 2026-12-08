import { Navigate, useLocation } from 'react-router-dom'
import { useAdmin } from './context'

const SUPER_ADMIN_EMAIL = (
  import.meta.env.VITE_SUPER_ADMIN_EMAIL || 'dilip1566@gmail.com'
).toLowerCase().trim()

/**
 * Nothing under /admin renders without a platform admin signed in.
 *
 * Strictly restricts access to the designated Super Admin account.
 */
export function RequireAdmin({ children }) {
  const { admin } = useAdmin()
  const location = useLocation()

  const isSuperAdmin =
    admin && admin.email?.toLowerCase().trim() === SUPER_ADMIN_EMAIL

  if (!isSuperAdmin) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    )
  }

  return children
}
