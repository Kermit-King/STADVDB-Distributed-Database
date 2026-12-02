import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { ArrowLeftRight, CarFront, ChevronDown, ClipboardList, FlaskConical, House, Layers3, Menu, RefreshCcw, Settings } from 'lucide-react'

const navigation = [
  { to: '/', label: 'Overview', icon: House },
  { to: '/trips', label: 'Trips', icon: CarFront },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/replication', label: 'Replication', icon: Layers3 },
  { to: '/recovery', label: 'Recovery', icon: RefreshCcw },
  { to: '/test-lab', label: 'Test Lab', icon: FlaskConical },
  { to: '/activity', label: 'Activity Logs', icon: ClipboardList },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function AppShell() {
  const menuButton = useRef<HTMLButtonElement>(null)
  const main = useRef<HTMLElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    const page = navigation.find((item) => item.to === pathname)
    document.title = page ? `${page.label} · NYC Taxi` : 'NYC Taxi'
    if (main.current) main.current.scrollTop = 0
  }, [pathname])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className="sidebar" data-expanded={menuOpen} onKeyDown={(event) => {
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false)
          menuButton.current?.focus()
        }
      }}>
        <div className="sidebar-heading">
          <Link className="brand" to="/" aria-label="NYC Taxi home" onClick={() => setMenuOpen(false)}>
            <svg className="brand-mark" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
              <rect x="10" y="3" width="8" height="4" rx="1.4" fill="#70dc46" />
              <rect x="3.5" y="19" width="4" height="6" rx="1.3" fill="#187834" />
              <rect x="20.5" y="19" width="4" height="6" rx="1.3" fill="#187834" />
              <path d="M7 7.8A2.9 2.9 0 0 1 9.7 6h8.6A2.9 2.9 0 0 1 21 7.8l2.4 5.2 1.4 1.4a3.8 3.8 0 0 1 1.2 2.8v2.7a2.7 2.7 0 0 1-2.7 2.7H4.7A2.7 2.7 0 0 1 2 19.9v-2.7a3.8 3.8 0 0 1 1.2-2.8L4.6 13 7 7.8Z" fill="#299e3d" />
              <path d="M8.7 8.7a1.2 1.2 0 0 1 1.1-.7h8.4c.5 0 .9.3 1.1.7l1.9 4.1H6.8l1.9-4.1Z" fill="#65c6f6" />
              <path d="M4.5 15.5h19l.8 1.3v2.3H3.7v-2.3l.8-1.3Z" fill="#44ba42" />
              <circle cx="6.2" cy="17.6" r="1.05" fill="#edffe3" />
              <circle cx="21.8" cy="17.6" r="1.05" fill="#edffe3" />
              <rect x="11" y="19.6" width="6" height="1.2" rx=".6" fill="#145e31" />
            </svg>
          </Link>
          <button type="button" ref={menuButton} className="mobile-menu" aria-expanded={menuOpen} aria-controls="page-navigation" onClick={() => setMenuOpen((open) => !open)}>
            <Menu size={16} aria-hidden="true" /> Menu <ChevronDown size={13} aria-hidden="true" />
          </button>
        </div>
        <nav className="navigation-links" id="page-navigation" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className="nav-link" onClick={() => {
              if (menuOpen) menuButton.current?.focus()
              setMenuOpen(false)
            }}>
              <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <main ref={main} className="main-content" id="main-content" tabIndex={-1}><Outlet /></main>
    </div>
  )
}
