import { ChevronDown, LogOut, ShieldCheck, Star, UserRound } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import type { User } from '../api/types'
import { hasRole } from '../features/admin/roles'
import styles from './AccountMenu.module.css'
import Avatar from './Avatar'

export interface AccountMenuProps {
  user: User
  onLogout: () => void
}

/**
 * The account button in the header (photo or initials + first name) that opens a
 * small panel with the user's name and email, "Your profile", "Go Premium" (or
 * "Premium"), "Admin area" (moderators and admins only) and "Log out".
 *
 * Accessibility (disclosure pattern): the button says whether the panel is open
 * (`aria-expanded`); Esc closes it and puts focus back on the button; clicking
 * outside or opening a page closes it. The panel holds a normal link and button,
 * so Tab, Enter and screen readers work as usual.
 *
 * The button's name comes from its own text: the visible first name plus
 * "account menu" for screen readers only (e.g. "Sam account menu"). So the name
 * starts with what people see, and voice-control users can say "click Sam"
 * (WCAG 2.5.3 Label in Name). There is no `aria-label`, which would replace it.
 */
export default function AccountMenu({ user, onLogout }: AccountMenuProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const firstName = user.full_name.split(' ')[0]

  // Close when another page opens (e.g. after clicking "Your profile").
  const [lastPath, setLastPath] = useState(location.pathname)
  if (location.pathname !== lastPath) {
    setLastPath(location.pathname)
    setOpen(false)
  }

  // Close on a click outside the menu.
  useEffect(() => {
    if (!open) return
    function handleClick(event: MouseEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      event.stopPropagation()
      setOpen(false)
      buttonRef.current?.focus()
    }
  }

  return (
    <div ref={wrapperRef} className={styles.wrapper} onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        <Avatar user={user} size={32} />
        <span className={styles.name}>{firstName}</span>
        <span className="sr-only">{' account menu'}</span>
        <ChevronDown size={16} aria-hidden="true" className={styles.chevron} />
      </button>

      <div id={panelId} className={styles.panel} hidden={!open}>
        <div className={styles.who}>
          <p className={styles.fullName}>{user.full_name}</p>
          <p className={styles.email}>{user.email}</p>
        </div>
        <Link to="/profile" className={styles.item}>
          <UserRound size={18} aria-hidden="true" />
          Your profile
        </Link>
        <Link to="/premium" className={styles.item}>
          <Star size={18} aria-hidden="true" />
          {user.is_premium ? 'Premium' : 'Go Premium'}
        </Link>
        {hasRole(user, 'moderator') && (
          <Link to="/admin" className={styles.item}>
            <ShieldCheck size={18} aria-hidden="true" />
            Admin area
          </Link>
        )}
        <button type="button" className={styles.item} onClick={onLogout}>
          <LogOut size={18} aria-hidden="true" />
          Log out
        </button>
      </div>
    </div>
  )
}
